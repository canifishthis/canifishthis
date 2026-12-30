/**
 * P11: START-UP OVER THE RELEASE — the function App.tsx runs (`bootRelease`), driven over a real release.
 *
 *   web (Tier 1, the fixture release)    `bootRelease` and the map's status fetch the manifest and paint, and NOTHING
 *                                        else; the first tap adds core; never a dev-path file. This does NOT mount the
 *                                        Shell. Of what the Shell reads on the map tab, the counts wait for a screen that
 *                                        shows them (`ui/src/datafacts.render.test.tsx`); the flow standings
 *                                        (`usePanelStandings`) do NOT wait — once the map reports its visible sections
 *                                        and the feed is up they open flow-area, core and conditions. So "manifest +
 *                                        paint only" holds up to the first viewport report, not past it (unmeasured in
 *                                        a mounted Shell).
 *   native (Tier 1, an in-memory disk)   first run installs every file with progress; an offline launch opens the held
 *                                        set; a newer release downloads only its changed files, in the background, and
 *                                        is used — and the old set pruned — at the next launch. A tile-only release
 *                                        (same data_release) is an update too, and its old tile folder is pruned; a tile
 *                                        rebuild that keeps its assets id still gets the assets folder under the new
 *                                        tile version (copied from the held one); a new
 *                                        set that will not open is rolled back to the one it replaced; a launch killed
 *                                        right after the swap still prunes.
 *   the Vedder (Tier 2, the live release: RELEASE_DIR=data/release/r-…)
 *                                        opening gnis:3062 adds core + water + regs-2 (the loader's `opened()`), and a
 *                                        water in Region 5 then fetches regs-5 only. Without RELEASE_DIR it says so.
 */
import { describe, expect, it, vi } from "vitest";
import { ageClosedLabels, megabytes, setFailureSink, UPDATE_WORDS } from "@app/core";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import { unzlibSync, zlibSync } from "fflate";
import { fetchVerified, sha256Hex, type ItemId, type Manifest } from "@app/data";
import { AppTooOldError, assetsDigest, bootRelease, bootSaid, heldPath, POINTER, releaseTiles, SpaceError, UnreadableError, type Booted, type DownloadControls, type ReleaseFs, type ReleasePlatform }
  from "@app/data/release";
import { readsRelease } from "../packages/data/src/manifest";
import { background, type BackgroundNative, type BgJob } from "../packages/data/src/release/bgDownload";
import { partDownload, type PartFs } from "../packages/data/src/release/install";
import { PACK_FILES } from "../packages/data/src/pack.generated";
import { createUpdateService, releaseMoved } from "../packages/data/src/update/service";
import { releaseCache } from "../packages/data/src/release/drivers/cache.web";
import { releaseSource } from "../packages/data/src/release/drivers/source.web";
import { releaseStatus, statusOf } from "../packages/ui/src/release";
import { ageClosedFixture } from "../packages/data/src/sql/drivers/releaseDir";
import { fixtureRelease, namedRelease, nodeOpener, releaseFetch, type FixtureRelease } from "../conformance/src/fixtureRelease";

const BASE = "https://r2.test/release/";
// (T404) the environment's map assets folder is required: the map never falls back to another environment's host
const DEV_TILES = { atlas: "dev:atlas.pmtiles", basemap: "dev:basemap.pmtiles", outside: "dev:bc_outside.geojson",
                    assets: "dev:map-assets/v1/" };
const DEV_PATH = /province\.sqlite|status_index\.bin|atlas\.meta\.json|bundle\.sqlite/;

/** The web half, for real (sql.js aside: node:sqlite opens the same verified bytes). */
const web: ReleasePlatform = {
  releaseOpener: () => nodeOpener(),
  releaseCache: () => releaseCache(),
  releaseSource: (m, at) => releaseSource(m, at),
  device: () => null,
};

describe("web: a cold start is the manifest and paint, then each file on first need", () => {
  it("fetches manifest + paint before the first coloured map, and nothing else", async () => {
    const fx = fixtureRelease("plain"), log: string[] = [];
    const m = JSON.parse(await (await releaseFetch(BASE, fx.dir, [])(`${BASE}manifest.json`)).text()) as Manifest;
    const stages: string[] = [];
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                  platform: web, fetch: releaseFetch(BASE, fx.dir, log), onStage: (s) => stages.push(s) });
    expect(stages).toEqual(["manifest", "paint"]);
    expect(log).toEqual([`${BASE}manifest.json`, `${BASE}${m.files.paint!.url}`]);
    expect(b.loader.opened()).toEqual(["paint"]);
    // the map's status is paint's, decoded already: colouring fetches nothing more
    const status = await statusOf(releaseStatus(b.loader));
    expect(status).toBe(b.paint!.status);
    expect(log.length).toBe(2);
    // the first tap: core, and only core
    expect(await b.source.itemForSection(0 as never)).not.toBeUndefined();
    expect(log).toEqual([`${BASE}manifest.json`, `${BASE}${m.files.paint!.url}`, `${BASE}${m.files.core!.url}`]);
    expect(log.filter((u) => DEV_PATH.test(u))).toEqual([]);
    // no tile version folder in the fixture: the map keeps the development endpoints
    expect(releaseTiles(b, DEV_TILES)).toEqual({ ...DEV_TILES, keys: null });     // (T1446) an unkeyed release: ids are handles
  });

  it("(T1706) a release that opened drops the files kept for older ones, and keeps its own", async () => {
    const fx = fixtureRelease("plain"), kept = new Map<string, Response>();
    const m = JSON.parse(await (await releaseFetch(BASE, fx.dir, [])(`${BASE}manifest.json`)).text()) as Manifest;
    kept.set(`${BASE}r-older/paint-1.bin.gz`, new Response("old"));
    vi.stubGlobal("caches", { open: async () => ({
      match: async (u: string) => kept.get(u)?.clone(), put: async (u: string, r: Response) => { kept.set(u, r); },
      keys: async () => [...kept.keys()].map((u) => new Request(u)), delete: async (r: Request) => kept.delete(r.url) }) });
    try {
      await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: web, fetch: releaseFetch(BASE, fx.dir, []) });
      await vi.waitFor(() => expect([...kept.keys()]).toEqual([`${BASE}${m.files.paint!.url}`, `${BASE}kept-manifest.json`]));
    } finally { vi.unstubAllGlobals(); }
  });

  it("(T1980) no answer in time: the rules this browser kept open, with the day the server gave them; its late answer is handed on", async () => {
    const fx = fixtureRelease("plain"), log: string[] = [], net = releaseFetch(BASE, fx.dir, log), cache = await releaseCache();
    const kept: ReleasePlatform = { ...web, releaseCache: async () => cache };
    let answer: () => void = () => {};
    let how: "at once" | "held" | "refused" = "held";
    const f = (async (u: RequestInfo | URL, i?: RequestInit) => {
      if (String(u).endsWith("/manifest.json")) { if (how === "refused") return new Response("", { status: 500 }); if (how === "held") await new Promise<void>((ok) => { answer = ok; }); }
      return net(u, i);
    }) as typeof fetch;
    const boot = (o: object = {}) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: kept, fetch: f, keptAfterMs: 5, ...o });
    const waits = async (p: Promise<unknown>) => Promise.race([p.then(() => "open"), new Promise((ok) => { setTimeout(() => ok("waits"), 60); })]);
    // a first visit has nothing kept: it goes on waiting, and opens on the answer
    const first = boot();
    expect(await waits(first)).toBe("waits");
    const before = Date.now();
    answer();
    const one = await first;
    expect([one.kept, one.latest === one.manifest]).toEqual([null, true]);
    // the next visit opens what it kept, and asks for no file
    log.length = 0;
    const two = await boot();
    expect([two.manifest.data_release, two.latest, two.kept!.at >= before - 1000, log]).toEqual([one.manifest.data_release, null, true, []]);
    answer();
    expect((await two.kept!.fresh).data_release).toBe(one.manifest.data_release);
    // a start on a water's own page has rules on screen already: it waits
    expect(await waits(boot({ rulesOnPage: true }))).toBe("waits");
    // …and a water opened by a link that has none does not
    expect(await waits(boot({ paintFirst: false }))).toBe("open");
    // a release this page is too old for is not opened from what is kept, either
    await cache.put(`${BASE}kept-manifest.json`, new TextEncoder().encode(JSON.stringify({ at: 1, manifest: { ...one.manifest, minAppVersion: "9.0.0" } })));
    expect(await waits(boot({ appVersion: { version: "1.0.0", build: null, sha: null, date: null } }))).toBe("waits");
    await cache.put(`${BASE}kept-manifest.json`, new TextEncoder().encode(JSON.stringify({ at: 1, manifest: one.manifest })));
    // forgotten (its files are gone from the server): the next start waits
    await one.forgetKept!();
    expect(await waits(boot())).toBe("waits");
    await cache.put(`${BASE}kept-manifest.json`, new TextEncoder().encode(JSON.stringify({ at: 1, manifest: one.manifest })));
    // an answer that fails opens them at once, and is reported
    how = "refused";
    const said: string[] = [];
    setFailureSink((e) => { said.push(String((e as Error).message ?? e)); });
    const three = await boot({ keptAfterMs: 60_000 });
    await expect(three.kept!.fresh).rejects.toThrow("HTTP 500");
    setFailureSink(null);
    expect([three.kept!.at, said.length, said[0]!.includes("HTTP 500")]).toEqual([1, 1, true]);
  });

  it("(T1980) a newer release that was downloaded is the kept one: on a slow line the restart opens it, not the older one", async () => {
    const [a, b] = [fixtureRelease("plain"), fixtureRelease("plain")], cache = await releaseCache(), at = releaseFetch(BASE, a.dir, []);
    const older = JSON.parse(await (await at(`${BASE}manifest.json`)).text()) as Manifest;
    const move = <T extends { url: string }>(x: T): T => ({ ...x, url: `newer-${x.url}` });
    const newer = { ...older, data_release: "r-newer", files: Object.fromEntries(Object.entries(older.files).map(([k, v]) => [k, move(v!)])) } as Manifest;
    // (T2008) the newer one also has the file the map's colours wait for, which the older one never had
    const ages = ageClosedFixture().bin;
    ages.set(Buffer.from(newer.files.paint!.section_handles!, "hex"), 5);
    writeFileSync(join(b.dir, "age-closed.bin"), ages);
    (newer.files as Record<string, unknown>)["age-closed"] = { url: `newer-${b.dir.split("/").pop()}/age-closed.bin`, bytes: ages.length, gz: ages.length, sha256: await sha256Hex(ages), format: "age-closed/1", section_handles: newer.files.paint!.section_handles };
    let held = false, silent = false;
    const f = (async (u: RequestInfo | URL, i?: RequestInit) => {
      if (silent || (held && String(u).endsWith("/manifest.json"))) await new Promise(() => {});
      return releaseFetch(BASE, b.dir, [])(String(u).replace("newer-", ""), i);
    }) as typeof fetch;
    const boot = () => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: { ...web, releaseCache: async () => cache }, fetch: f, keptAfterMs: 5 });
    const one = await boot();
    held = true;
    const staged = await one.stage(newer);
    silent = true;   // nothing at all answers: everything the start needs was downloaded with the update
    const two = await boot();
    expect([staged.kind, two.manifest.data_release, two.kept !== null]).toEqual(["staged", "r-newer", true]);
    expect(ageClosedLabels((await two.loader.paint()).status, new Date(2026, 4, 10)).length).toBeGreaterThan(0);
  });

  it("(T1465) the web's boot is gated: a release asking for a newer app than this page is refused with the app-too-old words, and nothing is fetched past the manifest", async () => {
    const fx = fixtureRelease("plain"), log: string[] = [];
    const inner = releaseFetch(BASE, fx.dir, log);
    const asking = (need: string): typeof fetch => (async (u: RequestInfo | URL, i?: RequestInit) => {
      const r = await inner(u, i);
      if (!String(u).endsWith("manifest.json")) return r;
      const m = JSON.parse(await r.text()) as Manifest;
      return new Response(JSON.stringify({ ...m, minAppVersion: need }), { status: 200 });
    }) as typeof fetch;
    const o = { manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: web };
    const page = (version: string) => ({ version, build: null, sha: null, date: null });
    await expect(bootRelease({ ...o, fetch: asking("1.0.1"), appVersion: page("1.0.0") }))
      .rejects.toMatchObject({ message: UPDATE_WORDS.row.appTooOld, needsApp: "1.0.1" });
    expect(log).toEqual([`${BASE}manifest.json`]);
    // a release the page is new enough for, or equal to, opens; a malformed ask is refused (the page cannot check it)
    expect((await bootRelease({ ...o, fetch: asking("1.0.0"), appVersion: page("1.0.0") })).manifest.minAppVersion).toBe("1.0.0");
    await expect(bootRelease({ ...o, fetch: asking("soon"), appVersion: page("9.9.9") }))
      .rejects.toMatchObject({ message: UPDATE_WORDS.row.appTooOld });
  });

  it("(T1175) a phone's first start on a release asking for a newer app says which version it asks for", async () => {
    const fx = fixtureRelease("plain");
    const inner = releaseFetch(BASE, fx.dir, []);
    const asking = (async (u: RequestInfo | URL, i?: RequestInit) => {
      const r = await inner(u, i);
      if (!String(u).endsWith("manifest.json")) return r;
      return new Response(JSON.stringify({ ...JSON.parse(await r.text()) as Manifest, minAppVersion: "1.0.1" }), { status: 200 });
    }) as typeof fetch;
    const e = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(memFs()),
                                  fetch: asking, appVersion: { version: "1.0.0", build: null, sha: null, date: null } })
      .then(() => null, (x: unknown) => x);
    expect(e).toBeInstanceOf(AppTooOldError);
    expect(e).toMatchObject({ message: UPDATE_WORDS.row.appTooOld, needsApp: "1.0.1" });
  });

  it("(T256) a Regulations-first start (paintFirst false) draws before paint: the manifest alone; paint on the map's ask", async () => {
    const fx = fixtureRelease("plain"), log: string[] = [];
    const m = JSON.parse(await (await releaseFetch(BASE, fx.dir, [])(`${BASE}manifest.json`)).text()) as Manifest;
    const stages: string[] = [];
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", paintFirst: false,
                                  platform: web, fetch: releaseFetch(BASE, fx.dir, log), onStage: (s) => stages.push(s) });
    expect(stages).toEqual(["manifest"]);
    expect(log).toEqual([`${BASE}manifest.json`]);
    expect(b.paint).toBeNull();
    expect(b.loader.opened()).toEqual([]);
    // the map's status asks for it when shown (`releaseStatus` → `loader.paint()`)
    await b.loader.paint();
    expect(log).toEqual([`${BASE}manifest.json`, `${BASE}${m.files.paint!.url}`]);
  });

  it("(T304) a water page's region focuses the boot BEFORE the first read: the landing's core read is `core-2`, not the whole core", async () => {
    const fx = fixtureRelease("plain");
    // the fixture has no slices: `core-2` here is the whole core re-stamped as a slice (it covers every key it holds)
    const m0 = JSON.parse(readFileSync(join(fx.dir, "manifest.json"), "utf8")) as Manifest;
    const core = m0.files.core!, tmp = join(fx.root, "core-2.sqlite");
    writeFileSync(tmp, gunzipSync(readFileSync(join(fx.dir, "..", core.url))));
    const sq = new DatabaseSync(tmp);
    sq.exec("UPDATE meta SET v = 'core-slice/1' WHERE k = 'format'");
    sq.close();
    const raw = readFileSync(tmp), url = `${m0.data_release}/core-2.sqlite`;
    writeFileSync(join(fx.dir, "..", url), raw);
    const slice = { ...core, url, bytes: raw.length, sha256: sha256Hex(new Uint8Array(raw)), format: "core-slice/1",
                    slice_of: "core", region: "2" };
    const sliced = (log: string[]): typeof fetch => {
      const f = releaseFetch(BASE, fx.dir, log);
      return (async (u: RequestInfo | URL, i?: RequestInit) => {
        if (!String(u).endsWith("manifest.json")) return f(u, i);
        const m = JSON.parse(await (await f(u, i)).text()) as Manifest;
        m.files["core-2" as never] = slice as never;
        return new Response(JSON.stringify(m), { headers: { "content-type": "application/json" } });
      }) as typeof fetch;
    };
    const boot = async (focus: "2" | null) => {
      const names: string[] = [];
      const platform: ReleasePlatform = { ...web, releaseSource: (m, at) => {
        const s = releaseSource(m, at);
        return Object.assign(Object.create(s) as typeof s, { bytes: (n: never, o?: { ahead?: boolean }) => { names.push(n); return s.bytes(n, o); } });
      } };
      const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", paintFirst: false,
                                    ...(focus ? { focus } : {}), platform, fetch: sliced([]) });
      return { b, names };
    };
    const plain = await boot(null);
    const id = String((await (await plain.b.loader.db("core")).get("SELECT item_id FROM item ORDER BY ord LIMIT 1"))!.item_id);
    const READ = "SELECT ord FROM item WHERE item_id = ?";
    const whole = await plain.b.loader.routed("core").get(READ, id);
    expect(plain.names).toEqual(["core"]);   // MUTATION PIN: no focus → the whole core (what a landing read before T304)
    const landed = await boot("2");
    expect(landed.names).toEqual([]);        // focusing reads nothing
    expect(await landed.b.loader.routed("core").get(READ, id)).toEqual(whole);
    expect(landed.names).toEqual(["core-2"]);
  });

  it("a release that names its tiles and mask is drawn from them", async () => {
    const fx = fixtureRelease("plain");
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                  platform: web, fetch: releaseFetch(BASE, fx.dir, []) });
    const named = { ...b, manifest: { ...b.manifest, tiles: { ...b.manifest.tiles,
      current: { id: "v1", url: "tiles/v1/atlas-v1.pmtiles", bytes: 1, sha256: "x" },
      mask: { url: "tiles/v1/bc_outside.geojson", bytes: 1, sha256: "y" } } } };
    expect(releaseTiles(named, DEV_TILES)).toEqual({
      atlas: `${BASE}tiles/v1/atlas-v1.pmtiles`, basemap: DEV_TILES.basemap, outside: `${BASE}tiles/v1/bc_outside.geojson`,
      assets: DEV_TILES.assets, keys: null });
    // the map assets (glyphs + sprites) from the release url on the web
    const assets = { ...named, manifest: { ...named.manifest, tiles: { ...named.manifest.tiles,
      assets: { id: "map-assets-1", url: "tiles/v1/map-assets-1/", files_sha256: "z" } } } };
    expect(releaseTiles(assets, DEV_TILES)).toEqual({
      atlas: `${BASE}tiles/v1/atlas-v1.pmtiles`, basemap: DEV_TILES.basemap, outside: `${BASE}tiles/v1/bc_outside.geojson`,
      assets: `${BASE}tiles/v1/map-assets-1/`, keys: null });
  });

  it("N2: a release that names its map assets gives the map their folder (glyphs + sprites, no CDN)", async () => {
    const fx = fixtureRelease("plain");
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                  platform: web, fetch: releaseFetch(BASE, fx.dir, []) });
    const named = { ...b, manifest: { ...b.manifest, tiles: { ...b.manifest.tiles,
      current: { id: "v1", url: "tiles/v1/atlas-v1.pmtiles", bytes: 1, sha256: "x" },
      assets: { id: "map-assets-1", url: "tiles/v1/map-assets-1/", files_sha256: "z", pin: "p" } } } };
    expect(releaseTiles(named as never, DEV_TILES)).toEqual({
      atlas: `${BASE}tiles/v1/atlas-v1.pmtiles`, basemap: DEV_TILES.basemap, outside: DEV_TILES.outside,
      assets: `${BASE}tiles/v1/map-assets-1/`, keys: null });
  });
});

function memFs(): ReleaseFs & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    exists: async (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(p + "/")),
    read: async (p) => { const b = files.get(p); if (!b) throw new Error(`no ${p}`); return b; },
    write: async (p, b) => { files.set(p, b); },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
    remove: async (p) => { for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k); },
  };
}

/** A tile version in the fixture release's own sid space ("<handles16>.<tilebuild12>"). */
function tileVersion(fx: FixtureRelease, build: string): string {
  const m = JSON.parse(readFileSync(join(fx.dir, "manifest.json"), "utf8")) as Manifest;
  return `${m.tiles.compatible[0]!.slice(0, -1)}${build}`;
}

/**
 * The fixture release with a tile version folder (`release/tiles/<v>/`: atlas + mask, as `to_release` writes it), served
 * by a manifest that names it. Returns the folder `releaseFetch` serves that manifest from (its data urls are the
 * release's own).
 */
function withTiles(fx: FixtureRelease, v: string,
                   assets?: { id: string; body: Record<string, string>; pack?: Uint8Array }): string {
  const folder = join(fx.root, "tiles", v);
  mkdirSync(folder, { recursive: true });
  const ref = (name: string, body: string | Uint8Array) => {
    const b = typeof body === "string" ? new TextEncoder().encode(body) : body;
    writeFileSync(join(folder, name), b);
    return { url: `tiles/${v}/${name}`, bytes: b.length, sha256: sha256Hex(b) };
  };
  const m = JSON.parse(readFileSync(join(fx.dir, "manifest.json"), "utf8")) as Manifest;
  m.tiles.current = { id: v, ...ref(`atlas-${v}.pmtiles`, `atlas ${v}`) };
  m.tiles.mask = ref("bc_outside.geojson", `mask ${v}`);
  if (assets) {
    // the map assets folder as assets.py writes it: the files, and assets.json listing their sha256
    const files: Record<string, string> = {};
    for (const [rel, body] of Object.entries(assets.body)) {
      const b = new TextEncoder().encode(body);
      mkdirSync(join(folder, assets.id, rel, ".."), { recursive: true });
      writeFileSync(join(folder, assets.id, rel), b);
      files[rel] = sha256Hex(b);
    }
    writeFileSync(join(folder, assets.id, "assets.json"), JSON.stringify({ id: assets.id, pin: "p", files }));
    m.tiles.assets = { id: assets.id, url: `tiles/${v}/${assets.id}/`, files_sha256: assetsDigest(files), pin: "p",
                       // (T919 c) the folder as one file beside it, as assets.py write_pack writes it
                       ...(assets.pack ? { pack: ref(`${assets.id}.tar.zlib`, assets.pack) } : {}) };
  }
  const at = join(fx.root, `manifest-${v}-${assets?.id ?? "none"}`);
  mkdirSync(at, { recursive: true });
  writeFileSync(join(at, "manifest.json"), JSON.stringify(m));
  return at;
}

/** (T912) A data file's url in a manifest folder (`withTiles`'s), without its release id: `core-<sha12>.sqlite.gz`. */
const r2Url = (at: string, name: string): string =>
  (JSON.parse(readFileSync(join(at, "manifest.json"), "utf8")) as Manifest).files[name]!.url.split("/").pop()!;

const tileFiles = (fs: ReturnType<typeof memFs>, v: string) =>
  [...fs.files.keys()].filter((k) => k.startsWith(`release/tiles/${v}/`)).sort();

/**
 * The phone, over an in-memory disk: files are read from the held set, as source.native.ts does. `failOpen`: the next
 * that many SQLite opens throw it (a transient failure: the opener, not the bytes).
 */
function phone(fs: ReturnType<typeof memFs>, disk: ReleaseFs = fs,
               failOpen: { error: Error; times: number } | null = null): ReleasePlatform {
  return {
    releaseOpener: () => {
      const open = nodeOpener();
      return async (name, bytes) => {
        if (failOpen && failOpen.times > 0) { failOpen.times--; throw failOpen.error; }
        return open(name, bytes);
      };
    },
    releaseCache: async () => ({ kind: "none", get: async () => null, put: async () => {} }),
    releaseSource: (m, at) => ({
      bytes: async (name) => fs.read(heldPath(at.held!, m.files[name]!)),
    }),
    device: (f) => ({
      fs: disk, download: (url, e) => fetchVerified(url, e, undefined, f),
      // the tiles stream to disk on a phone; here they are small, so a verified download written in one piece
      toDisk: async (url, path, e, onBytes) => {
        const b = await fetchVerified(url, e, undefined, f);
        await disk.write(path, b);
        onBytes?.(b.length);
      },
      dirUri: (p) => `file:///doc/${p}`, fileUri: (p) => `file:///doc/${p}`,
    }),
  };
}
const offline = (async () => { throw new TypeError("Network request failed"); }) as unknown as typeof fetch;

/**
 * (T912) THE SYSTEM'S DOWNLOADER, faked: a job waits until `run()` (the system downloading it, the app open or not), which
 * fetches it from `serve` as the downloader asks for it (the bytes as stored: a `.gz` stays gzip, the rest unencoded).
 * `st.closed`: the app's process is gone — every call from it throws, so a stage it had under way ends there.
 */
function systemDm(fs: ReturnType<typeof memFs>, serve: typeof fetch) {
  const jobs = new Map<number, BgJob & { body?: Uint8Array }>();
  const log: string[] = [], st = { closed: false };
  let next = 1;
  const alive = () => { if (st.closed) throw new Error("the app was closed"); };
  const path = (uri: string) => uri.replace("file:///doc/", "");
  const native: BackgroundNative = {
    jobs: async () => { alive(); return [...jobs.values()].map(({ body: _b, ...j }) => ({ ...j })); },
    enqueue: async (url, _name, _title, text, metered) => {
      alive();
      log.push(`enqueue ${url.slice(BASE.length)} ${metered ? "metered" : "wifi"} ${text.split(" · ")[0]}`);
      jobs.set(next, { id: next, url, status: "pending", reason: 0, bytes: 0, total: -1, metered });
      return next++;
    },
    remove: async (id) => { alive(); log.push(`remove ${id}`); jobs.delete(id); },
    claim: async (id, to) => {
      alive();
      const j = jobs.get(id)!;
      await fs.write(path(to), j.body!);
      jobs.delete(id);
      log.push(`claim ${j.url.slice(BASE.length)}`);
    },
    sha256: async (uri) => sha256Hex(await fs.read(path(uri))),
  };
  const run = async () => {
    for (const j of jobs.values()) {
      const got = new Uint8Array(await (await serve(j.url)).arrayBuffer());
      j.body = j.url.endsWith(".gz") ? got : new Uint8Array(gunzipSync(got));
      j.status = "done"; j.bytes = j.total = j.body.length;
    }
  };
  return { native, jobs, log, st, run };
}

/** Let the event loop run until `ok()` (at most 500 turns). */
const settle = async (ok: () => boolean) => { for (let i = 0; i < 500 && !ok(); i++) await new Promise((r) => setTimeout(r, 0)); };

/** (T912) The phone with its system downloader: install.native.ts's wiring (`background`) over the in-memory disk. */
function phoneBg(fs: ReturnType<typeof memFs>, bg: BackgroundNative): ReleasePlatform {
  const part: PartFs = {
    size: async (p) => fs.files.get(p)?.length ?? 0,
    append: async (p, b) => { const a = fs.files.get(p) ?? new Uint8Array(0); const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); fs.files.set(p, c); },
    chunks: async (p, each) => { each(fs.files.get(p)!); },
    rename: fs.rename, remove: fs.remove,
  };
  return {
    ...phone(fs),
    // (T1310) one path: the system's downloader only, no in-app download beside it (install.native.ts)
    device: () => {
      const sys = background(bg, { ...part, uri: (p) => `file:///doc/${p}`, read: fs.read }, { pollMs: 0 });
      return {
        fs, download: (url, e) => sys.fetch(url, e),
        toDisk: partDownload({ ...part, hash: async (p) => sha256Hex(await fs.read(p)) }, sys.fill),
        background: { queue: sys.queue, forget: sys.forget, state: sys.state, tryNow: sys.tryNow },
        finished: { download: (url, e) => sys.finished.fetch(url, e),
                    toDisk: partDownload({ ...part, hash: async (p) => sha256Hex(await fs.read(p)) }, (...a) => sys.finished.fill(...a)) },
        look: async (files) => { const jobs = await bg.jobs(); return Promise.all(files.map(async (f) => ({
          file: await part.size(f.path), part: await part.size(`${f.path}.part`), job: jobs.find((j) => j.url === f.url) ?? null }))); },
        dirUri: (p) => `file:///doc/${p}`, fileUri: (p) => `file:///doc/${p}`,
      };
    },
  };
}

describe("native: always offline, updated by diff, swapped at the next launch", () => {
  /** A fixture release's data_release id, as its manifest states it. */
  const idOf = async (r: FixtureRelease): Promise<string> =>
    (JSON.parse(await (await releaseFetch(BASE, r.dir, [])(`${BASE}manifest.json`)).text()) as Manifest).data_release;

  it("installs on first run, opens offline, downloads only what changed, and prunes the old set after", async () => {
    const r1 = fixtureRelease("plain");
    // a second release: one lake station more, which changes core (item.gauged) and conditions, not paint
    const r2 = fixtureRelease("lakeGauged");
    const fs = memFs(), log: string[] = [], stages: string[] = [], progress: string[] = [];
    const boot = (f: typeof fetch) => bootRelease({
      manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs), fetch: f,
      onStage: (s) => stages.push(s), onProgress: (p) => progress.push(p.setup ? `setup ${p.setup.step} ${p.setup.done}/${p.setup.of}` : `${p.file} ${p.done}/${p.total}`),
      manifestTimeoutMs: 1000 });

    const first = await boot(releaseFetch(BASE, r1.dir, log));
    expect(stages).toEqual(["manifest", "install", "paint"]);
    // (T272) then the second stage: the set opened in steps (manifest, paint, core)
    expect(progress).toEqual(["access 1/6", "conditions 2/6", "core 3/6", "flow-area 4/6", "near 5/6", "paint 6/6",
                              "setup open 0/3", "setup open 1/3", "setup open 2/3", "setup open 3/3"]);
    expect(log.length).toBe(7);                                       // the manifest + every file, once
    expect(first.held.release).toBe(first.manifest.data_release);
    expect(await first.update).toBeNull();

    // an offline launch: the held set, no network
    stages.length = 0;
    const again = await boot(offline);
    expect(stages).toEqual(["manifest", "paint"]);
    expect(again.held).toEqual(first.held);
    expect(await again.source.water("gnis:8634" as ItemId)).not.toBeNull();

    // a newer release: this launch stays on the held set; the update fetches only the changed files
    log.length = 0;
    const m2 = JSON.parse(await (await releaseFetch(BASE, r2.dir, [])(`${BASE}manifest.json`)).text()) as Manifest;
    const changed = Object.keys(m2.files).filter((k) => m2.files[k]!.sha256 !== first.manifest.files[k]!.sha256).sort();
    expect(changed).toEqual(["conditions", "core"]);
    const third = await boot(releaseFetch(BASE, r2.dir, log));
    expect(third.held.release).toBe(first.held.release);
    const next = await third.update;
    expect(next!.release).toBe(m2.data_release);
    expect(log).toEqual([`${BASE}manifest.json`, ...changed.map((k) => `${BASE}${m2.files[k]!.url}`)]);

    // the next launch uses the new set, and only then is the old one deleted
    expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(true);
    const fourth = await boot(offline);
    expect(fourth.held.release).toBe(m2.data_release);
    expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(false);
    expect(fourth.locate("tiles/x/atlas-x.pmtiles")).toBe("file:///doc/release/tiles/x/atlas-x.pmtiles");
  });

  it("(T912) the FIRST INSTALL takes the same path as an update: its data files are queued with the system's downloader too, and claimed from it (none fetched in the app)",
    async () => {
      const r1 = fixtureRelease("plain"), id1 = await idOf(r1);
      const m = JSON.parse(readFileSync(join(r1.dir, "manifest.json"), "utf8")) as Manifest;
      const names = Object.keys(m.files).sort();
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, r1.dir, []));
      const app: string[] = [];
      const booting = bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", manifestTimeoutMs: 1000,
                                    platform: phoneBg(fs, dm.native), fetch: releaseFetch(BASE, r1.dir, app), background: dm.native });
      await settle(() => dm.jobs.size === names.length);
      // MUTATION PIN: T298's first install queued its big files only (`bigFiles(latest, null)`): this fixture has none,
      // so nothing was queued and every data file was fetched in the app
      expect(dm.log).toEqual(names.map((n) => `enqueue ${m.files[n]!.url} metered Regulations data`));
      await dm.run();                                                 // the system downloads them (the app open or not)
      const b = await booting;
      expect(b.held.release).toBe(id1);
      expect(app).toEqual([`${BASE}manifest.json`]);
      expect(dm.log.slice(names.length).sort()).toEqual(names.map((n) => `claim ${m.files[n]!.url}`).sort());
      expect(dm.jobs.size).toBe(0);
      expect(await b.source.water("gnis:8634" as ItemId)).not.toBeNull();
    });

  it("(T1109) the first download's buttons: a stopped file is queued again, a Wi-Fi-only one to use mobile data; the parts say why; the buttons go when it ends",
    async () => {
      vi.spyOn(console, "info").mockImplementation(() => {});
      const r1 = fixtureRelease("plain"), at1 = withTiles(r1, tileVersion(r1, "aaaaaaaaaaaa"));
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, at1, []));
      const said: (DownloadControls | null)[] = [], waits: (string | null)[] = [];
      const booting = bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", manifestTimeoutMs: 1000,
        platform: phoneBg(fs, dm.native), fetch: releaseFetch(BASE, at1, []), background: dm.native,
        onControls: (c) => said.push(c), onProgress: (p) => { for (const x of p.parts ?? []) if (x.kind === "data") waits.push(x.wait); } });
      try {
        await settle(() => said.length === 1 && dm.jobs.size > 1);
        const n = dm.jobs.size, stop = (o: Partial<BgJob>) => { for (const j of dm.jobs.values()) Object.assign(j, { status: "paused", bytes: 0, ...o }); };
        const again = () => dm.log.slice(n).filter((l) => l.startsWith("enqueue")).map((l) => l.split(" ")[2]);
        stop({ reason: 1 });
        await vi.waitFor(() => expect(waits.at(-1)).toBe("stopped"), 3000);   // the data's own part, as its job stands (`state`)
        await said[0]!.tryNow(true);
        await settle(() => again().length === 1);
        expect(again()).toEqual(["metered"]);                          // the file whose turn it is; the rest in their turn
        stop({ reason: 3, metered: false });
        await vi.waitFor(() => expect(waits.at(-1)).toBe("wifi"), 3000);
        await said[0]!.useMobileData();
        await settle(() => dm.jobs.size === n && [...dm.jobs.values()].every((j) => j.metered));
        expect(again()).toEqual(Array<string>(n + 1).fill("metered"));  // each once, and none left waiting for Wi-Fi
      } finally {                                                      // also when a line above fails: never an install left waiting
        await dm.run();
        await booting;
      }
      expect([said.length, said[1], dm.jobs.size]).toEqual([2, null, 0]);
    });

  it("(T1109) the app's storage cleared during the first download: the next start queues every leftover again; closed and opened as usual, it keeps them all",
    async () => {
      vi.spyOn(console, "info").mockImplementation(() => {});
      const r1 = fixtureRelease("plain"), disk = memFs(), dm = systemDm(disk, releaseFetch(BASE, r1.dir, []));
      const start = () => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", manifestTimeoutMs: 1000,
        platform: phoneBg(disk, dm.native), fetch: releaseFetch(BASE, r1.dir, []), background: dm.native });
      const close = async (was: Promise<unknown>) => { dm.st.closed = true; await expect(was).rejects.toThrow("the app was closed"); dm.st.closed = false; };
      const first = start();
      await settle(() => dm.jobs.size > 1 && dm.log.length === dm.jobs.size);
      const n = dm.jobs.size, half = () => { let i = 0; for (const j of dm.jobs.values()) Object.assign(j, i++ ? { bytes: 0, present: false } : { status: "running", bytes: 1, present: false }); };
      await settle(() => disk.files.has("release/coming"));
      await close(first);
      half();
      const second = start();                                          // opened as usual: whatever the phone says of the files
      await settle(() => false);
      expect(dm.log.length).toBe(n);
      await close(second);
      disk.files.clear();                                              // Android's "Clear storage"
      const third = start();
      await settle(() => dm.log.length === 3 * n);
      expect([dm.log.slice(n).filter((l) => l.startsWith("remove")).length, dm.log.slice(n).filter((l) => l.startsWith("enqueue")).length, dm.jobs.size]).toEqual([n, n, n]);
      await dm.run();
      await third;
    });

  it("(T912) an update hands EVERY file it downloads to the system's downloader before the app fetches any: closed mid-update, they go on downloading, and the next open claims them (none fetched in the app) and applies the set",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa"), v2 = tileVersion(r2, "bbbbbbbbbbbb");
      const at1 = withTiles(r1, v1), at2 = withTiles(r2, v2), id2 = await idOf(r2);
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, at2, []));
      const app: string[] = [];                                       // what the APP fetched itself
      const boot = (f: typeof fetch, platform: ReleasePlatform) => bootRelease({ manifestUrl: `${BASE}manifest.json`,
        releaseBase: BASE, wasmBase: "", platform, fetch: f, manifestTimeoutMs: 1000, deferUpdate: true, background: dm.native });
      await boot(releaseFetch(BASE, at1, []), phone(fs));               // installed (r1, tiles v1)

      // the service stages r2 (data files and tiles changed) on Wi-Fi, a big update without "Always": Wi-Fi only
      const session = await boot(releaseFetch(BASE, at2, app), phoneBg(fs, dm.native));
      const staging = session.stage(session.latest!, undefined, { metered: false });
      await settle(() => dm.jobs.size === 4);
      // MUTATION PIN: before T912 the app fetched conditions and core itself first, and queued each big file only when
      // the install reached it — a reader who closed the app here stopped the whole update
      expect(dm.log).toEqual([`enqueue ${id2}/${r2Url(at2, "conditions")} wifi Regulations data`,
                              `enqueue ${id2}/${r2Url(at2, "core")} wifi Regulations data`,
                              `enqueue tiles/${v2}/atlas-${v2}.pmtiles wifi Map of the waters`,
                              `enqueue tiles/${v2}/bc_outside.geojson wifi Map outline`]);
      expect(app).toEqual([`${BASE}manifest.json`]);

      // the app is CLOSED (its process gone, the stage with it); the system downloads every file meanwhile
      dm.st.closed = true;
      await expect(staging).rejects.toThrow("the app was closed");
      await dm.run();

      // the next open: the service stages r2 again; every file is claimed from its finished job, none fetched in the app
      dm.st.closed = false; app.length = 0;
      const reopened = await boot(releaseFetch(BASE, at2, app), phoneBg(fs, dm.native));
      expect(await reopened.stage(reopened.latest!, undefined, { metered: false }))
        .toMatchObject({ kind: "staged", held: { release: id2, tiles: v2 } });
      expect(app).toEqual([`${BASE}manifest.json`]);
      expect(dm.log.slice(4).sort()).toEqual([`claim ${id2}/${r2Url(at2, "conditions")}`, `claim ${id2}/${r2Url(at2, "core")}`,
                                              `claim tiles/${v2}/atlas-${v2}.pmtiles`, `claim tiles/${v2}/bc_outside.geojson`]);
      expect(dm.jobs.size).toBe(0);
      expect([...fs.files.keys()].filter((k) => k.endsWith(".dl") || k.endsWith(".part"))).toEqual([]);
      // and the launch after applies it
      const cold = await boot(offline, phone(fs));
      expect([cold.manifest.data_release, cold.held.tiles, cold.applied?.from]).toEqual([id2, v2, await idOf(r1)]);
      expect(await cold.source.water("gnis:8634" as ItemId)).not.toBeNull();
    });

  describe("(T2091) a download that finished with the app closed, opened with no signal", () => {
    const COMING = "release/coming", body = { "fonts/a/0-255.pbf": "glyphs" };
    /** r1 installed, r2 (new data, new tiles, the same map assets) handed to the system, the app closed. */
    const closedUpdate = async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged"), v2 = tileVersion(r2, "bbbbbbbbbbbb");
      const assets = { id: "map-assets-1", body };
      const at1 = withTiles(r1, tileVersion(r1, "aaaaaaaaaaaa"), assets), at2 = withTiles(r2, v2, assets);
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, at2, []));
      const boot = (f: typeof fetch, platform: ReleasePlatform = phoneBg(fs, dm.native), more: Partial<Parameters<typeof bootRelease>[0]> = {}) =>
        bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform, fetch: f, manifestTimeoutMs: 1000,
                      deferUpdate: true, background: dm.native, ...more });
      await boot(releaseFetch(BASE, at1, []), phone(fs));
      const session = await boot(releaseFetch(BASE, at2, []));
      const staging = session.stage(session.latest!, undefined, { metered: false });
      await settle(() => dm.jobs.size === 4);
      dm.st.closed = true;
      await expect(staging).rejects.toThrow("the app was closed");
      const reopen = () => { dm.st.closed = false; dm.log.length = 0; };
      return { fs, dm, boot, reopen, at1, id1: await idOf(r1), id2: await idOf(r2), v2 };
    };

    it("an update is put in use, said once, and the old set goes", async () => {
      const u = await closedUpdate(), stages: unknown[] = [];
      await u.dm.run();
      u.reopen();
      const river = await u.boot(offline, undefined, { onStage: (...s) => stages.push(s) });
      expect([river.manifest.data_release, river.held.tiles, river.applied]).toEqual([u.id2, u.v2, { from: u.id1 }]);
      expect(stages.slice(0, 2)).toEqual([["manifest"], ["apply", u.id2]]);
      expect(u.dm.log.every((l) => l.startsWith("claim "))).toBe(true);     // nothing asked of the network
      expect([u.dm.jobs.size, u.fs.files.has(COMING), u.fs.files.has("release/previous")]).toEqual([0, false, false]);
      expect(await river.source.water("gnis:8634" as ItemId)).not.toBeNull();
      const again = await u.boot(offline);
      expect([again.manifest.data_release, again.applied]).toEqual([u.id2, null]);
    });

    it("with one file still missing the old set opens, nothing is claimed or queued, and the finished files are kept", async () => {
      const u = await closedUpdate();
      await u.dm.run();
      const late = [...u.dm.jobs.values()].at(-1)!;
      late.status = "paused"; late.reason = 2;
      u.reopen();
      const river = await u.boot(offline);
      expect([river.manifest.data_release, river.applied, u.dm.log, u.dm.jobs.size, u.fs.files.has(COMING)]).toEqual([u.id1, null, [], 4, true]);
      // the last file comes down: the next start with no signal uses them
      late.status = "done";
      expect((await u.boot(offline)).manifest.data_release).toBe(u.id2);
    });

    it.each(["core", "atlas"])("a finished %s that is not the manifest's bytes is reported; the old set stays in use and nothing is queued", async (name) => {
      const u = await closedUpdate(), said: string[] = [];
      await u.dm.run();
      const bad = [...u.dm.jobs.values()].find((j) => j.url.includes(name))!;
      bad.body = bad.body!.map((b) => b ^ 1);
      u.reopen();
      setFailureSink((e) => { said.push(e.message); });
      try {
        const river = await u.boot(offline);
        expect([river.manifest.data_release, river.applied]).toEqual([u.id1, null]);
        expect(await river.source.water("gnis:8634" as ItemId)).not.toBeNull();
      } finally { setFailureSink(null); }
      expect(said).toHaveLength(1);
      expect(u.dm.log.filter((l) => l.startsWith("enqueue"))).toEqual([]);
    });

    it("a release the server took back meanwhile is forgotten, and never put in use by a later start with no signal", async () => {
      const u = await closedUpdate();
      await u.dm.run();
      u.reopen();
      await u.boot(releaseFetch(BASE, u.at1, []));
      expect(u.fs.files.has(COMING)).toBe(false);
      expect((await u.boot(offline)).manifest.data_release).toBe(u.id1);
    });

    // MUTATION: `takenBack` not asked -> the withdrawn release opens in the last line
    it("(T2119) taken back and learned only after the start: its manifest and downloads go, and no later start uses it", async () => {
      const u = await closedUpdate();
      u.reopen();                                                    // files still coming; the start gets no answer in time
      const b = await u.boot(offline);
      const s = createUpdateService({ feeds: [], fetch: releaseFetch(BASE, u.at1, []), store: { read: () => null, write: () => {} },
        release: { manifestUrl: `${BASE}manifest.json`, held: () => b.held, stage: async () => { throw new Error("nothing to stage"); }, takenBack: b.takenBack! } });
      await s.check({ manual: true });
      expect([s.snapshot().release!.newest, s.snapshot().release!.error, u.fs.files.has(COMING), u.dm.jobs.size]).toEqual([true, null, false, 0]);
      await u.dm.run();
      expect((await u.boot(offline)).manifest.data_release).toBe(u.id1);
      await b.takenBack!();                                          // nothing on its way: nothing is touched
    });

    // MUTATION: `forget` only where a manifest was kept -> the boot dropped it, and 4 downloads go on for nobody
    it("(T2119) taken back and learned by the start itself: its downloads go with the first check", async () => {
      const u = await closedUpdate();
      u.reopen();
      const at1 = releaseFetch(BASE, u.at1, []);
      const b = await u.boot(at1);
      expect([u.fs.files.has(COMING), u.dm.jobs.size > 0]).toEqual([false, true]);
      await b.takenBack!();
      expect(u.dm.jobs.size).toBe(0);
    });

    // the Mac saw it once: Android ended the app while it put new rules in place, and one small file was gone
    it("(T2119) the app ended between a file's claim and its place: the next start with no signal still puts the new rules in use", async () => {
      const u = await closedUpdate();
      await u.dm.run();
      u.reopen();
      const write = u.fs.write.bind(u.fs);
      u.fs.write = async (p, bytes) => { if (/^release\/data\/[0-9a-f]{64}\.part$/.test(p)) throw new Error("the app was ended"); await write(p, bytes); };
      setFailureSink(() => {});
      try { expect((await u.boot(offline)).manifest.data_release).toBe(u.id1); } finally { setFailureSink(null); }
      expect([...u.fs.files.keys()].filter((p) => p.endsWith(".dl"))).toHaveLength(1);
      u.fs.write = write;
      expect((await u.boot(offline)).manifest.data_release).toBe(u.id2);
      expect([...u.fs.files.keys()].filter((p) => p.endsWith(".dl"))).toEqual([]);
    });

    it("a FIRST INSTALL is set up and opens; with a file missing it still says it needs a connection", async () => {
      const r1 = fixtureRelease("plain"), fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, r1.dir, []));
      const m = JSON.parse(readFileSync(join(r1.dir, "manifest.json"), "utf8")) as Manifest;
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
        platform: phoneBg(fs, dm.native), fetch: f, manifestTimeoutMs: 1000, deferUpdate: true, background: dm.native });
      const first = boot(releaseFetch(BASE, r1.dir, [])).catch((e: Error) => e.message);
      await settle(() => dm.jobs.size === Object.keys(m.files).length);
      dm.st.closed = true;
      expect(await first).toContain("the app was closed");
      dm.st.closed = false;
      await expect(boot(offline)).rejects.toMatchObject({ firstRunOffline: true });
      await dm.run();
      const river = await boot(offline);
      expect([river.manifest.data_release, river.applied]).toEqual([await idOf(r1), null]);
      expect(await river.source.water("gnis:8634" as ItemId)).not.toBeNull();
    });
  });

  it("(T1310) the reader opts in to mobile data while an update waits on Wi-Fi-only jobs: remeter hands them to the system again, followed, never queued twice",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa"), v2 = tileVersion(r2, "bbbbbbbbbbbb");
      const at1 = withTiles(r1, v1), at2 = withTiles(r2, v2), id2 = await idOf(r2);
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, at2, []));
      const app: string[] = [];
      const boot = (f: typeof fetch, platform: ReleasePlatform) => bootRelease({ manifestUrl: `${BASE}manifest.json`,
        releaseBase: BASE, wasmBase: "", platform, fetch: f, manifestTimeoutMs: 1000, deferUpdate: true, background: dm.native });
      await boot(releaseFetch(BASE, at1, []), phone(fs));
      const session = await boot(releaseFetch(BASE, at2, app), phoneBg(fs, dm.native));
      const staging = session.stage(session.latest!, undefined, { metered: false });
      await settle(() => dm.jobs.size === 4);
      expect(dm.log.every((l) => l.includes(" wifi "))).toBe(true);
      await session.remeter!(true);
      // nothing was down: each Wi-Fi-only job removed and queued again for mobile data (the system cannot change a job's network)
      expect(dm.log.slice(4).filter((l) => l.startsWith("enqueue")).map((l) => l.split(" ")[2])).toEqual(["metered", "metered", "metered", "metered"]);
      expect(dm.log.slice(4).filter((l) => l.startsWith("remove")).length).toBe(4);
      await dm.run();
      expect(await staging).toMatchObject({ kind: "staged", held: { release: id2, tiles: v2 } });
      expect(dm.log.filter((l) => l.startsWith("enqueue")).length).toBe(8);   // never a third job for a file
      expect(app).toEqual([`${BASE}manifest.json`]);
      await session.remeter!(true);                                          // nothing in flight: nothing queued
      expect(dm.log.filter((l) => l.startsWith("enqueue")).length).toBe(8);

      // an opt-in BEFORE the stage's own hand-over (it prunes and checks room first) is the rule that hand-over uses: the
      // jobs are queued once, for mobile data, never Wi-Fi only after the reader said Download now
      const fs2 = memFs(), dm2 = systemDm(fs2, releaseFetch(BASE, at2, []));
      await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs2),
                          fetch: releaseFetch(BASE, at1, []), manifestTimeoutMs: 1000, deferUpdate: true, background: dm2.native });
      const early = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phoneBg(fs2, dm2.native),
                                        fetch: releaseFetch(BASE, at2, []), manifestTimeoutMs: 1000, deferUpdate: true, background: dm2.native });
      const staging2 = early.stage(early.latest!, undefined, { metered: false });
      await early.remeter!(true);
      await settle(() => dm2.jobs.size === 4);
      expect(dm2.log.map((l) => l.split(" ")[2])).toEqual(["metered", "metered", "metered", "metered"]);
      await dm2.run();
      expect(await staging2).toMatchObject({ kind: "staged", held: { release: id2 } });

      // (T1310 review) an opt-in DURING the stage's own hand-over (its first file queued, the rest not yet): handed over
      // again once that hand-over ends; every file ends on a job that may use mobile data
      const fs3 = memFs(), dm3 = systemDm(fs3, releaseFetch(BASE, at2, []));
      await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs3),
                          fetch: releaseFetch(BASE, at1, []), manifestTimeoutMs: 1000, deferUpdate: true, background: dm3.native });
      const mid = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phoneBg(fs3, dm3.native),
                                      fetch: releaseFetch(BASE, at2, []), manifestTimeoutMs: 1000, deferUpdate: true, background: dm3.native });
      const enqueue3 = dm3.native.enqueue;
      let optIn: Promise<void> | null = null;
      dm3.native.enqueue = async (...a) => { const id = await enqueue3(...a); optIn ??= mid.remeter!(true); return id; };
      const staging3 = mid.stage(mid.latest!, undefined, { metered: false });
      await settle(() => optIn !== null);
      await optIn;
      await settle(() => [...dm3.jobs.values()].length === 4 && [...dm3.jobs.values()].every((j) => j.metered));
      // MUTATION PIN: the opt-in was noted and never read: four Wi-Fi-only jobs while the app said "Downloading"
      expect([...dm3.jobs.values()].map((j) => j.metered)).toEqual([true, true, true, true]);
      await dm3.run();
      expect(await staging3).toMatchObject({ kind: "staged", held: { release: id2 } });
      expect(dm3.jobs.size).toBe(0);
    });

  it("(T1310) a queue the system's downloader refuses fails the update with words; the app downloads nothing itself",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, r2.dir, []));
      const refusing: BackgroundNative = { ...dm.native, enqueue: async () => { throw new Error("the downloader is disabled"); } };
      const app: string[] = [];
      const boot = (f: typeof fetch, platform: ReleasePlatform) => bootRelease({ manifestUrl: `${BASE}manifest.json`,
        releaseBase: BASE, wasmBase: "", platform, fetch: f, manifestTimeoutMs: 1000, deferUpdate: true, background: refusing });
      await boot(releaseFetch(BASE, r1.dir, []), phone(fs));
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const session = await boot(releaseFetch(BASE, r2.dir, app), phoneBg(fs, refusing));
      // MUTATION PIN: before T1310 the failed queue was logged and the install went on in the app (every file fetched there)
      await expect(session.stage(session.latest!, undefined, { metered: true }))
        .rejects.toThrow("the system's downloader would not take the download: the downloader is disabled");
      expect(app).toEqual([`${BASE}manifest.json`]);
      vi.restoreAllMocks();
    });

  it("(T1310) an update whose map assets did not change keeps the folder the phone holds: staged on the system's downloader, nothing fetched in the app",
    async () => {
      // the 2026-11-30 emulator run: refusing the assets step on a phone failed EVERY such update ("no way to fetch them"):
      // it runs on every install, keeping or copying the folder, and fetches only files missing from it
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const body = { "fonts/a/0-255.pbf": "glyphs" };
      const at1 = withTiles(r1, v1, { id: "map-assets-1", body }), at2 = withTiles(r2, v1, { id: "map-assets-1", body });
      const fs = memFs(), dm = systemDm(fs, releaseFetch(BASE, at2, []));
      const app: string[] = [];
      const boot = (f: typeof fetch, platform: ReleasePlatform) => bootRelease({ manifestUrl: `${BASE}manifest.json`,
        releaseBase: BASE, wasmBase: "", platform, fetch: f, manifestTimeoutMs: 1000, deferUpdate: true, background: dm.native });
      await boot(releaseFetch(BASE, at1, []), phone(fs));               // installed, its map assets with it
      const session = await boot(releaseFetch(BASE, at2, app), phoneBg(fs, dm.native));
      const staging = session.stage(session.latest!, undefined, { metered: true });
      await settle(() => dm.jobs.size > 0);
      await dm.run();
      expect(await staging).toMatchObject({ kind: "staged", held: { assets: "map-assets-1" } });
      expect(app).toEqual([`${BASE}manifest.json`]);
    });

  it("(T585 F12) a set staged earlier is APPLIED by the cold start that opens it — said once — and web and phone end on one data_release",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const id1 = await idOf(r1), id2 = await idOf(r2);
      expect(id2).not.toBe(id1);
      const fs = memFs();
      // as the app boots: the update is the update service's (`deferUpdate`), staged through `Booted.stage`
      // (T746) the stages each boot named: a boot that opens a set for the first time says "apply" while it opens it
      let stages: string[] = [];
      const boot = (f: typeof fetch) => { stages = []; return bootRelease({
        manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs), fetch: f,
        manifestTimeoutMs: 1000, deferUpdate: true, onStage: (s, r) => stages.push(r ? `${s} ${r}` : s) }); };
      const said = (b: Awaited<ReturnType<typeof boot>>, before: typeof b.held | null = null) => bootSaid({ booted: b, before });

      // a first install is not an update
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      expect([first.applied, said(first)]).toEqual([null, { kind: "nothing" }]);
      expect(stages).not.toContain("apply");
      // nor is opening the same set again
      expect((await boot(offline)).applied).toBeNull();
      expect(stages).toEqual(["manifest", "paint"]);

      // the server names r2: the session stays on r1 and stages r2 beside it; the app is then closed before its restart
      const session = await boot(releaseFetch(BASE, r2.dir, []));
      expect(session.manifest.data_release).toBe(id1);
      expect(await session.stage(session.latest!)).toMatchObject({ kind: "staged", held: { release: id2 } });

      // THE COLD START opens r2: it is the boot that applied it, and says so (the service is told, the reader toasted)
      const cold = await boot(offline);
      expect(cold.manifest.data_release).toBe(id2);
      expect(cold.applied).toEqual({ from: id1 });
      expect(stages).toEqual(["manifest", `apply ${id2}`]);   // the id its line is picked by (core applyLine)
      expect(said(cold)).toEqual({ kind: "applied", release: id2, from: id1 });
      // … once: the next launch on the same set says nothing
      const again = await boot(offline);
      expect([again.manifest.data_release, again.applied, said(again)]).toEqual([id2, null, { kind: "nothing" }]);
      expect(stages).toEqual(["manifest", "paint"]);

      // THE WEB, asked the same manifest, is on the same release: once staging is done the two platforms agree
      const onWeb = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                        platform: web, fetch: releaseFetch(BASE, r2.dir, []) });
      expect([onWeb.manifest.data_release, cold.manifest.data_release]).toEqual([id2, id2]);
      expect(onWeb.applied).toBeNull();
      // (T1692) the web's set in use is named whole, so the same release is not read as a newer one waiting for Wi-Fi
      expect(releaseMoved(onWeb.held, onWeb.latest!)).toBe(false);
      // (T1330) the web's restart for an update is known by the set its resume note kept (it keeps none between visits)
      const before = { ...onWeb.held, release: id1 };
      expect(bootSaid({ booted: onWeb, before })).toEqual({ kind: "applied", release: id2, from: id1 });
      expect(bootSaid({ booted: onWeb, before: onWeb.held })).toEqual({ kind: "nothing" });
      expect(bootSaid({ booted: onWeb, before: null })).toEqual({ kind: "nothing" });
    });

  it("(T1330) the RESTART for an update: the launch after it applies the staged set, said once; no second restart", async () => {
    const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
    const id1 = await idOf(r1), id2 = await idOf(r2);
    const fs = memFs();
    const boot = (f: typeof fetch) => bootRelease({
      manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs), fetch: f,
      manifestTimeoutMs: 1000, deferUpdate: true });
    await boot(releaseFetch(BASE, r1.dir, []));
    const session = await boot(releaseFetch(BASE, r2.dir, []));
    await session.stage(session.latest!);
    // the app restarts (its resume note keeps the set in use): the launch after opens r2 and says so
    const restarted = await boot(releaseFetch(BASE, r2.dir, []));
    expect(bootSaid({ booted: restarted, before: session.held })).toEqual({ kind: "applied", release: id2, from: id1 });
    // no second restart: the update service's next stage of the same manifest finds it in use (never "ready" again)
    expect(await restarted.stage(restarted.latest!)).toEqual({ kind: "in-use" });
    // a restart onto the set already in use (asked with nothing new) is never "Updated to"
    const same = await boot(releaseFetch(BASE, r2.dir, []));
    expect(bootSaid({ booted: same, before: restarted.held })).toEqual({ kind: "nothing" });
  });

  it("a TILE-ONLY release (same data_release) is installed, drawn at the next launch, and the old tiles pruned after",
    async () => {
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa"), v2 = tileVersion(r1, "bbbbbbbbbbbb");
      const at1 = withTiles(r1, v1), at2 = withTiles(r1, v2);
      const fs = memFs(), log: string[] = [];
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
                                                       wasmBase: "", platform: phone(fs), fetch: f,
                                                       manifestTimeoutMs: 1000 });
      const first = await boot(releaseFetch(BASE, at1, []));
      expect(first.held.tiles).toBe(v1);
      expect(fs.files.has(`release/tiles/${v1}/atlas-${v1}.pmtiles`)).toBe(true);

      // the same data, new tiles: this launch keeps v1; the update fetches the new tiles and mask, and no data file
      const second = await boot(releaseFetch(BASE, at2, log));
      expect(second.held.tiles).toBe(v1);
      const next = await second.update;
      expect(next).toMatchObject({ release: first.held.release, tiles: v2 });
      expect(log).toEqual([`${BASE}manifest.json`, `${BASE}tiles/${v2}/atlas-${v2}.pmtiles`,
                           `${BASE}tiles/${v2}/bc_outside.geojson`]);
      // the set it replaces is still whole until the new one has opened
      expect(tileFiles(fs, v1)).toEqual([`release/tiles/${v1}/atlas-${v1}.pmtiles`,
                                         `release/tiles/${v1}/bc_outside.geojson`]);

      const third = await boot(offline);
      expect(third.held.tiles).toBe(v2);
      expect(third.manifest.tiles.current!.id).toBe(v2);
      expect(releaseTiles(third, DEV_TILES).atlas).toBe(`file:///doc/release/tiles/${v2}/atlas-${v2}.pmtiles`);
      // the old tile version is gone; the new one and the (shared) data set stay
      expect(tileFiles(fs, v1)).toEqual([]);
      expect(tileFiles(fs, v2)).toEqual([`release/tiles/${v2}/atlas-${v2}.pmtiles`,
                                         `release/tiles/${v2}/bc_outside.geojson`]);
      expect(await third.source.water("gnis:8634" as ItemId)).not.toBeNull();
      expect(fs.files.has("release/previous")).toBe(false);
    });

  const GLYPHS = "fonts/Noto Sans Regular/0-255.pbf", SPRITE = "sprites/v4/light.png";
  const assetFiles = (fs: ReturnType<typeof memFs>, v: string, id: string) =>
    [...fs.files.keys()].filter((k) => k.startsWith(`release/tiles/${v}/${id}/`)).sort();

  it("MAP ASSETS are installed (every file verified) and the map reads its glyphs and sprites from the installed folder",
    async () => {
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const at = withTiles(r1, v1, { id: "map-assets-1", body: { [GLYPHS]: "glyphs", [SPRITE]: "png" } });
      const fs = memFs(), log: string[] = [];
      const first = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                        platform: phone(fs), fetch: releaseFetch(BASE, at, log), manifestTimeoutMs: 1000 });
      expect(first.held.assets).toBe("map-assets-1");
      expect(assetFiles(fs, v1, "map-assets-1")).toEqual([
        `release/tiles/${v1}/map-assets-1/assets.json`,
        `release/tiles/${v1}/map-assets-1/${GLYPHS}`,
        `release/tiles/${v1}/map-assets-1/${SPRITE}`,
      ]);
      expect(new TextDecoder().decode(fs.files.get(`release/tiles/${v1}/map-assets-1/${GLYPHS}`))).toBe("glyphs");
      expect(log.filter((u) => u.includes("map-assets-1"))).toEqual([
        `${BASE}tiles/${v1}/map-assets-1/assets.json`,
        `${BASE}tiles/${v1}/map-assets-1/fonts/Noto%20Sans%20Regular/0-255.pbf`,
        `${BASE}tiles/${v1}/map-assets-1/${SPRITE}`,
      ]);
      expect(releaseTiles(first, DEV_TILES)).toEqual({
        atlas: `file:///doc/release/tiles/${v1}/atlas-${v1}.pmtiles`, basemap: DEV_TILES.basemap,
        outside: `file:///doc/release/tiles/${v1}/bc_outside.geojson`,
        assets: `file:///doc/release/tiles/${v1}/map-assets-1/`, keys: null });
    });

  it("(T919 c) a release that names the assets PACK installs them from it: one request, every file verified, the pack gone after the swap",
    async () => {
      // the pack Python's write_pack wrote (rule 40: the fixture both sides read), served beside its folder
      const fx = JSON.parse(readFileSync(join(__dirname, "../packages/data/dev/assets-pack-parity.json"), "utf8")) as
        { folder: Record<string, string>; pack: string };
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const at = withTiles(r1, v1, { id: "map-assets-1", body: fx.folder, pack: Uint8Array.from(Buffer.from(fx.pack, "base64")) });
      const fs = memFs(), log: string[] = [];
      const first = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                        platform: phone(fs), fetch: releaseFetch(BASE, at, log), manifestTimeoutMs: 1000 });
      expect(first.held.assets).toBe("map-assets-1");
      expect(log.filter((u) => u.includes("map-assets-1"))).toEqual([`${BASE}tiles/${v1}/map-assets-1.tar.zlib`]);
      expect(assetFiles(fs, v1, "map-assets-1")).toEqual([
        `release/tiles/${v1}/map-assets-1/assets.json`,
        ...Object.keys(fx.folder).sort().map((k) => `release/tiles/${v1}/map-assets-1/${k}`)]);
      for (const [k, text] of Object.entries(fx.folder))
        expect(new TextDecoder().decode(fs.files.get(`release/tiles/${v1}/map-assets-1/${k}`))).toBe(text);
      expect(fs.files.has(`release/tiles/${v1}/map-assets-1.tar.zlib`)).toBe(false);
      expect(releaseTiles(first, DEV_TILES).assets).toBe(`file:///doc/release/tiles/${v1}/map-assets-1/`);
    });

  it("(T919 c) a BAD PACK fails the install loudly, and the files are never fetched one by one instead (no fallback)",
    async () => {
      // a pack held to its own bytes + sha256 by the download (the manifest names THESE bytes) whose member is not the
      // bytes its assets.json names: the unpack refuses it; the start fails (the boot screen reports it, ui/boot.ts)
      const fx = JSON.parse(readFileSync(join(__dirname, "../packages/data/dev/assets-pack-parity.json"), "utf8")) as
        { folder: Record<string, string>; pack: string };
      const tar = unzlibSync(Uint8Array.from(Buffer.from(fx.pack, "base64")));
      const [name, text] = Object.entries(fx.folder)[0]!;
      const at = Buffer.from(tar).indexOf(Buffer.from(text));
      expect(at).toBeGreaterThan(0);
      tar[at] ^= 1;                                                    // one byte of one member
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const dir = withTiles(r1, v1, { id: "map-assets-1", body: fx.folder, pack: zlibSync(tar) });
      const fs = memFs(), log: string[] = [];
      vi.spyOn(console, "info").mockImplementation(() => {});
      const e = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs),
                                    fetch: releaseFetch(BASE, dir, log), manifestTimeoutMs: 1000 }).catch((x: unknown) => x);
      vi.restoreAllMocks();
      expect(e).toBeInstanceOf(Error);
      expect((e as Error).message).toMatch(new RegExp(`map-assets-1\\.tar\\.zlib: ${name.replace(/[.]/g, "\\.")} sha256 `));
      // the pack, once; never a file of the folder (the per-file path is for a manifest with no pack)
      expect(log.filter((u) => u.includes("map-assets-1"))).toEqual([`${BASE}tiles/${v1}/map-assets-1.tar.zlib`]);
      expect(fs.files.has(POINTER)).toBe(false);                       // nothing swapped: no set points at it
    });

  it("(T1763) the start after an update stopped part way keeps its finished file and downloads only the rest; what no release names goes", async () => {
    const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
    const fs = memFs(), whole = memFs(), log: string[] = [];
    const disk = (d: ReturnType<typeof memFs>): ReleaseFs => ({ ...d, list: async (p) =>
      [...new Set([...d.files.keys()].filter((k) => k.startsWith(`${p}/`)).map((k) => k.slice(p.length + 1).split("/")[0]!))] });
    const boot = (d: ReturnType<typeof memFs>, f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                                                                 platform: phone(d, disk(d)), fetch: f, manifestTimeoutMs: 1000 });
    const { manifest: m2 } = await boot(whole, releaseFetch(BASE, r2.dir, []));
    await boot(fs, releaseFetch(BASE, r1.dir, []));
    // the update was closed with `core` in and `conditions` still to come; an older one left a file nobody names
    const core = `release/data/${m2.files.core!.sha256}`, orphan = `release/data/${"0".repeat(64)}`;
    fs.files.set(core, whole.files.get(core)!);
    fs.files.set(orphan, new Uint8Array(4));
    await boot(fs, offline);
    expect([fs.files.has(core), fs.files.has(orphan)]).toEqual([true, true]);        // no signal: nothing is deleted
    const again = await boot(fs, releaseFetch(BASE, r2.dir, log));
    expect(fs.files.has(orphan)).toBe(false);
    expect((await again.update)!.release).toBe(m2.data_release);
    expect(log).toEqual([`${BASE}manifest.json`, `${BASE}${m2.files.conditions!.url}`]);
  });

  it("(T919 c) a pack an install killed after its swap left behind is removed at the next boot", async () => {
    const fx = JSON.parse(readFileSync(join(__dirname, "../packages/data/dev/assets-pack-parity.json"), "utf8")) as
      { folder: Record<string, string>; pack: string };
    const r1 = fixtureRelease("plain");
    const v1 = tileVersion(r1, "aaaaaaaaaaaa");
    const pack = Uint8Array.from(Buffer.from(fx.pack, "base64"));
    const dir = withTiles(r1, v1, { id: "map-assets-1", body: fx.folder, pack });
    const fs = memFs();
    const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                                     platform: phone(fs), fetch: f, manifestTimeoutMs: 1000 });
    await boot(releaseFetch(BASE, dir, []));
    // killed between THE SWAP and the remove: the pointer names the set, the pack (and a stray .part of it) still there
    const at = `release/tiles/${v1}/map-assets-1.tar.zlib`;
    fs.files.set(at, pack);
    fs.files.set(`${at}.part`, pack.subarray(0, 10));
    const again = await boot(offline);
    expect(again.held.assets).toBe("map-assets-1");
    expect(fs.files.has(at)).toBe(false);
    expect(fs.files.has(`${at}.part`)).toBe(false);
    expect(assetFiles(fs, v1, "map-assets-1")).toHaveLength(Object.keys(fx.folder).length + 1);   // the folder stays whole
  });

  it("an ASSETS-ONLY release fetches only the new assets folder, and the old one is pruned at the next launch",
    async () => {
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const at1 = withTiles(r1, v1, { id: "map-assets-1", body: { [GLYPHS]: "glyphs", [SPRITE]: "png" } });
      const at2 = withTiles(r1, v1, { id: "map-assets-2", body: { [GLYPHS]: "glyphs", [SPRITE]: "png 2" } });
      const fs = memFs(), log: string[] = [];
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
                                                       wasmBase: "", platform: phone(fs), fetch: f,
                                                       manifestTimeoutMs: 1000 });
      await boot(releaseFetch(BASE, at1, []));
      const second = await boot(releaseFetch(BASE, at2, log));
      const next = await second.update;
      expect(next).toMatchObject({ tiles: v1, assets: "map-assets-2" });
      // the unchanged glyphs are copied from the held folder; only the list and the changed sprite are fetched
      expect(log).toEqual([`${BASE}manifest.json`, `${BASE}tiles/${v1}/map-assets-2/assets.json`,
                           `${BASE}tiles/${v1}/map-assets-2/${SPRITE}`]);
      expect(assetFiles(fs, v1, "map-assets-1").length).toBe(3);

      const third = await boot(offline);
      expect(third.held.assets).toBe("map-assets-2");
      expect(releaseTiles(third, DEV_TILES).assets).toBe(`file:///doc/release/tiles/${v1}/map-assets-2/`);
      expect(assetFiles(fs, v1, "map-assets-1")).toEqual([]);
      expect(assetFiles(fs, v1, "map-assets-2")).toEqual([
        `release/tiles/${v1}/map-assets-2/assets.json`,
        `release/tiles/${v1}/map-assets-2/${GLYPHS}`,
        `release/tiles/${v1}/map-assets-2/${SPRITE}`,
      ]);
      expect(tileFiles(fs, v1)).toContain(`release/tiles/${v1}/atlas-${v1}.pmtiles`);
    });

  it("a TILE REBUILD that keeps its assets id still makes the assets folder whole under the new tile version",
    async () => {
      // every tile rebuild is this: new tiles, same map-assets-1, which lives under the tile version's folder
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa"), v2 = tileVersion(r1, "bbbbbbbbbbbb");
      const body = { [GLYPHS]: "glyphs", [SPRITE]: "png" };
      const at1 = withTiles(r1, v1, { id: "map-assets-1", body });
      const at2 = withTiles(r1, v2, { id: "map-assets-1", body });
      const fs = memFs(), log: string[] = [];
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
                                                       wasmBase: "", platform: phone(fs), fetch: f,
                                                       manifestTimeoutMs: 1000 });
      await boot(releaseFetch(BASE, at1, []));
      const second = await boot(releaseFetch(BASE, at2, log));
      const next = await second.update;
      expect(next).toMatchObject({ tiles: v2, assets: "map-assets-1" });
      // the new tile folder has the assets before the swap: the list is fetched, the files copied from the held folder
      expect(assetFiles(fs, v2, "map-assets-1")).toEqual([
        `release/tiles/${v2}/map-assets-1/assets.json`,
        `release/tiles/${v2}/map-assets-1/${GLYPHS}`,
        `release/tiles/${v2}/map-assets-1/${SPRITE}`,
      ]);
      expect(log.filter((u) => u.includes("map-assets-1"))).toEqual([`${BASE}tiles/${v2}/map-assets-1/assets.json`]);

      const third = await boot(offline);
      expect(third.held.tiles).toBe(v2);
      expect(releaseTiles(third, DEV_TILES).assets).toBe(`file:///doc/release/tiles/${v2}/map-assets-1/`);
      expect(new TextDecoder().decode(fs.files.get(`release/tiles/${v2}/map-assets-1/${GLYPHS}`))).toBe("glyphs");
      // the old tile version, its assets with it, is pruned
      expect(assetFiles(fs, v1, "map-assets-1")).toEqual([]);
    });

  it("an update whose assets are not the manifest's is refused before the swap: the held set stays in force",
    async () => {
      const r1 = fixtureRelease("plain");
      const v1 = tileVersion(r1, "aaaaaaaaaaaa");
      const at1 = withTiles(r1, v1, { id: "map-assets-1", body: { [GLYPHS]: "glyphs", [SPRITE]: "png" } });
      const at2 = withTiles(r1, v1, { id: "map-assets-2", body: { [GLYPHS]: "glyphs", [SPRITE]: "png 2" } });
      // served bytes changed after the list was written
      writeFileSync(join(r1.root, "tiles", v1, "map-assets-2", SPRITE), "tampered");
      const fs = memFs();
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
                                                       wasmBase: "", platform: phone(fs), fetch: f,
                                                       manifestTimeoutMs: 1000 });
      const first = await boot(releaseFetch(BASE, at1, []));
      await expect((await boot(releaseFetch(BASE, at2, []))).update).rejects.toThrow(/map-assets-2\/sprites\/v4\/light\.png: sha256/);
      expect(JSON.parse(new TextDecoder().decode(fs.files.get(POINTER)!))).toEqual(first.held);
    });

  it("a new set that will not open is ROLLED BACK to the one it replaced, said, pruned, and not installed again",
    async () => {
      const r1 = fixtureRelease("plain");
      const r2 = fixtureRelease("lakeGauged");
      const fs = memFs();
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
                                                       wasmBase: "", platform: phone(fs), fetch: f,
                                                       manifestTimeoutMs: 1000 });
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      expect(first.rolledBack).toBeNull();
      const next = (await (await boot(releaseFetch(BASE, r2.dir, []))).update)!;
      const m2 = JSON.parse(readFileSync(join(r2.dir, "manifest.json"), "utf8")) as Manifest;
      // the new set's core is damaged on disk (the install verified it; something broke it since). (T1590) A file only
      // r2 holds: its unchanged files (paint among them) are r1's own, one file named by both sets
      expect(heldPath(next, m2.files.paint!)).toBe(heldPath(first.held, first.manifest.files.paint!));
      fs.files.set(heldPath(next, m2.files.core!), new Uint8Array([1, 2, 3]));

      const back = await boot(offline);
      expect(back.held.release).toBe(first.held.release);
      // bytes that fail their sha are a VERIFIED defect: refused for good
      expect(back.rolledBack).toEqual({ refused: m2.data_release, using: first.held.release,
                                        reason: expect.any(String) as string, retry: false });
      expect(JSON.parse(new TextDecoder().decode(fs.files.get(POINTER)!)).release).toBe(first.held.release);
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${m2.data_release}/`))).toBe(false);
      // (T1590) the refused set's own store files are deleted; the ones the set in use names stay
      expect(fs.files.has(heldPath(next, m2.files.conditions!))).toBe(false);
      for (const spec of Object.values(first.manifest.files)) expect(fs.files.has(heldPath(first.held, spec))).toBe(true);
      expect(fs.files.has("release/previous")).toBe(false);
      // (T555 item 1, T585 F12) a rollback applied NOTHING: never "Updated to"; (T1330 review) every rollback names the
      // refused release, a restart for an update (its resume note's set) or a cold start alike
      expect(back.applied).toBeNull();
      for (const before of [null, first.held])
        expect(bootSaid({ booted: back, before }))
          .toEqual({ kind: "not-applied", refused: m2.data_release, reason: back.rolledBack!.reason });

      // the next launch opens the old set as its own (nothing more to say), and the refused set is not fetched again
      const log: string[] = [];
      const after = await boot(releaseFetch(BASE, r2.dir, log));
      expect(after.held.release).toBe(first.held.release);
      expect(after.rolledBack).toBeNull();
      expect(await after.update).toBeNull();
      expect(log).toEqual([`${BASE}manifest.json`]);
      // (T555) staging the refused release is a NAMED outcome (never a bare "nothing"); the set in use is "in-use"
      expect(await after.stage(m2)).toEqual({ kind: "refused", release: m2.data_release });
      expect(await after.stage(after.manifest)).toEqual({ kind: "in-use" });
    });

  /** r1 installed, then r2 installed by an update (not yet used): the state a launch that opens r2 starts from. */
  async function updated() {
    const r1 = fixtureRelease("plain");
    const r2 = fixtureRelease("lakeGauged");
    const fs = memFs();
    const boot = (f: typeof fetch, failOpen: { error: Error; times: number } | null = null) => bootRelease({
      manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs, fs, failOpen),
      fetch: f, manifestTimeoutMs: 1000 });
    const first = await boot(releaseFetch(BASE, r1.dir, []));
    const next = (await (await boot(releaseFetch(BASE, r2.dir, []))).update)!;
    const m2 = JSON.parse(readFileSync(join(r2.dir, "manifest.json"), "utf8")) as Manifest;
    return { r2, fs, boot, first, next, m2 };
  }
  const pointerOf = (fs: ReturnType<typeof memFs>) =>
    JSON.parse(new TextDecoder().decode(fs.files.get(POINTER)!)) as { release: string };
  /** (T1590) a set is on disk: its manifest in its release folder, and every data file it names in the store */
  const holds = (fs: ReturnType<typeof memFs>, release: string) => {
    const mk = [...fs.files.keys()].find((k) => k.startsWith(`release/${release}/manifest-`));
    if (!mk) return false;
    const m = JSON.parse(new TextDecoder().decode(fs.files.get(mk)!)) as Manifest;
    return Object.values(m.files).every((spec) => fs.files.has(heldPath({ files: {}, tiles: null, basemap: null, shared: true }, spec)));
  };

  it("a TRANSIENT failure opening the new set rolls back for this launch only: nothing refused, nothing pruned, retried",
    async () => {
      const { r2, fs, boot, first, m2 } = await updated();
      // the opener fails (not the bytes): this launch goes back to r1, but r2 stays the pointer's, whole, unrefused
      const log: string[] = [];
      const back = await boot(releaseFetch(BASE, r2.dir, log), { error: new Error("database is locked"), times: 1 });
      expect(back.held.release).toBe(first.held.release);
      expect(back.rolledBack).toEqual({ refused: m2.data_release, using: first.held.release,
                                        reason: "database is locked", retry: true });
      expect(pointerOf(fs).release).toBe(m2.data_release);
      expect(fs.files.has("release/refused")).toBe(false);
      expect(fs.files.has("release/previous")).toBe(true);
      expect(holds(fs, m2.data_release)).toBe(true);
      expect(holds(fs, first.held.release!)).toBe(true);
      // the set it will retry is not downloaded again
      expect(await back.update).toBeNull();
      expect(log).toEqual([`${BASE}manifest.json`]);

      // the next launch opens r2 after all, and only then prunes r1
      const again = await boot(offline);
      expect(again.held.release).toBe(m2.data_release);
      expect(again.rolledBack).toBeNull();
      expect(holds(fs, first.held.release!)).toBe(false);
      expect(fs.files.has("release/previous")).toBe(false);
    });

  it("an open failure that is not classed is refused only when the set is PROVEN damaged (its bytes fail their sha)",
    async () => {
      const { fs, boot, first, next, m2 } = await updated();
      // core on disk is no longer the bytes the install verified: the opener fails, and the sha proves why
      fs.files.set(heldPath(next, m2.files.core!), new TextEncoder().encode("not a database"));
      const back = await boot(offline);
      expect(back.held.release).toBe(first.held.release);
      expect(back.rolledBack).toMatchObject({ refused: m2.data_release, using: first.held.release, retry: false });
      expect(pointerOf(fs).release).toBe(first.held.release);
      expect(fs.files.has("release/refused")).toBe(true);
      expect(holds(fs, m2.data_release)).toBe(false);
    });

  /** (T1658) r1 installed and opened, nothing to roll back to: what a phone holds on an ordinary day. */
  async function settled() {
    const r1 = fixtureRelease("plain"), fs = memFs();
    const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                                    platform: phone(fs), fetch: f, manifestTimeoutMs: 1000 });
    const first = await boot(releaseFetch(BASE, r1.dir, []));
    await first.update;
    return { r1, fs, boot, first };
  }
  const reported = async <T,>(run: () => Promise<T>): Promise<{ got: T; said: string[] }> => {
    const said: string[] = [], undo = setFailureSink((e) => said.push(String(e)));
    try { return { got: await run(), said }; } finally { undo(); }
  };

  it("(T1658) a DAMAGED POINTER: the set opened last is used, offline too, the pointer written again and the damage reported", async () => {
    for (const cut of ["", '{"release":"r-', "{}"]) {
      const { fs, boot, first } = await settled();
      const whole = fs.files.get(POINTER)!;
      fs.files.set(POINTER, new TextEncoder().encode(cut));
      const { got, said } = await reported(() => boot(offline));
      expect(got.held).toEqual(first.held);
      expect(got.rolledBack).toBeNull();
      expect(said).toHaveLength(1);
      expect(fs.files.get(POINTER)).toEqual(whole);
    }
  });

  it("(T1658) a damaged pointer with no other record: a first install that downloads nothing already in place", async () => {
    const { r1, fs, boot, first } = await settled();
    fs.files.set(POINTER, new Uint8Array(0));
    fs.files.delete("release/opened");
    const log: string[] = [];
    const { got } = await reported(() => boot(releaseFetch(BASE, r1.dir, log)));
    expect(got.held).toEqual(first.held);
    expect(log).toEqual([`${BASE}manifest.json`]);
  });

  it("(T1658) a DAMAGED SET with nothing to roll back to is repaired from the network: only the damaged file downloads; offline it says why and stays", async () => {
    const { r1, fs, boot, first } = await settled();
    const core = first.manifest.files.core!, at = heldPath(first.held, core);
    for (const damage of [() => fs.files.set(at, new Uint8Array(0)), () => { fs.files.delete(at); }]) {
      damage();
      await expect(boot(offline)).rejects.toThrow();
      const log: string[] = [];
      const { got, said } = await reported(() => boot(releaseFetch(BASE, r1.dir, log)));
      expect(got.held).toEqual(first.held);
      expect([got.rolledBack, got.applied]).toEqual([null, null]);
      expect(said).toHaveLength(1);
      expect(log).toEqual([`${BASE}manifest.json`, `${BASE}${core.url}`]);
      expect(sha256Hex(fs.files.get(at)!)).toBe(core.sha256);
      // the next launch is an ordinary one, offline
      expect((await reported(() => boot(offline))).said).toEqual([]);
    }
  });

  it("(T1658) a damaged or missing kept MANIFEST is repaired with no data file downloaded", async () => {
    for (const damage of ["empty", "gone"]) {
      const { r1, fs, boot, first } = await settled();
      if (damage === "empty") fs.files.set(first.held.manifest!, new Uint8Array(0)); else fs.files.delete(first.held.manifest!);
      const log: string[] = [];
      const { got } = await reported(() => boot(releaseFetch(BASE, r1.dir, log)));
      expect(got.held).toEqual(first.held);
      expect(log).toEqual([`${BASE}manifest.json`]);
    }
  });

  it("(T1658) damaged while a NEWER release is out: that one is installed beside the sound files, and the damaged set pruned", async () => {
    const { fs, boot, first } = await settled();
    const r2 = fixtureRelease("lakeGauged");
    const m2 = JSON.parse(readFileSync(join(r2.dir, "manifest.json"), "utf8")) as Manifest;
    fs.files.set(heldPath(first.held, first.manifest.files.core!), new Uint8Array(0));
    const log: string[] = [];
    const { got } = await reported(() => boot(releaseFetch(BASE, r2.dir, log)));
    expect(got.held.release).toBe(m2.data_release);
    expect(got.rolledBack).toBeNull();
    const kept = Object.entries(m2.files).filter(([k, v]) => k !== "core" && first.manifest.files[k as "core"]?.sha256 === v.sha256);
    expect(kept.length).toBeGreaterThan(0);
    for (const [, v] of kept) expect(log).not.toContain(`${BASE}${v.url}`);
    expect(holds(fs, first.held.release!)).toBe(false);
    expect(fs.files.has("release/previous")).toBe(false);
  });

  it("(T1658) an open failure that proves no damage installs nothing: it is thrown, and the next launch tries the set again", async () => {
    const { r1, fs, first } = await settled();
    const log: string[] = [];
    await expect(bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", manifestTimeoutMs: 1000,
                               platform: phone(fs, fs, { error: new Error("database is locked"), times: 1 }),
                               fetch: releaseFetch(BASE, r1.dir, log) })).rejects.toThrow("database is locked");
    expect(log).toEqual([`${BASE}manifest.json`]);
    expect(pointerOf(fs).release).toBe(first.held.release);
  });

  it("a launch killed right after the swap still prunes the set it replaced (PREVIOUS is written before the swap)",
    async () => {
      const r1 = fixtureRelease("plain");
      const r2 = fixtureRelease("lakeGauged");
      const fs = memFs();
      const boot = (f: typeof fetch, disk: ReleaseFs = fs) => bootRelease({
        manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
        platform: phone(fs, disk), fetch: f, manifestTimeoutMs: 1000 });
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      // the swap lands, and the app dies before anything after it runs
      const dying: ReleaseFs = { ...fs, rename: async (a, b) => {
        await fs.rename(a, b);
        if (b === POINTER) throw new Error("killed");
      } };
      await expect((await boot(releaseFetch(BASE, r2.dir, []), dying)).update).rejects.toThrow("killed");
      const again = await boot(offline);
      expect(again.held.release).not.toBe(first.held.release);
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(false);
    });

  /** (T403) The held set made an OLDER APP's: its kept manifest names a format this app does not read (salmon/3 then). */
  const makeOld = async (fs: ReturnType<typeof memFs>, h: { manifest?: string }) => {
    const path = h.manifest!;
    const m = JSON.parse(new TextDecoder().decode(await fs.read(path))) as Manifest;
    m.files.access = { ...m.files.access!, format: "access/0" };
    await fs.write(path, new TextEncoder().encode(JSON.stringify(m)));
  };

  it("(T403) a held set this app cannot read is never opened: the manifest's set is installed over it first, then pruned",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const fs = memFs(), stages: string[] = [];
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                                       platform: phone(fs), fetch: f, manifestTimeoutMs: 1000,
                                                       onStage: (s) => stages.push(s) });
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      await makeOld(fs, first.held);
      // offline: nothing this app reads is on the phone, so the start fails and says it needs a connection
      await expect(boot(offline)).rejects.toMatchObject({ firstRunOffline: true, message: expect.stringContaining("access is access/0") });
      // online: installed BEFORE the map, as a first run is (not in the background for the next launch)
      stages.length = 0;
      const b = await boot(releaseFetch(BASE, r2.dir, []));
      // (T746) the set installed over the old one opens for the first time on this device: "apply" while it opens, the
      // same rule as `Booted.applied` (this boot applied it, from the set it replaced)
      expect(stages).toEqual(["manifest", "install", "apply"]);
      expect(b.applied).toEqual({ from: first.held.release });
      expect(b.held.release).not.toBe(first.held.release);
      expect(b.rolledBack).toBeNull();
      expect(await b.update).toBeNull();
      expect(await b.source.water("gnis:8634" as ItemId)).not.toBeNull();
      // the old set is gone once the new one has opened
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(false);
      expect(fs.files.has("release/previous")).toBe(false);
    });

  /**
   * (T810 S, trout table contract 2.7) The held set made BEFORE THE TROUT CUTOVER: its kept manifest names the regs files
   * at `regs-region/1` and the rows-33 sections with no trout (what every phone held on the day of the switch). The
   * format, not only the section versions, is what the held-set path compares: this app reads `regs-region/2`.
   */
  const makePreCutover = async (fs: ReturnType<typeof memFs>, h: { manifest?: string }) => {
    const path = h.manifest!;
    const m = JSON.parse(new TextDecoder().decode(await fs.read(path))) as Manifest;
    for (const r of ["1", "2"]) m.files[`regs-${r}`] = { ...m.files.access!, format: "regs-region/1" };
    m.regulations = { ...m.regulations, versions: { ladder: 1, rows: 33, gear: 12, licence: 7, display: 20 } };
    await fs.write(path, new TextEncoder().encode(JSON.stringify(m)));
  };

  it("(T810 S) a held regs-region/1 set (before the trout cutover) is never opened: offline the start says why; online the new set is installed first",
    async () => {
      expect(PACK_FILES["regs-1"]?.format).toBe("regs-region/2");
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const fs = memFs(), stages: string[] = [];
      const boot = (f: typeof fetch) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                                       platform: phone(fs), fetch: f, manifestTimeoutMs: 1000,
                                                       onStage: (s) => stages.push(s) });
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      await makePreCutover(fs, first.held);
      // offline with only the /1 set: never opened (no regs page would read), the start fails and says why
      await expect(boot(offline)).rejects.toMatchObject({ firstRunOffline: true,
        message: expect.stringContaining("regs-1 is regs-region/1, not regs-region/2") });
      // online: the manifest's set is installed BEFORE the map, as a first run is, and the /1 set is pruned
      stages.length = 0;
      const b = await boot(releaseFetch(BASE, r2.dir, []));
      expect(stages).toEqual(["manifest", "install", "apply"]);
      expect(b.applied).toEqual({ from: first.held.release });
      expect(b.rolledBack).toBeNull();
      expect(await b.update).toBeNull();
      const held = JSON.parse(new TextDecoder().decode(await fs.read(b.held.manifest!))) as Manifest;
      expect(readsRelease(held, "phone")).toEqual({ ok: true });
      expect(Object.values(held.files).map((f) => f.format)).not.toContain("regs-region/1");
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(false);
    });

  it("(T403) a manifest this app cannot read is never installed: a first run fails saying why, an update is refused",
    async () => {
      const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
      const m2 = JSON.parse(readFileSync(join(r2.dir, "manifest.json"), "utf8")) as Manifest;
      m2.files.salmon = { ...m2.files.core!, format: "salmon/3" };
      const bad = join(r2.root, "manifest-salmon3");
      mkdirSync(bad, { recursive: true });
      writeFileSync(join(bad, "manifest.json"), JSON.stringify(m2));
      const at = (dir: string) => releaseFetch(BASE, dir, []);
      const boot = (fs: ReturnType<typeof memFs>, f: typeof fetch) => bootRelease({
        manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs), fetch: f,
        manifestTimeoutMs: 1000 });
      await expect(boot(memFs(), at(bad))).rejects.toThrow("salmon is salmon/3, not salmon/4");
      // (T845) as its own kind: the screen says the plain words, not "the map data could not be loaded"
      await expect(boot(memFs(), at(bad))).rejects.toBeInstanceOf(UnreadableError);
      const fs = memFs();
      const first = await boot(fs, at(r1.dir));
      const second = await boot(fs, at(bad));
      expect(second.held).toEqual(first.held);
      await expect(second.update).rejects.toThrow("salmon is salmon/3");
      // (T555) an outcome, not a throw: the update service names it (an old app meeting a release it cannot read)
      await expect(second.stage(m2)).resolves.toMatchObject({ kind: "unreadable", reason: expect.stringContaining("is not one this app reads") });
    });

  it("a first run with no network says so, rather than opening nothing", async () => {
    await expect(bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                               platform: phone(memFs()), fetch: offline, manifestTimeoutMs: 1000 }))
      .rejects.toMatchObject({ firstRunOffline: true });
  });
});

const LIVE = namedRelease();   // (T667) the release this Tier 2 run named ($RELEASE_DIR), through the one helper
describe.skipIf(!LIVE || !existsSync(LIVE!))("the Vedder on the live release (Tier 2: RELEASE_DIR)", () => {
  it("the live manifest's assets digest is the one the app computes over the folder's assets.json", () => {
    const m = JSON.parse(readFileSync(join(LIVE!, "manifest.json"), "utf8")) as Manifest;
    const a = m.tiles.assets;
    if (!a) return;                                                      // a release that names no assets yet
    const list = JSON.parse(readFileSync(join(LIVE!, "..", a.url, "assets.json"), "utf8")) as
      { files: Record<string, string> };
    expect(assetsDigest(list.files)).toBe(a.files_sha256);
  });

  it("opening the Vedder adds core + water + regs-2; a Region 5 water then adds regs-5 only", async () => {
    const log: string[] = [];
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                  platform: web, fetch: releaseFetch(BASE, LIVE!, log) });
    // (T1446) a release with keyed tiles ships `tile-keys`: the web boot reads it beside paint
    const files = (JSON.parse(readFileSync(join(LIVE!, "manifest.json"), "utf8")) as Manifest).files;
    const keyed = "tile-keys" in files, aged = "age-closed" in files;   // (T2008) read with paint
    const atOpen = [...(keyed ? ["tile-keys"] : []), "paint", ...(aged ? ["age-closed"] : [])];
    expect(log.map((u) => u.split("/").pop()!.split("-")[0])).toEqual(["manifest.json", ...(keyed ? ["tile"] : []), "paint", ...(aged ? ["age"] : [])]);
    // through the source the Shell is handed (`Booted.source`): the read a water's page makes
    expect((await b.source.regulationKeys("gnis:3062" as ItemId)).length).toBeGreaterThan(0);
    expect(b.loader.opened()).toEqual([...atOpen, "core", "water", "regs-2"]);
    expect(log.length).toBe(atOpen.length + 4);                        // fetched, not only opened: one each
    const water = await b.loader.db("water"), core = await b.loader.db("core");
    const five = await water.get(
      "SELECT p.item_ord FROM part p JOIN akey_region a ON a.akey = p.akey WHERE a.region = '5' AND p.akey NOT IN " +
      "(SELECT akey FROM akey_region WHERE region <> '5') ORDER BY p.item_ord LIMIT 1");
    const item = await core.get("SELECT item_id FROM item WHERE ord = ?", Number(five!.item_ord));
    await b.source.regulationKeys(String(item!.item_id) as ItemId);
    expect(b.loader.opened()).toEqual([...atOpen, "core", "water", "regs-2", "regs-5"]);
    expect(log.length).toBe(atOpen.length + 5);
    expect(log.filter((u) => DEV_PATH.test(u))).toEqual([]);
  });
});

describe("(T722) a phone's release download: the free-space check, and the release kept out of the backup", () => {
  /** The phone of the tests above, with a free-space reader over the in-memory disk. */
  const spaced = (fs: ReturnType<typeof memFs>, free: number): ReleasePlatform => {
    const p = phone(fs);
    return { ...p, device: (f) => ({ ...p.device(f)!, space: { free: async () => free,
                                                               size: async (path) => fs.files.get(path)?.length ?? 0 } }) };
  };
  const quiet = () => { const s = vi.spyOn(console, "info").mockImplementation(() => {}); return () => s.mockRestore(); };

  it("F9: a first install that will not fit downloads nothing and says how much it needs, whole; one that fits installs", async () => {
    const un = quiet();
    try {
      const r1 = fixtureRelease("plain"), fs = memFs(), log: string[] = [];
      const m = JSON.parse(readFileSync(join(r1.dir, "manifest.json"), "utf8")) as Manifest;
      const need = Object.values(m.files).reduce((n, f) => n + f.bytes, 0);
      const boot = (free: number, l: string[]) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
        platform: spaced(fs, free), fetch: releaseFetch(BASE, r1.dir, l), manifestTimeoutMs: 1000 });
      const e = await boot(need - 1, log).catch((x: unknown) => x);
      expect(e).toBeInstanceOf(SpaceError);
      expect((e as Error).message).toBe(`Not enough free space: the download needs about ${megabytes(need)} and this phone `
        + `has ${megabytes(need - 1)} free. Free up some space and try again.`);
      expect(log).toEqual([`${BASE}manifest.json`]);                  // nothing downloaded
      expect([...fs.files.keys()]).toEqual([]);
      const b = await boot(need, []);
      expect(b.held.release).toBe(m.data_release);
    } finally { un(); }
  });

  it("F6: the release folder is marked after the first install, at every boot, and after an update's install; a failure is reported", async () => {
    const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged"), fs = memFs();
    const marked: string[] = [];
    const boot = (f: typeof fetch, noBackup: (uri: string) => Promise<void>) => bootRelease({
      manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "", platform: phone(fs), fetch: f,
      manifestTimeoutMs: 1000, noBackup });
    const mark = async (uri: string) => { marked.push(uri); };
    await boot(releaseFetch(BASE, r1.dir, []), mark);
    expect(marked).toEqual(["file:///doc/release"]);                  // the first install's boot
    await boot(offline, mark);
    expect(marked).toEqual(["file:///doc/release", "file:///doc/release"]);   // every boot (a set an older app installed)
    marked.length = 0;
    const third = await boot(releaseFetch(BASE, r2.dir, []), mark);
    await third.update;
    expect(marked).toEqual(["file:///doc/release", "file:///doc/release"]);   // this boot's, then the update's install
    // the reader's own files stay in the backup: every other folder the phone writes under the document root, read
    // from the drivers that write them, is outside `release/` (a store moved into it fails here)
    const own = ["../packages/data/src/spots/store.native.ts", "../packages/data/src/spots/photoStore.native.ts",
                 "../packages/data/src/spots/runTimingStore.native.ts", "../apps/mobile/src/envStore.native.ts"]
      .flatMap((p) => [...readFileSync(new URL(p, import.meta.url), "utf8")
        .matchAll(/new Directory\(Paths\.document, "([^"]+)"/g)].map((x) => x[1]!));
    expect([...new Set(own)].sort()).toEqual(["feeds", "settings", "spots"]);
    // a mark that fails is reported, and the boot goes on
    const reported: unknown[] = [];
    const unsink = setFailureSink((e) => reported.push(e));
    try {
      const b = await boot(offline, async () => { throw new Error("setResourceValues failed"); });
      expect(b.held).toBeTruthy();
      expect(reported.map(String)).toEqual(["Error: setResourceValues failed"]);
    } finally { unsink(); }
  });
});

/**
 * (T1590) THE SET AS AN OLDER APP (0.12.0 and before) LEFT IT: every data file in `release/<release>/` under its url's last
 * segment (no `.gz`), and a pointer (and opened record) with no `shared`.
 */
function toLegacy(fs: ReturnType<typeof memFs>, held: Booted["held"], m: Manifest): void {
  for (const name of Object.keys(held.files)) {
    const spec = m.files[name]!, from = heldPath(held, spec);
    const to = `release/${held.release}/${spec.url.split("/").pop()!.replace(/\.gz$/, "")}`;
    fs.files.set(to, fs.files.get(from)!);
    fs.files.delete(from);
  }
  const { shared: _shared, ...legacy } = held;
  for (const p of [POINTER, "release/opened"]) fs.files.set(p, new TextEncoder().encode(JSON.stringify(legacy)));
}

describe("(T1590) each data file kept once, shared by the sets that hold it; an older app's set opened, updated, pruned", () => {
  const r1 = fixtureRelease("plain"), r2 = fixtureRelease("lakeGauged");
  const m2 = JSON.parse(readFileSync(join(r2.dir, "manifest.json"), "utf8")) as Manifest;
  const storeKeys = (fs: ReturnType<typeof memFs>) => [...fs.files.keys()].filter((k) => k.startsWith("release/data/")).sort();
  const pathsOf = (h: Booted["held"], m: Manifest) => [...new Set(Object.keys(h.files).map((k) => heldPath(h, m.files[k]!)))].sort();
  const setup = () => {
    const fs = memFs();
    const boot = (f: typeof fetch, disk: ReleaseFs = fs) => bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE,
      wasmBase: "", platform: phone(fs, disk), fetch: f, manifestTimeoutMs: 1000 });
    return { fs, boot };
  };

  it("an update over an older app's set: the changed files downloaded, the rest copied into the store ONCE; its folder pruned at the first launch on the new set",
    async () => {
      const { fs, boot } = setup();
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      const m1 = first.manifest;
      toLegacy(fs, first.held, m1);
      expect(storeKeys(fs)).toEqual([]);
      // an offline launch opens the older app's set from its own folder (`heldManifest`, the folder's files)
      const off = await boot(offline);
      expect(off.held.release).toBe(m1.data_release);
      expect(off.held.shared).toBeUndefined();
      expect(off.rolledBack).toBeNull();

      const log: string[] = [];
      const next = (await (await boot(releaseFetch(BASE, r2.dir, log))).update)!;
      const changed = Object.keys(next.files).filter((k) => m1.files[k]?.sha256 !== m2.files[k]!.sha256).sort();
      expect(changed).toEqual(["conditions", "core"]);
      expect(log).toEqual([`${BASE}manifest.json`, ...changed.map((k) => `${BASE}${m2.files[k]!.url}`)]);
      expect(next.shared).toBe(true);
      expect(storeKeys(fs)).toEqual(pathsOf(next, m2));
      // the older app's set stays whole until the new one has opened (the rollback target)
      for (const name of Object.keys(first.held.files))
        expect(fs.files.has(heldPath({ ...first.held, shared: undefined }, m1.files[name]!))).toBe(true);

      const applied = await boot(offline);
      expect(applied.held.release).toBe(m2.data_release);
      expect(applied.rolledBack).toBeNull();
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${m1.data_release}/`))).toBe(false);
      expect(storeKeys(fs)).toEqual(pathsOf(next, m2));
      expect(fs.files.has("release/previous")).toBe(false);
    });

  it("a launch killed part way through that update keeps the older app's set in force; the next one resumes (nothing downloaded twice)",
    async () => {
      const { fs, boot } = setup();
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      toLegacy(fs, first.held, first.manifest);
      // the app dies at the third file placed in the store
      let placed = 0;
      const dying: ReleaseFs = { ...fs, rename: async (a, b) => {
        if (b.startsWith("release/data/") && ++placed === 3) throw new Error("killed");
        await fs.rename(a, b);
      } };
      const log: string[] = [];
      await expect((await boot(releaseFetch(BASE, r2.dir, log), dying)).update).rejects.toThrow("killed");
      expect(JSON.parse(new TextDecoder().decode(fs.files.get(POINTER)!)).release).toBe(first.held.release);
      expect(storeKeys(fs).filter((k) => !k.endsWith(".part")).length).toBe(2);      // the third left as its `.part`
      const off = await boot(offline);
      expect(off.held.release).toBe(first.held.release);
      expect(off.held.shared).toBeUndefined();
      expect(off.rolledBack).toBeNull();

      const log2: string[] = [];
      const next = (await (await boot(releaseFetch(BASE, r2.dir, log2))).update)!;
      // the files placed before the kill are kept (verified): only the one in flight (core, the third in name order after
      // access, copied, and conditions, downloaded) is downloaded again
      expect(log.filter((u) => !u.endsWith("manifest.json"))).toEqual(["conditions", "core"].map((k) => `${BASE}${m2.files[k]!.url}`));
      expect(log2.filter((u) => !u.endsWith("manifest.json"))).toEqual([`${BASE}${m2.files.core!.url}`]);
      expect(storeKeys(fs)).toEqual(pathsOf(next, m2));
      expect((await boot(offline)).held.release).toBe(m2.data_release);
      expect([...fs.files.keys()].some((k) => k.startsWith(`release/${first.held.release}/`))).toBe(false);
    });

  it("an update between two sets this app installed copies nothing: unchanged files are the held set's own; prune deletes only what no set names",
    async () => {
      const { fs, boot } = setup();
      const first = await boot(releaseFetch(BASE, r1.dir, []));
      const before = new Map([...fs.files].filter(([k]) => k.startsWith("release/data/")));
      const written: string[] = [];
      const watching: ReleaseFs = { ...fs, write: async (p, b) => { written.push(p); await fs.write(p, b); } };
      const next = (await (await boot(releaseFetch(BASE, r2.dir, []), watching)).update)!;
      // only the two changed files (and the manifest, PREVIOUS and THE SWAP) are written; the shared ones are the same bytes
      expect(written.filter((p) => p.startsWith("release/data/")).sort()).toEqual(
        ["conditions", "core"].map((k) => `${heldPath(next, m2.files[k]!)}.part`).sort());
      for (const [k, b] of before) expect(fs.files.get(k)).toBe(b);
      // staged: both sets' files on disk, each once
      expect(storeKeys(fs)).toEqual([...new Set([...pathsOf(first.held, first.manifest), ...pathsOf(next, m2)])].sort());
      await boot(offline);
      // applied: the old set's own two files gone, the shared ones kept
      expect(storeKeys(fs)).toEqual(pathsOf(next, m2));
    });
});
