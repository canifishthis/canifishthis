/** P11: the loader opens lazily and checks every file; install/update download only what changed and swap atomically. */
import { describe, expect, it } from "vitest";
import { sha256Hex } from "../sha256";
import { parseManifest, type Manifest } from "../manifest";
import { NetError } from "../net/fetch";
import { isEnvironment } from "@app/core";
import { releaseLoader, ReleaseError, type DbName } from "./loader";
import { heldFrom, heldPath, install, POINTER, prune, type ReleaseFs } from "./install";
import type { Db } from "../sql/db";

const enc = (s: string) => new TextEncoder().encode(s);
const H = "d768d6e135e62b99";

function manifest(files: Record<string, string>, release = "r-1"): Manifest {
  return parseManifest({
    format: "app-manifest/2", data_release: release,
    tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
    files: Object.fromEntries(Object.entries(files).map(([k, body]) => [k, {
      url: `${release}/${k}-x.sqlite.gz`, bytes: enc(body).length, gz: 0, sha256: sha256Hex(enc(body)),
      format: k === "water" ? "water/1" : k.startsWith("regs-") ? "regs-region/1" : `${k}/1`, section_handles: H }])),
    regulations: { valid_until: null, versions: null },
  });
}

/** A fake Db whose meta says what the manifest says (or `lie`). */
const fakeOpen = (lie?: string) => async (name: DbName): Promise<Db> => ({
  all: async (sql: string) => sql.startsWith("SELECT k, v FROM meta")
    ? [{ k: "format", v: lie ?? (name === "water" ? "water/1" : name.startsWith("regs-") ? "regs-region/1" : `${name}/1`) },
       { k: "section_handles", v: H }]
    : sql.includes("akey_region") ? [{ akey: 7, region: "2" }, { akey: 9, region: "5" }, { akey: 9, region: "7a" }] : [],
  get: async () => undefined,
});

describe("releaseLoader", () => {
  const m = manifest({ core: "c", water: "w", "regs-2": "r2", "regs-5": "r5", "regs-7a": "r7" });
  const src = { bytes: async () => new Uint8Array() };
  it("opens nothing until asked, then only what was asked; a region file per region", async () => {
    const L = releaseLoader(m, src, fakeOpen());
    expect(L.opened()).toEqual([]);
    await L.db("core");
    expect(L.opened()).toEqual(["core"]);
    await L.regionDb(7);                                   // the Vedder's key: water + regs-2
    expect(L.opened()).toEqual(["core", "water", "regs-2"]);
    await L.regionDb(9);                                   // a key in 5 and 7a, neither open: the first, only
    expect(L.opened()).toEqual(["core", "water", "regs-2", "regs-5"]);
  });
  it("(T360) trim shrinks every database opened, none still opening; a failed shrink rejects (the caller reports it)", async () => {
    const shrunk: string[] = [];
    let hold: () => void = () => {};
    const open = (fail?: string) => async (name: DbName): Promise<Db> => {
      if (name === "regs-5") await new Promise<void>((r) => { hold = r; });
      return { ...(await fakeOpen()(name)), shrink: async () => { if (name === fail) throw new Error(`${name}: no`); shrunk.push(name); } };
    };
    const L = releaseLoader(m, src, open());
    expect(await L.trim()).toBe(0);
    await L.db("core"); await L.regionDb(7);
    const opening = L.db("regs-5");
    await new Promise((r) => setTimeout(r, 0));
    const t = L.trim();
    hold(); await opening;
    expect([await t, shrunk.sort()]).toEqual([4, ["core", "regs-2", "regs-5", "water"]]);
    const F = releaseLoader(m, src, open("water"));
    await F.regionDb(7);
    await expect(F.trim()).rejects.toThrow("water: no");
  });
  /** (T360) an opener whose connections log their opens and closes; `meta` may lie on a REopen; `gate` holds a read */
  const counted = (o: { failClose?: string; lieOnReopen?: boolean } = {}) => {
    const opened: string[] = [], closed: string[] = [];
    let gate: Promise<void> | null = null;
    const open = async (name: DbName): Promise<Db> => {
      const again = opened.includes(name);
      opened.push(name);
      const d = await fakeOpen(again && o.lieOnReopen ? "water/0" : undefined)(name);
      return {
        all: async (sql, ...p) => { if (gate && !sql.startsWith("SELECT k, v FROM meta")) await gate; return d.all(sql, ...p); },
        get: d.get,
        shrink: async () => { if (gate) await gate; },
        close: async () => { await Promise.resolve(); if (name === o.failClose) throw new Error(`${name}: close failed`); closed.push(name); },
      };
    };
    const hold = () => { let go!: () => void; gate = new Promise<void>((r) => { go = r; }); return () => { gate = null; go(); }; };
    return { open, opened, closed, hold };
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it("(T360) closeIdle closes connections not used for a while, awaited; the same handle reopens on the next read", async () => {
    let t = 0;
    const o = counted();
    const L = releaseLoader(m, src, o.open, { now: () => t });
    const core = await L.db("core");
    t = 1000; await (await L.db("water")).all("SELECT 1");
    t = 1500;
    expect(await L.closeIdle(1000)).toBe(1);                       // core idle 1.5 s; water read 0.5 s ago
    expect([o.closed, o.opened]).toEqual([["core"], ["core", "water"]]);
    expect(await core.all("SELECT 1")).toEqual([]);                // the same handle: opened again
    expect([o.opened, await L.db("core") === core]).toEqual([["core", "water", "core"], true]);
  });
  it("(T360) a reopen is checked against the manifest again: another file under the name is refused", async () => {
    const o = counted({ lieOnReopen: true });
    const L = releaseLoader(m, src, o.open);
    const core = await L.db("core");
    await L.closeIdle(0);
    await expect(core.all("SELECT 1")).rejects.toThrow("core: format water/0 / handles d768d6e135e62b99 are not the manifest's core/1");
  });
  it("(T360) a read or a shrink in flight is never closed under; a failed close is said and not counted", async () => {
    const o = counted({ failClose: "water" });
    const L = releaseLoader(m, src, o.open);
    await L.db("core");
    const water = await L.db("water");
    const go = o.hold();
    const reading = water.all("SELECT 1");
    const trimming = L.trim();                                     // its shrink of core (the first) waits on the gate
    await tick();
    await expect(L.closeIdle(0)).resolves.toBe(0);                 // core mid-shrink, water mid-read: neither closed
    go();
    await reading; expect(await trimming).toBe(2);
    await expect(L.closeIdle(0)).rejects.toThrow("water: close failed");
    expect(o.closed).toEqual(["core"]);                            // core was still closed (every close is tried)
    expect(await water.all("SELECT 1")).toEqual([]);               // a failed close leaves the handle usable
  });
  it("the lake facts: decoded once on first ask against the release's handles; null when the release has none", async () => {
    const lakes = Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, 0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99, 0, 1, 12, 2, 0, 0, 0, 0]);
    const asked: string[] = [];
    const L = releaseLoader(manifest({ core: "c", "lake-facts": "l" }), { bytes: async (n) => { asked.push(n); return lakes; } },
                            fakeOpen());
    const f = await L.lakes();
    expect([f?.survey(12), f?.survey(11), await L.lakes() === f, asked, L.opened()])
      .toEqual(["digitised", null, true, ["lake-facts"], ["lake-facts"]]);
    expect(await releaseLoader(m, src, fakeOpen()).lakes()).toBeNull();
    // another atlas's file is refused
    const other = lakes.slice(); other[5] = 0;
    const R = releaseLoader(manifest({ "lake-facts": "l" }), { bytes: async () => other }, fakeOpen());
    await expect(R.lakes()).rejects.toThrow("lake facts: built for handles 0068d6e135e62b99, not d768d6e135e62b99");
  });
  it("(T1269) the facts are read from `lake-facts` only: a manifest naming the old `lakes` (what apps up to 0.9.0 read) is not asked", async () => {
    const asked: string[] = [];
    const L = releaseLoader(manifest({ core: "c", lakes: "l" }), { bytes: async (n) => { asked.push(n); return new Uint8Array(); } },
                            fakeOpen());
    expect([await L.lakes(), asked, L.opened()]).toEqual([null, [], []]);
  });
  it("(T737) a whole file still fetched ahead does not hold a tap: its region's slice answers, the whole once it is in", async () => {
    const ms = manifest({ core: "c", water: "w", "core-2": "c2", "water-2": "w2", "water-shared": "ws" });
    let release!: () => void;
    const late = new Promise<Uint8Array>((r) => { release = () => r(new Uint8Array()); });
    const s = { bytes: async (n: string) => (n === "water" || n === "core" ? late : new Uint8Array()) };
    const base = fakeOpen();
    // a slice holds the water asked for (`covers`: its count is the keys'); the whole files hold everything
    const open = async (n: DbName, bytes: () => Promise<Uint8Array>): Promise<Db> => {
      await bytes();
      const d = await base(n);
      return { ...d, get: async (sql: string) => (sql.startsWith("SELECT count(*)") ? { n: 1 } : undefined) };
    };
    const L = releaseLoader(ms, s, open);
    L.focus("2");
    void L.prefetch("water"); void L.prefetch("core");      // the background prefetch, under way
    const NOT_YET = Symbol("waiting");
    const now = <T>(p: Promise<T>) => Promise.race([p, new Promise<typeof NOT_YET>((r) => setTimeout(() => r(NOT_YET), 50))]);
    expect(await now(L.dbFor("water", { ords: [5] }))).not.toBe(NOT_YET);
    expect(await now(L.dbFor("core", { items: ["gnis:1"] }))).not.toBe(NOT_YET);
    expect(L.opened()).toEqual(["water-2", "core-2"]);
    release();
    await L.prefetch("water"); await L.prefetch("core");
    await L.dbFor("water", { ords: [5] });
    await L.dbFor("core", { items: ["gnis:1"] });
    expect(L.opened()).toEqual(["water-2", "core-2", "water", "core"]);
  });
  it("(T737, 2026-11-15) a whole file still being OPENED does not hold a tap either: the slice answers; once open, the whole", async () => {
    const ms = manifest({ core: "c", water: "w", "core-2": "c2", "water-2": "w2", "water-shared": "ws" });
    let release!: () => void;
    const late = new Promise<Uint8Array>((r) => { release = () => r(new Uint8Array()); });
    const s = { bytes: async (n: string) => (n === "core" ? late : new Uint8Array()) };
    const base = fakeOpen();
    const open = async (n: DbName, bytes: () => Promise<Uint8Array>): Promise<Db> => {
      await bytes();
      const d = await base(n);
      return { ...d, get: async (sql: string) => (sql.startsWith("SELECT count(*)") ? { n: 1 } : undefined) };
    };
    const L = releaseLoader(ms, s, open);
    L.focus("2");
    const whole = L.db("core");                               // the in-season check's itemOrd of a water in Region 3
    const NOT_YET = Symbol("waiting");
    const now = <T>(p: Promise<T>) => Promise.race([p, new Promise<typeof NOT_YET>((r) => setTimeout(() => r(NOT_YET), 50))]);
    expect(await now(L.dbFor("core", { items: ["gnis:1"] }))).not.toBe(NOT_YET);
    expect(L.opened()).toEqual(["core", "core-2"]);
    release();
    await whole;
    expect(await L.dbFor("core", { items: ["gnis:1"] })).toBe(await whole);
  });
  it("(T737, 2026-11-15) warmSlice opens the focus region's slice before any read names a key; nothing when the whole is here", async () => {
    const ms = manifest({ core: "c", water: "w", "core-2": "c2", "water-2": "w2", "water-shared": "ws" });
    const asked: string[] = [];
    const base = fakeOpen();
    const L = releaseLoader(ms, { bytes: async (n: string) => { asked.push(n); return new Uint8Array(); } },
                            async (n: DbName, bytes: () => Promise<Uint8Array>) => { await bytes(); return base(n); });
    await L.warmSlice!("water");                              // no region focused yet: nothing
    expect(asked).toEqual([]);
    L.focus("2");
    await L.warmSlice!("water");
    expect(asked).toEqual(["water-2"]);
    const asked2: string[] = [];
    const L2 = releaseLoader(ms, { bytes: async (n: string) => { asked2.push(n); return new Uint8Array(); } },
                             async (n: DbName, bytes: () => Promise<Uint8Array>) => { await bytes(); return base(n); });
    L2.focus("2");
    await L2.db("water");                                     // the whole water here: a warm asks no slice
    await L2.warmSlice!("water");
    expect(asked2).toEqual(["water"]);
  });
  // MUTATION: route `{ slice: true }` as `{}` -> the read before any slice is open asks `water-shared` (no `part_place`)
  it("(T1611) a presence check of a sliced table is a slice's, never water-shared's; with no slice to ask, the whole", async () => {
    const ms = manifest({ core: "c", water: "w", "core-2": "c2", "water-2": "w2", "water-shared": "ws" });
    const base = fakeOpen();
    const opener = (asked: string[]) => releaseLoader(ms, { bytes: async (n: string) => { asked.push(n); return new Uint8Array(); } },
                                                      async (n: DbName, bytes: () => Promise<Uint8Array>) => { await bytes(); return base(n); });
    const a: string[] = [], L = opener(a);
    L.focus("2");
    await L.dbFor("water", { slice: true });
    expect(a).toEqual(["water-2"]);
    const b: string[] = [], L2 = opener(b);
    await L2.dbFor("water", {});                              // meta, before a region: the small shared file, as before
    await L2.dbFor("water", { slice: true });                 // no slice open nor focused: the whole file answers
    expect(b).toEqual(["water-shared", "water"]);
  });
  it("refuses a file whose meta is not the manifest's, and does not cache the failure", async () => {
    const L = releaseLoader(m, src, fakeOpen("core/0"));
    await expect(L.db("core")).rejects.toBeInstanceOf(ReleaseError);
    await expect(L.db("near")).rejects.toThrow(/no file near/);
  });
});

function memFs(): ReleaseFs & { files: Map<string, Uint8Array>; failRename?: string } {
  const files = new Map<string, Uint8Array>();
  const fs: ReleaseFs & { files: Map<string, Uint8Array>; failRename?: string } = {
    files,
    exists: async (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(p + "/")),
    read: async (p) => { const b = files.get(p); if (!b) throw new Error(`no ${p}`); return b; },
    write: async (p, b) => { files.set(p, b); },
    rename: async (a, b) => {
      if (fs.failRename && b === fs.failRename) throw new Error("crash");
      files.set(b, files.get(a)!); files.delete(a);
    },
    remove: async (p) => { for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k); },
  };
  return fs;
}
const server = (bodies: Record<string, string>, log: string[]) => async (url: string, e: { bytes: number; sha256: string }) => {
  log.push(url);
  const name = url.split("/").pop()!.split("-x")[0]!;
  const b = enc(bodies[name] ?? "");
  if (sha256Hex(b) !== e.sha256) throw new Error(`sha mismatch for ${url}`);
  return b;
};

describe("install / update (native, always offline)", () => {
  it("installs every file, then an update downloads only the changed ones and SHARES the rest (T1590: nothing copied)", async () => {
    const fs = memFs(), log: string[] = [];
    const v1 = { core: "c1", water: "w1", paint: "p1" };
    const held = await install(manifest(v1), fs, server(v1, log), "https://r2/");
    expect(log.length).toBe(3);
    expect(await heldFrom(fs)).toEqual(held);
    expect(held.shared).toBe(true);
    const v2 = { core: "c2", water: "w1", paint: "p1" };
    log.length = 0;
    const writes: string[] = [];
    const write = fs.write;
    fs.write = async (p, b) => { writes.push(p); await write(p, b); };
    const next = await install(manifest(v2, "r-2"), fs, server(v2, log), "https://r2/", held);
    expect(log).toEqual(["https://r2/r-2/core-x.sqlite.gz"]);
    expect(next.release).toBe("r-2");
    // the unchanged file is the held set's own: one file, named by both sets; only the new core and the manifest written
    const water1 = heldPath(held, manifest(v1).files.water!), water2 = heldPath(next, manifest(v2, "r-2").files.water!);
    expect(water2).toBe(water1);
    expect(new TextDecoder().decode(await fs.read(water2))).toBe("w1");
    expect(writes.filter((p) => !p.includes("/manifest-"))).toEqual(
      [`${heldPath(next, manifest(v2, "r-2").files.core!)}.part`, "release/current.part"]);   // the new core, THE SWAP
    expect([...fs.files.keys()].filter((k) => k.startsWith("release/r-"))).toEqual(
      [held.manifest, next.manifest]);                                          // the release folders hold manifests only
  });
  it("an unchanged file that no longer matches on disk is downloaded again, never copied", async () => {
    // a file opened in place can be touched by the engine (a journal mode written into its header): its bytes are no
    // longer the manifest's, and copying it would fail the re-verify and strand the update
    const fs = memFs(), log: string[] = [];
    const v1 = { core: "c1", water: "w1" };
    const held = await install(manifest(v1), fs, server(v1, log), "https://r2/");
    fs.files.set(heldPath(held, manifest(v1).files.water!), enc("w1 touched"));
    log.length = 0;
    const v2 = { core: "c2", water: "w1" };
    const next = await install(manifest(v2, "r-2"), fs, server(v2, log), "https://r2/", held);
    expect(log).toEqual(["https://r2/r-2/core-x.sqlite.gz", "https://r2/r-2/water-x.sqlite.gz"]);
    // (T1590) the store file is replaced by the verified bytes: right for every set that names that sha
    expect(new TextDecoder().decode(await fs.read(heldPath(next, manifest(v2, "r-2").files.water!)))).toBe("w1");
  });
  it("tiles and their mask stream to disk (never held whole), only when the tile version moves", async () => {
    const fs = memFs(), log: string[] = [], streamed: string[] = [];
    const tile = enc("PMTiles bytes"), mask = enc('{"type":"FeatureCollection"}');
    const tiles = (id: string) => ({
      compatible: [`${H}.*`], assets: null,
      current: { id, url: `tiles/${id}/atlas-${id}.pmtiles`, bytes: tile.length, sha256: sha256Hex(tile) },
      mask: { url: `tiles/${id}/bc_outside.geojson`, bytes: mask.length, sha256: sha256Hex(mask) },
    });
    const toDisk = async (url: string, path: string, e: { bytes: number; sha256: string }, onBytes?: (n: number) => void) => {
      streamed.push(`${url} -> ${path}`);
      const b = url.endsWith(".pmtiles") ? tile : mask;
      expect(sha256Hex(b)).toBe(e.sha256);
      onBytes?.(b.length);
      await fs.write(`${path}.part`, b);
      await fs.rename(`${path}.part`, path);
    };
    const m1 = { ...manifest({ core: "c1" }), tiles: tiles(`${H}.aaa`) } as Manifest;
    const progress: string[] = [];
    const held = await install(m1, fs, server({ core: "c1" }, log), "https://r2/", null,
                               (p) => progress.push(`${p.file} ${p.bytes}/${p.of}`), toDisk);
    expect(streamed).toEqual([
      `https://r2/tiles/${H}.aaa/atlas-${H}.aaa.pmtiles -> release/tiles/${H}.aaa/atlas-${H}.aaa.pmtiles`,
      `https://r2/tiles/${H}.aaa/bc_outside.geojson -> release/tiles/${H}.aaa/bc_outside.geojson`]);
    const T = 2 + tile.length + mask.length;
    // each streamed file reports while it streams (here: once, whole) and again when it is in place; (T298) the big
    // files stream side by side and the bar counts the bytes of all of them
    expect(progress).toEqual([`core 2/${T}`, `tiles 15/${T}`, `mask ${T}/${T}`, `tiles ${T}/${T}`, `mask ${T}/${T}`]);
    expect(held.tiles).toBe(`${H}.aaa`);
    streamed.length = 0;
    const m2 = { ...manifest({ core: "c2" }, "r-2"), tiles: tiles(`${H}.aaa`) } as Manifest;
    await install(m2, fs, server({ core: "c2" }, log), "https://r2/", held, () => {}, toDisk);
    expect(streamed).toEqual([]);                              // a data-only release never touches the tiles
  });
  it("a crash at the swap, or a failed sha, keeps the old set in force", async () => {
    const fs = memFs(), log: string[] = [];
    const v1 = { core: "c1" };
    const held = await install(manifest(v1), fs, server(v1, log), "https://r2/");
    fs.failRename = POINTER;
    await expect(install(manifest({ core: "c2" }, "r-2"), fs, server({ core: "c2" }, log), "https://r2/", held))
      .rejects.toThrow("crash");
    expect((await heldFrom(fs))!.release).toBe("r-1");
    fs.failRename = undefined;
    await expect(install(manifest({ core: "c3" }, "r-3"), fs, server({ core: "WRONG" }, log), "https://r2/", held))
      .rejects.toThrow(/sha mismatch/);
    expect((await heldFrom(fs))!.release).toBe("r-1");
  });
});

describe("the basemap (T75): installed with the release, kept until its id moves, never half-swapped", () => {
  const ground = (b: string) => enc(`PMTiles ${b}`);
  const withBasemap = (m: Manifest, id: string | null, body = id ?? ""): Manifest => ({
    ...m, basemap: id === null ? null
      : { id, url: `basemap/${id}/${id}.pmtiles`, bytes: ground(body).length, sha256: sha256Hex(ground(body)) },
  }) as Manifest;
  const disk = (fs: ReturnType<typeof memFs>, streamed: string[], serve: (url: string) => Uint8Array) =>
    async (url: string, path: string, e: { bytes: number; sha256: string }, onBytes?: (n: number) => void) => {
      streamed.push(path);
      const b = serve(url);
      if (sha256Hex(b) !== e.sha256) throw new Error(`sha mismatch for ${url}`);
      onBytes?.(b.length);
      await fs.write(`${path}.part`, b);
      await fs.rename(`${path}.part`, path);
    };

  it("streams on first install, not on a data-only update, again when its id moves; the old one is pruned", async () => {
    const fs = memFs(), log: string[] = [], streamed: string[] = [];
    const serve = (url: string) => ground(url.includes("basemap-bbb") ? "basemap-bbb" : "basemap-aaa");
    const m1 = withBasemap(manifest({ core: "c1" }), "basemap-aaa");
    const held = await install(m1, fs, server({ core: "c1" }, log), "https://r2/", null, () => {}, disk(fs, streamed, serve));
    expect(streamed).toEqual(["release/basemap/basemap-aaa/basemap-aaa.pmtiles"]);
    expect(held.basemap).toBe("basemap-aaa");
    streamed.length = 0;
    const m2 = withBasemap(manifest({ core: "c2" }, "r-2"), "basemap-aaa");
    const held2 = await install(m2, fs, server({ core: "c2" }, log), "https://r2/", held, () => {}, disk(fs, streamed, serve));
    expect(streamed).toEqual([]);                              // the ground is not fetched again for a data release
    const m3 = withBasemap(manifest({ core: "c2" }, "r-3"), "basemap-bbb");
    const held3 = await install(m3, fs, server({ core: "c2" }, log), "https://r2/", held2, () => {}, disk(fs, streamed, serve));
    expect(streamed).toEqual(["release/basemap/basemap-bbb/basemap-bbb.pmtiles"]);
    expect(held3.basemap).toBe("basemap-bbb");
    await prune(fs, held2, m2, held3, m3);
    expect(await fs.exists("release/basemap/basemap-aaa/basemap-aaa.pmtiles")).toBe(false);
    expect(await fs.exists("release/basemap/basemap-bbb/basemap-bbb.pmtiles")).toBe(true);
  });

  it("a basemap whose bytes are not the manifest's leaves the old set in force", async () => {
    const fs = memFs(), log: string[] = [], streamed: string[] = [];
    const m1 = withBasemap(manifest({ core: "c1" }), "basemap-aaa");
    const held = await install(m1, fs, server({ core: "c1" }, log), "https://r2/", null, () => {},
                               disk(fs, streamed, () => ground("basemap-aaa")));
    const m2 = withBasemap(manifest({ core: "c2" }, "r-2"), "basemap-bbb");
    await expect(install(m2, fs, server({ core: "c2" }, log), "https://r2/", held, () => {},
                         disk(fs, streamed, () => ground("WRONG")))).rejects.toThrow(/sha mismatch/);
    const now = (await heldFrom(fs))!;
    expect([now.release, now.basemap]).toEqual(["r-1", "basemap-aaa"]);
  });
});

describe("(T1104) a refused salmon slice is asked for once per session leg", () => {
  const hx = Array.from({ length: 8 }, (_, i) => parseInt(H.slice(2 * i, 2 * i + 2), 16));
  const head = (() => {
    const body = enc(JSON.stringify({
      format: "salmon/4", credit: "x", default: 0, shards: ["2"], regions: {},
      verdicts: [{ s: "closed", t: "closed" }], gears: [[]],
      chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 0] }], unmapped: [] }));
    return new Uint8Array([0x42, 0x43, 0x53, 0x41, 4, ...hx, body.length & 255, (body.length >> 8) & 255, 0, 0, ...body]);
  })();
  const m = manifest({ core: "c", salmon: "s", "salmon-2": "s2" });
  const make = (status = 404) => {
    const asked: string[] = [];
    const reported: unknown[] = [];
    let refuse = true;
    const src = { bytes: async (n: string) => {
      asked.push(n);
      if (n === "salmon") return head;
      if (refuse) throw new NetError(`${n}: HTTP ${status}`, "http", status);
      return new Uint8Array();
    } };
    const L = releaseLoader(m, src, fakeOpen());
    return { L, asked, reported, allow: () => { refuse = false; } };
  };
  it("N callers (salmon reads and the prefetch) ask a refused slice once; a resume asks again", async () => {
    const { L, asked } = make();
    const calls = [L.salmon(["2" as never]), L.salmon(["2" as never]), L.prefetch("salmon-2" as never), L.salmon(["2" as never])];
    const done = await Promise.allSettled(calls);
    expect(done.map((d) => d.status)).toEqual(["rejected", "rejected", "rejected", "rejected"]);
    await Promise.allSettled([L.salmon(["2" as never]), L.prefetch("salmon-2" as never)]);   // later callers too
    expect(asked.filter((n) => n === "salmon-2")).toHaveLength(1);
    L.forgetRefused?.();
    await Promise.allSettled([L.salmon(["2" as never])]);
    expect(asked.filter((n) => n === "salmon-2")).toHaveLength(2);
  });
  it("(T1747) the map's read of every slice is an extra; a page's own region is an answer, and raises one on its way", async () => {
    const asked: string[] = [];
    let land!: () => void;
    const line = new Promise<void>((r) => { land = r; });
    const src = { bytes: async (n: string, o?: { extra?: boolean }) => {
      asked.push(`${n} ${o?.extra ? "extra" : "answer"}`);
      if (n === "salmon") return head;
      await line; return new Uint8Array();
    } };
    const L = releaseLoader(m, src, fakeOpen());
    const map = L.salmon();
    await new Promise((r) => setTimeout(r, 0));
    const calls = [map, L.salmon(["2" as never]), L.salmon(["2" as never])];
    await new Promise((r) => setTimeout(r, 0));
    expect(asked).toEqual(["salmon extra", "salmon-2 extra", "salmon-2 answer"]);
    land(); await Promise.allSettled(calls);
  });
  it("every caller gets the refusal marked shown-not-reported (the loader reported it once)", async () => {
    const { L } = make();
    const done = await Promise.allSettled([L.salmon(["2" as never]), L.salmon(["2" as never])]);
    for (const d of done) {
      expect(d.status).toBe("rejected");
      const e = (d as PromiseRejectedResult).reason as NetError;
      expect(e).toBeInstanceOf(NetError);
      expect(e.status).toBe(404);
      expect(isEnvironment(e)).toBe(true);
    }
  });
  it.each([408, 425, 429])("a %i is a \"try later\", not a refusal: asked again", async (status) => {
    const { L, asked } = make(status);
    await Promise.allSettled([L.salmon(["2" as never])]);
    await Promise.allSettled([L.salmon(["2" as never])]);
    expect(asked.filter((n) => n === "salmon-2")).toHaveLength(2);
  });
});
