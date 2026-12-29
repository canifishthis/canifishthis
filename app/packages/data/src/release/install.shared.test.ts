/**
 * (T1590) EACH DATA FILE KEPT ONCE, BY CONTENT: `release/data/<sha256>`, named by every set that holds those bytes. A prune
 * deletes a store file only when no held set names it — the new set, and the records on disk (`release/current`,
 * `release/previous`), read by the prune itself — and an unreadable record deletes no data at all (said, W46). An older
 * app's set (no `shared`, its files in `release/<release>/`) is pruned by its folder, or file by file beside a set that
 * keeps the folder.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { sha256Hex } from "../sha256";
import { parseManifest, type Held, type Manifest } from "../manifest";
import { heldFrom, heldPath, install, POINTER, PREVIOUS, prune, REFUSED, storePath, sweepMaps, sweepStore, writeHeld, type ReleaseFs } from "./install";

const enc = (s: string) => new TextEncoder().encode(s);
const H = "d768d6e135e62b99";
const sha = (s: string) => sha256Hex(enc(s));

function manifest(release: string, bodies: Record<string, string>): Manifest {
  return parseManifest({
    format: "app-manifest/2", data_release: release,
    tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
    files: Object.fromEntries(Object.entries(bodies).map(([k, b]) => [k, {
      url: `${release}/${k}-${sha(b).slice(0, 12)}.bin.gz`, bytes: enc(b).length, gz: 0, sha256: sha(b), format: `${k}/1`,
      section_handles: H }])),
    regulations: { valid_until: null, versions: null },
  });
}

function memFs(): ReleaseFs & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    exists: async (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(`${p}/`)),
    read: async (p) => { const b = files.get(p); if (!b) throw new Error(`no ${p}`); return b; },
    write: async (p, b) => { files.set(p, b); },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
    remove: async (p) => { for (const k of [...files.keys()]) if (k === p || k.startsWith(`${p}/`)) files.delete(k); },
    list: async (p) => [...new Set([...files.keys()].filter((k) => k.startsWith(`${p}/`)).map((k) => k.slice(p.length + 1).split("/")[0]!))],
  };
}

const serve = (bodies: Record<string, string>, log: string[] = []) => async (url: string) => {
  log.push(url);
  const name = url.split("/").pop()!.replace(/-[0-9a-f]{12}\.bin\.gz$/, "");
  return enc(bodies[name]!);
};

/** A set as an older app (0.12.0) installed it: its files in its release folder, a pointer with no `shared`. */
async function legacyInstall(fs: ReturnType<typeof memFs>, m: Manifest, bodies: Record<string, string>): Promise<Held> {
  for (const [k, e] of Object.entries(m.files)) fs.files.set(`release/${m.data_release}/${e.url.split("/").pop()!.replace(/\.gz$/, "")}`, enc(bodies[k]!));
  const mpath = `release/${m.data_release}/manifest-legacy.json`;
  fs.files.set(mpath, enc(JSON.stringify(m)));
  const h: Held = { release: m.data_release, tiles: null, basemap: null, assets: null, synopsis: null, manifest: mpath,
                    files: Object.fromEntries(Object.entries(m.files).map(([k, e]) => [k, e.sha256])) };
  await writeHeld(fs, POINTER, h);
  return h;
}

const store = (fs: ReturnType<typeof memFs>) => [...fs.files.keys()].filter((k) => k.startsWith("release/data/")).sort();

describe("(T1590) the shared store and its prune", () => {
  let reported: unknown[] = [];
  let unsink = () => {};
  beforeEach(() => { reported = []; unsink = setFailureSink((e) => reported.push(e)); });
  afterEach(() => unsink());

  it("a store file is deleted only when no held set names it: the new set, or a record on disk (`release/previous`)", async () => {
    const fs = memFs();
    const A = { core: "core A", water: "water", paint: "paint A" };
    const B = { core: "core B", water: "water", paint: "paint A" };
    const C = { core: "core C", water: "water", paint: "paint C" };
    const mA = manifest("r-a", A), mB = manifest("r-b", B), mC = manifest("r-c", C);
    const a = await install(mA, fs, serve(A), "https://r2/");
    const b = await install(mB, fs, serve(B), "https://r2/", a);
    const c = await install(mC, fs, serve(C), "https://r2/", b);
    // a record still names A (say a set a rollback is to retry beside it): pruning B keeps what A names
    await writeHeld(fs, PREVIOUS, a);
    await prune(fs, b, mB, c, mC);
    expect(store(fs)).toEqual([sha("core A"), sha("core C"), sha("paint A"), sha("paint C"), sha("water")].map(storePath).sort());
    // the record gone: pruning A deletes its own files, never the one C names (water)
    await fs.remove(PREVIOUS);
    await prune(fs, a, mA, c, mC);
    expect(store(fs)).toEqual(Object.values(C).map((s) => storePath(sha(s))).sort());
    expect([...fs.files.keys()].filter((k) => /^release\/r-[ab]\//.test(k))).toEqual([]);
    expect(reported).toEqual([]);
  });

  it("two names with the same bytes are one file, kept while either set names it", async () => {
    const fs = memFs();
    const A = { core: "same", water: "w A" }, B = { core: "c B", water: "same" };
    const a = await install(manifest("r-a", A), fs, serve(A), "https://r2/");
    const b = await install(manifest("r-b", B), fs, serve(B), "https://r2/", a);
    expect(heldPath(a, manifest("r-a", A).files.core!)).toBe(heldPath(b, manifest("r-b", B).files.water!));
    await prune(fs, a, manifest("r-a", A), b, manifest("r-b", B));
    expect(store(fs)).toEqual([sha("c B"), sha("same")].map(storePath).sort());
  });

  it("a record that cannot be read: reported, and no data file or folder deleted (what it names is not known)", async () => {
    const fs = memFs();
    const A = { core: "core A" }, B = { core: "core B" };
    const mA = manifest("r-a", A), mB = manifest("r-b", B);
    const a = await install(mA, fs, serve(A), "https://r2/");
    const b = await install(mB, fs, serve(B), "https://r2/", a);
    fs.files.set(PREVIOUS, enc("{ not json"));
    await prune(fs, a, mA, b, mB);
    expect(store(fs)).toEqual([sha("core A"), sha("core B")].map(storePath).sort());
    expect(fs.files.has(a.manifest!)).toBe(true);
    expect(reported.map(String)).toEqual([expect.stringMatching(/^Error: \[prune\] release\/previous could not be read .*: no data file is deleted$/)]);
  });

  it("an update over an older app's set copies its unchanged files into the store once; its folder is pruned whole", async () => {
    const fs = memFs(), log: string[] = [];
    const A = { core: "core A", water: "water" }, B = { core: "core B", water: "water" };
    const mA = manifest("r-a", A), mB = manifest("r-b", B);
    const a = await legacyInstall(fs, mA, A);
    expect(heldPath(a, mA.files.water!)).toBe(`release/r-a/water-${sha("water").slice(0, 12)}.bin`);
    const b = await install(mB, fs, serve(B, log), "https://r2/", a);
    expect(log).toEqual([`https://r2/${mB.files.core!.url}`]);                  // water copied, never downloaded
    expect(b.shared).toBe(true);
    expect(store(fs)).toEqual([sha("core B"), sha("water")].map(storePath).sort());
    expect(fs.files.has(heldPath(a, mA.files.water!))).toBe(true);              // the older set stays whole until pruned
    await prune(fs, a, mA, b, mB);
    expect([...fs.files.keys()].filter((k) => k.startsWith("release/r-a"))).toEqual([]);
    expect(store(fs)).toEqual([sha("core B"), sha("water")].map(storePath).sort());
  });

  it("an older app's set in the folder the new set keeps its manifest in (a tile-only release): its files go one by one, the new manifest stays", async () => {
    const fs = memFs();
    const A = { core: "core A", water: "water" };
    const m = manifest("r-a", A);
    const a = await legacyInstall(fs, m, A);
    const m2 = { ...m, tiles: { ...m.tiles, compatible: [`${H}.*`, "moved"] } } as Manifest;     // other manifest bytes
    const b = await install(m2, fs, serve(A), "https://r2/", a);
    expect(b.release).toBe("r-a");
    await prune(fs, a, m, b, m2);
    expect([...fs.files.keys()].filter((k) => k.startsWith("release/r-a/")).sort()).toEqual([b.manifest]);
    expect(store(fs)).toEqual([sha("core A"), sha("water")].map(storePath).sort());
    // the same, with the older set's manifest unreadable: its files stay, and that is said
    const fs2 = memFs();
    const a2 = await legacyInstall(fs2, m, A);
    const b2 = await install(m2, fs2, serve(A), "https://r2/", a2);
    await prune(fs2, a2, null, b2, m2);
    expect(fs2.files.has(heldPath(a2, m.files.core!))).toBe(true);
    expect(reported.map(String)).toEqual(["Error: [prune] r-a: its manifest is unreadable; its data files in release/r-a stay"]);
  });

  it("a rollback from a new set to an older app's set deletes only the new set's own store files", async () => {
    const fs = memFs();
    const A = { core: "core A", water: "water" }, B = { core: "core B", water: "water" };
    const mA = manifest("r-a", A), mB = manifest("r-b", B);
    const a = await legacyInstall(fs, mA, A);
    const b = await install(mB, fs, serve(B), "https://r2/", a);
    // boot's refusal: the pointer back to the older set, the new one pruned beside it
    await writeHeld(fs, POINTER, a);
    await prune(fs, b, mB, a, mA);
    expect(store(fs)).toEqual([]);
    for (const e of Object.values(mA.files)) expect(fs.files.has(heldPath(a, e))).toBe(true);
    expect(fs.files.has(a.manifest!)).toBe(true);
  });

  it("the sweep deletes what an abandoned stage left (a verified file, a `.dl`), keeps what any record names and a claim under way", async () => {
    const fs = memFs();
    const A = { core: "core A", water: "water" }, B = { core: "core B", water: "water" }, R = { core: "core R" };
    const a = await install(manifest("r-a", A), fs, serve(A), "https://r2/");
    const b = await install(manifest("r-b", B), fs, serve(B), "https://r2/", a);        // PREVIOUS = a, current = b
    const r = await install(manifest("r-r", R), fs, serve(R), "https://r2/", b);
    await writeHeld(fs, REFUSED, r);
    await writeHeld(fs, POINTER, b);
    await writeHeld(fs, PREVIOUS, a);
    // a stage killed part way: one verified file it placed, a claimed body, a claim under way
    const orphan = storePath(sha("core X"));
    fs.files.set(orphan, enc("core X"));
    fs.files.set(`${storePath(sha("core Y"))}.dl`, enc("gz"));
    fs.files.set(`${storePath(sha("core Z"))}.dl.claim`, enc("half"));
    fs.files.set(`${storePath(sha("core Z"))}.dl.claim.src`, enc("7 4"));
    await sweepStore(fs, manifest("r-n", { core: "core N" }));
    expect(store(fs)).toEqual([...[sha("core A"), sha("core B"), sha("core R"), sha("water")].map(storePath),
      `${storePath(sha("core Z"))}.dl.claim`, `${storePath(sha("core Z"))}.dl.claim.src`].sort());
    expect(fs.files.has(orphan)).toBe(false);
    expect(fs.files.has(`${storePath(sha("core Y"))}.dl`)).toBe(false);
    expect(reported).toEqual([]);
  });

  it("(T1763) an update stopped part way keeps its finished files while it is the newest, and with no signal nothing is swept", async () => {
    const fs = memFs();
    const A = { core: "core A", water: "water" }, B = { core: "core B", water: "water" };
    await install(manifest("r-a", A), fs, serve(A), "https://r2/");
    const kept = store(fs), done = storePath(sha("core B"));
    fs.files.set(done, enc("core B"));                                 // B's small file is in; its map was still coming
    fs.files.set(storePath(sha("core X")), enc("core X"));             // an update nobody goes on with
    await sweepStore(fs, null);
    expect(store(fs)).toEqual([...kept, done, storePath(sha("core X"))].sort());
    await sweepStore(fs, manifest("r-b", B));
    expect(store(fs)).toEqual([...kept, done].sort());                 // MUTATION PIN: B's file deleted at every start
    const asked: string[] = [];
    await install(manifest("r-b", B), fs, serve(B, asked), "https://r2/", await heldFrom(fs));
    expect(asked).toEqual([]);                                         // nothing is downloaded twice
    await sweepStore(fs, manifest("r-c", { core: "core C" }));         // overtaken: A and B are on record or gone
    expect(store(fs)).toContain(done);
    expect(reported).toEqual([]);
  });

  it("a claim pair beside a live job survives a boot's sweep (the moved tail of a source already cut short)", async () => {
    const fs = memFs();
    await install(manifest("r-a", { core: "core A" }), fs, serve({ core: "core A" }), "https://r2/");
    const at = `${storePath(sha("core B"))}.dl`;
    fs.files.set(`${at}.claim`, enc("the moved tail"));
    fs.files.set(`${at}.claim.src`, enc("12 4096"));
    await sweepStore(fs, manifest("r-n", { core: "core N" }));
    expect(fs.files.get(`${at}.claim`)).toEqual(enc("the moved tail"));
    expect(fs.files.get(`${at}.claim.src`)).toEqual(enc("12 4096"));
  });

  it("(T2119) a file taken from the system and not yet installed survives the sweep while its set is wanted, and goes once installed", async () => {
    const fs = memFs();
    await install(manifest("r-a", { core: "core A" }), fs, serve({ core: "core A" }), "https://r2/");
    const at = `${storePath(sha("core B"))}.dl`;
    fs.files.set(at, enc("core B"));
    await sweepStore(fs, manifest("r-b", { core: "core B" }));
    expect(fs.files.has(at)).toBe(true);
    fs.files.set(storePath(sha("core B")), enc("core B"));
    await sweepStore(fs, manifest("r-b", { core: "core B" }));
    expect([fs.files.has(at), fs.files.has(storePath(sha("core B")))]).toEqual([false, true]);
    fs.files.set(at, enc("core B"));
    await sweepStore(fs, manifest("r-n", { core: "core N" }));
    expect(fs.files.has(at)).toBe(false);
  });

  it("the sweep with a record that cannot be read: reported, and nothing deleted", async () => {
    const fs = memFs();
    await install(manifest("r-a", { core: "core A" }), fs, serve({ core: "core A" }), "https://r2/");
    fs.files.set(storePath(sha("core X")), enc("core X"));
    fs.files.set(REFUSED, enc("{ not json"));
    const before = store(fs);
    await sweepStore(fs, manifest("r-n", { core: "core N" }));
    expect(store(fs)).toEqual(before);
    expect(reported.map(String)).toEqual([expect.stringMatching(/^Error: \[sweep\] release\/refused could not be read .*: nothing is deleted$/)]);
  });

  it("a record naming a path outside the release (`../../spots`) is refused and reported: spots stay", async () => {
    const fs = memFs();
    fs.files.set("spots/spots.json", enc("my spots"));
    fs.files.set("spots/photos/p1.jpg", enc("a photo"));
    const A = { core: "core A" };
    const mA = manifest("r-a", A);
    const a = await install(mA, fs, serve(A), "https://r2/");
    const evil = { ...a, release: "../../spots", manifest: "../../spots", files: { core: "../../spots", water: "../spots" } } as Held;
    await prune(fs, evil, mA, a, mA);
    await prune(fs, { ...evil, shared: undefined }, mA, a, mA);
    await prune(fs, { ...a, manifest: "../spots/spots.json", tiles: "../../spots" }, mA, { ...a, tiles: "v2" }, mA);
    expect(fs.files.get("spots/spots.json")).toEqual(enc("my spots"));
    expect(fs.files.get("spots/photos/p1.jpg")).toEqual(enc("a photo"));
    expect(store(fs)).toEqual([storePath(sha("core A"))]);
    const said = reported.map(String);
    expect(said).toContain('Error: [prune] refused to delete the store entry "../../spots" (a data file of the old set): not a sha256');
    expect(said).toContain('Error: [prune] refused the release "../../spots": not one folder name; its folder and files stay');
    expect(said).toContain('Error: [prune] refused to delete "../spots/spots.json" (the old set\'s manifest): not a release path');
    expect(said).toContain('Error: [prune] refused the tile version "../../spots": not one folder name');
    // the sweep refuses a store entry that is not one plain name
    const odd = { ...fs, list: async () => [".."] };
    await sweepStore(odd, manifest("r-n", { core: "core N" }));
    expect(reported.map(String)).toContain('Error: [sweep] refused the store entry "..": not one name');
    expect(fs.files.get("spots/spots.json")).toEqual(enc("my spots"));
  });
});

describe("(T1697) a swap killed between its delete and its move", () => {
  let reported: unknown[] = [];
  let unsink = () => {};
  beforeEach(() => { reported = []; unsink = setFailureSink((e) => reported.push(e)); vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => { unsink(); vi.restoreAllMocks(); });
  /** a phone with A in force and B installed, killed after `release/current` was deleted */
  const killed = async () => {
    const fs = memFs();
    const a = await install(manifest("r-a", { core: "core A" }), fs, serve({ core: "core A" }), "https://r2/");
    const b = await install(manifest("r-b", { core: "core B" }), fs, serve({ core: "core B" }), "https://r2/", a);
    await writeHeld(fs, PREVIOUS, a);
    await fs.rename(POINTER, `${POINTER}.part`);
    return { fs, a, b };
  };

  it("the new set is in force: its record goes where it belongs, so the next launch and the sweep read it too", async () => {
    const { fs, b } = await killed();
    expect(await heldFrom(fs)).toEqual(b);
    expect([fs.files.has(POINTER), fs.files.has(`${POINTER}.part`), await heldFrom(fs), reported]).toEqual([true, false, b, []]);
    await sweepStore(fs, manifest("r-n", { core: "core N" }));
    expect(store(fs)).toEqual([sha("core A"), sha("core B")].map(storePath).sort());
  });

  it("its record cut short: reported, and the set before it is in force", async () => {
    const { fs, a } = await killed();
    fs.files.set(`${POINTER}.part`, enc('{"release":"r-b","fi'));
    expect(await heldFrom(fs)).toEqual(a);
    expect([fs.files.has(POINTER), reported.length]).toEqual([true, 1]);
  });

  it("nothing installed: none, as before", async () => {
    expect([await heldFrom(memFs()), reported]).toEqual([null, []]);
  });
});

describe("(T1697) the map files of an update that a newer one overtook", () => {
  let reported: unknown[] = [];
  let unsink = () => {};
  beforeEach(() => { reported = []; unsink = setFailureSink((e) => reported.push(e)); vi.spyOn(console, "info").mockImplementation(() => {}); });
  afterEach(() => { unsink(); vi.restoreAllMocks(); });
  /** `v`: its tiles and basemap; the files come from `serveMaps` by their url */
  const withMaps = (release: string, v: string): Manifest => {
    const m = manifest(release, { core: `core ${v}` });
    const big = (body: string) => ({ bytes: enc(body).length, sha256: sha(body) });
    return parseManifest({ ...m, tiles: { ...m.tiles, current: { id: `${H}.${v}`, url: `tiles/${H}.${v}/atlas.pmtiles`, ...big(`tiles ${v}`) } },
                           basemap: { id: `b${v}`, url: `basemap/b${v}.pmtiles`, ...big(`base ${v}`) } });
  };
  const serveMaps = async (url: string) => {
    const v = /\.(\w)\/atlas/.exec(url)?.[1], b = /basemap\/b(\w)/.exec(url)?.[1], r = /r-(\w)\/core/.exec(url)?.[1];
    return enc(v ? `tiles ${v}` : b ? `base ${b}` : `core ${r}`);
  };
  const maps = (fs: ReturnType<typeof memFs>) => [...fs.files.keys()].filter((k) => /^release\/(tiles|basemap|r-)/.test(k)).map((k) => k.replace(/manifest-.*/, "manifest")).sort();
  const files = (v: string) => [`release/basemap/b${v}.pmtiles`, `release/r-${v}/manifest`, `release/tiles/${H}.${v}/atlas.pmtiles`];
  /** A in force; X came down whole and was stopped just before its swap */
  const stopped = async () => {
    const fs = memFs();
    await install(withMaps("r-a", "a"), fs, serveMaps, "https://r2/");
    const pointer = fs.files.get(POINTER)!;
    await install(withMaps("r-x", "x"), fs, serveMaps, "https://r2/", await heldFrom(fs));
    fs.files.set(POINTER, pointer);
    return fs;
  };

  it("removed once a newer release is out: its tiles, its base map and its release folder; the set in force stays whole", async () => {
    const fs = await stopped();
    expect(maps(fs)).toEqual([...files("a"), ...files("x")].sort());
    await sweepMaps(fs, withMaps("r-y", "y"));
    expect([maps(fs), reported]).toEqual([files("a").sort(), []]);
  });

  it("kept while it is still the newest (it goes on from them), and while the newest is not known", async () => {
    const fs = await stopped();
    fs.files.set(`release/tiles/${H}.x/mask.bin.part`, enc("half"));
    const all = maps(fs);
    await sweepMaps(fs, null);
    expect(maps(fs)).toEqual(all);
    await sweepMaps(fs, withMaps("r-x", "x"));
    expect([maps(fs), reported]).toEqual([all, []]);
  });

  it("a file coming in stays: the newest one's `.part`, and any a native claim is moving", async () => {
    const fs = await stopped();
    fs.files.set("release/basemap/by.pmtiles.part", enc("half"));
    fs.files.set(`release/tiles/${H}.x/mask.bin.part.claim`, enc("half"));
    await sweepMaps(fs, withMaps("r-y", "y"));
    expect(maps(fs)).toEqual([...files("a"), "release/basemap/by.pmtiles.part", `release/tiles/${H}.x/atlas.pmtiles`,
                              `release/tiles/${H}.x/mask.bin.part.claim`].sort());
  });

  it("the set in force with a manifest that cannot be read: reported, and nothing deleted", async () => {
    const fs = await stopped();
    const held = (await heldFrom(fs))!;
    fs.files.set(held.manifest!, enc("{ not json"));
    const all = maps(fs);
    await sweepMaps(fs, withMaps("r-y", "y"));
    expect(maps(fs)).toEqual(all);
    expect(reported.map(String)).toEqual([expect.stringMatching(/^Error: \[sweep\] release\/current or its manifest could not be read .*: no map file is deleted$/)]);
  });
});
