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
    get size() { return disk.get(this.uri) ?? 0; }
  }
  return { Directory, File, Paths: { get document() { return DOC.uri; } } };
});

const put = (root: string, files: Record<string, number>) => { for (const [k, v] of Object.entries(files)) disk.set(`${root}/${k}`, v); };
const load = async () => (await import("./storage.native")).readPhoneStorage!;

describe("(T1582) the phone's storage, read from its folders", () => {
  it("Android: every part from its own folder; the total leaves out cache and code_cache", async () => {
    disk.clear(); unreadable.clear(); DOC.uri = "file:///data/data/app/files";
    put("file:///data/data/app", {
      "files/release/r-1/core.db": 50, "files/release/r-0/core.db": 5,
      "files/release/tiles/v1/atlas.pmtiles": 144, "files/release/tiles/v1/mask.bin": 1, "files/release/tiles/v1/map-assets-1/a.pbf": 17,
      "files/release/basemap/b1/base.pmtiles": 118, "files/release/current": 1,
      "files/synopsis-abc.pdf": 11, "files/synopsis-abc.part": 3, "files/feeds/runtiming.json": 6, "files/spots/gauge-history.json": 4,
      "files/spots/spots.json": 2, "files/.mapbox/map_data/map_data.db": 58, "files/.mapbox/tile_store/t.db": 200,
      "databases/x.db": 7, "cache/synopsis-open.pdf": 11, "code_cache/c": 9,
    });
    const r = (await load())();
    expect(r).toEqual({ total: 50 + 5 + 144 + 1 + 17 + 118 + 1 + 11 + 3 + 6 + 4 + 2 + 58 + 200 + 7, regs: 55, tiles: 145, basemap: 118,
                        pictures: 17, book: 11, runTiming: 6, gauges: 4, mapCache: 58, satellite: 200 });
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
    put("file:///data/data/app", { "files/release/r-1/core.db": 50 });
    const r = (await load())();
    expect([r.total, r.regs, r.tiles, r.mapCache, r.satellite, r.runTiming]).toEqual([50, 50, 0, 0, 0, 0]);
    unreadable.add("file:///data/data/app/files/release/r-1");
    const read = await load();
    expect(() => read()).toThrow(/the size of file:\/\/\/data\/data\/app\/files\/release\/r-1 could not be read/);
  });
});
