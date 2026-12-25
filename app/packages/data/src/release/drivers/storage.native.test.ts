// @vitest-environment node
// (T1582) The phone's folders, walked: each part read from where the app keeps it; the total is the data folder without its
// cache (Android) or without tmp and Library/Caches (iPhone). A size the phone cannot give is an error, never a zero.
import { describe, expect, it, vi } from "vitest";

const disk = new Map<string, number>();
const unreadable = new Set<string>();
const DOC = vi.hoisted(() => ({ uri: "" }));

vi.mock("expo-file-system", () => {
  const join = (parts: unknown[]) => parts.map((p) => (typeof p === "string" ? p : (p as { uri: string }).uri))
    .join("/").replace(/\/+/g, "/").replace("file:/", "file:///").replace(/\/$/, "");
  const under = (uri: string) => [...disk.keys()].filter((k) => k.startsWith(`${uri}/`));
  class Directory {
    uri: string; constructor(...parts: unknown[]) { this.uri = join(parts); }
    get exists() { return under(this.uri).length > 0; }
    get parentDirectory() { return new Directory(this.uri.slice(0, this.uri.lastIndexOf("/"))); }
    get size() { return unreadable.has(this.uri) ? null : under(this.uri).reduce((n, k) => n + disk.get(k)!, 0); }
    list() {
      const names = new Set(under(this.uri).map((k) => k.slice(this.uri.length + 1).split("/")[0]!));
      return [...names].map((n) => { const u = `${this.uri}/${n}`; return disk.has(u) ? new File(u) : new Directory(u); });
    }
  }
  class File {
    uri: string; constructor(...parts: unknown[]) { this.uri = join(parts); }
    get exists() { return disk.has(this.uri); }
    get size() { return unreadable.has(this.uri) ? null : disk.get(this.uri) ?? 0; }
  }
  return { Directory, File, Paths: { get document() { return DOC.uri; } } };
});

/** Android's count, written out independently of the code: each file in whole 4 KiB blocks plus one more (an empty one takes one), each folder two blocks (measured with `stat` on the test phones). */
const B = 4096;
const blocks = (prefix: string, keep: (rel: string) => boolean = () => true) => {
  const dirs = new Set<string>();
  let n = 0;
  for (const [k, v] of disk) {
    if (!k.startsWith(`${prefix}/`) || !keep(k.slice(prefix.length + 1))) continue;
    n += Math.ceil(v / B) * B + B;
    for (let d = k.slice(0, k.lastIndexOf("/")); d.length > prefix.length; d = d.slice(0, d.lastIndexOf("/"))) dirs.add(d);
  }
  return n + dirs.size * 2 * B;
};
const put = (root: string, files: Record<string, number>) => { for (const [k, v] of Object.entries(files)) disk.set(`${root}/${k}`, v); };
const load = async () => (await import("./storage.native")).readPhoneStorage!;

describe("(T1582) the phone's storage, read from its folders", () => {
  it("Android: every part from its own folder; the total leaves out cache and code_cache", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///data/data/app/files";
    put("file:///data/data/app", Object.fromEntries(Object.entries({
      "files/release/r-1/core.db": 50, "files/release/r-0/core.db": 5, "files/release/r-2/manifest-a.json": 1,
      "files/release/data/0123abcd": 30,
      "files/release/tiles/v1/atlas.pmtiles": 144, "files/release/tiles/v1/mask.bin": 1, "files/release/tiles/v1/map-assets-1/a.pbf": 17,
      "files/release/basemap/b1/base.pmtiles": 118, "files/release/current": 1, "files/release/charts/a.pack": 9,
      "files/synopsis-abc.pdf": 11, "files/synopsis-abc.part": 3, "files/feeds/runtiming.json.gz": 6, "files/spots/gauge-history.json": 4,
      "files/spots/spots.json": 2, "files/.mapbox/map_data/map_data.db": 58, "files/.mapbox/tile_store/t.db": 200,
      "databases/x.db": 7, "cache/synopsis-open.pdf": 11, "code_cache/c": 9,
    }).map(([k, v]) => [k, v * B])));
    const r = (await load())();
    const A = "file:///data/data/app";
    expect(r).toEqual({
      total: blocks(A, (k) => !/^(cache|code_cache)\//.test(k)),
      regs: blocks(`${A}/files/release`, (k) => /^(r-|data\/)/.test(k)),   // (T1590) with the shared store
      tiles: blocks(`${A}/files/release/tiles`, (k) => !/\/map-assets-1\//.test(k)) - 2 * B,   // the version folder itself is not counted
      basemap: blocks(`${A}/files/release/basemap`) + 2 * B,   // and the folder itself
      pictures: blocks(`${A}/files/release/tiles`, (k) => /\/map-assets-1\//.test(k)) - 2 * B,   // the assets folder, not the version folder
      book: 12 * B,
      runTiming: 7 * B, gauges: 5 * B, mapCache: blocks(`${A}/files/.mapbox/map_data`) + 2 * B, satellite: blocks(`${A}/files/.mapbox/tile_store`) + 2 * B,
      charts: 12 * B,
    });
  });

  it("a file takes its whole blocks plus one more, an empty file one block, a folder two (what Android's User data counts)", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///data/data/app/files";
    put("file:///data/data/app", { "files/feeds/runtiming.json": 100, "files/spots/gauge-history.json": 0, "files/synopsis-a.pdf": 4097 });
    const r = (await load())();
    expect([r.runTiming, r.gauges, r.book]).toEqual([8192, 4096, 12288]);   // (T1696) the plain file an older app left, on its own
    put("file:///data/data/app", { "files/feeds/runtiming.json.gz": 5000 });
    expect((await load())().runTiming).toBe(8192 + 12288);
  });

  it("Android: the app's folder on shared storage is in the total (User data counts it), not in any named part", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///data/data/app/files";
    put("file:///data/data/app", { "files/release/r-1/core.db": 50 * B });
    put("file:///storage/emulated/0/Android/data/app", { "files/look/a.bin": 3 * B });
    const r = (await load())();
    // the data folder: three folders (6 blocks) and the file (51); the shared folder: its app folder, files and look (6) and the file (4)
    expect(r.total).toBe((57 + 10) * B);
    expect(r.regs).toBe(53 * B);
  });

  it("iPhone: Mapbox's store is in Application Support; the total leaves out tmp and Library/Caches", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///var/app/Documents";
    put("file:///var/app", {
      "Documents/release/r-1/core.db": 50, "Documents/synopsis-abc.pdf": 11,
      "Library/Application Support/.mapbox/tile_store/t.db": 90, "Library/Application Support/.mapbox/map_data/m.db": 20,
      "Library/Caches/x": 30, "Library/Preferences/p.plist": 1, "tmp/t": 40,
    });
    const r = (await load())();
    expect([r.total, r.regs, r.book, r.satellite, r.mapCache]).toEqual([50 + 11 + 90 + 20 + 1, 50, 11, 90, 20]);
  });

  it("a part that is not on the phone is 0; a size the phone cannot give is an error, said", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///data/data/app/files";
    put("file:///data/data/app", { "files/release/r-1/core.db": 50 * B });
    const r = (await load())();
    // the file, and the three folders above it up to the data folder's children: files, release, r-1 (two blocks each) and the file with its extra block
    expect([r.total, r.regs, r.tiles, r.mapCache, r.satellite, r.runTiming]).toEqual([57 * B, 53 * B, 0, 0, 0, 0]);
    unreadable.add("file:///data/data/app/files/release/r-1/core.db");
    const read = await load();
    expect(() => read()).toThrow(/the size of file:\/\/\/data\/data\/app\/files\/release\/r-1\/core.db could not be read/);
  });
});
