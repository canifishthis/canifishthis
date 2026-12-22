/**
 * (T1445) THE WEB READS ZSTD TILES with the archive's own dictionary, and REFUSES an archive it cannot read. The five
 * fixtures (apps/mobile/modules/tile-server/tools/fixtures, made by make-zstd-fixtures.py from the live atlas) hold the same 14
 * tiles: gzip (the reference), zstd with its dictionary, and three broken zstd archives. The phones read the same files
 * (`tools/zstd-check.sh`): the byte-for-byte answers there are this test's answers.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PMTiles, Protocol } from "pmtiles";
import { atlasTrace, setArchiveDecompress } from "../packages/map/src/trace-geometry";
import { serverArchive } from "../packages/map/src/native/serverTiles";
import { ArchiveTable, ZSTD_WASM_FILE, archiveDecompress, dictionaryDecoder, openArchive, tileZstd, zstdWasmUrl } from "../packages/map/src/web/zstd";

const FIX = new URL("../apps/mobile/modules/tile-server/tools/fixtures/", import.meta.url);
const PUBLIC = new URL("../apps/mobile/public/", import.meta.url);
const file = (name: string) => new Uint8Array(readFileSync(new URL(name, FIX)));
const WASM = new Uint8Array(readFileSync(new URL(ZSTD_WASM_FILE, PUBLIC)));
const LIST = readFileSync(new URL("mini.list", FIX), "utf8").trim().split("\n").map((l) => l.split("/").map(Number) as [number, number, number]);
const TILES = LIST.slice(0, 14);

/** an archive held in memory, read by byte range like the browser reads one (key = its name) */
function memory(name: string): { getKey(): string; getBytes(o: number, l: number): Promise<{ data: ArrayBuffer }> } {
  const b = file(name);
  return { getKey: () => name, getBytes: async (o, l) => ({ data: b.slice(o, o + l).buffer }) };
}
const zstdArchive = (name: string, wasm: BufferSource = WASM) => {
  const made: { pm?: PMTiles } = {};
  made.pm = new PMTiles(memory(name), undefined, archiveDecompress(() => made.pm as PMTiles, wasm));
  return made.pm;
};

afterEach(() => { vi.unstubAllGlobals(); });

describe("the zstd decoder file", () => {
  it("is named by its own content hash, so a rebuilt decoder is never paired with a cached older one", () => {
    expect(createHash("sha256").update(WASM).digest("hex").slice(0, 8)).toBe(ZSTD_WASM_FILE.slice("tile-zstd-".length, -".wasm".length));
    expect(zstdWasmUrl()).toBe(`/${ZSTD_WASM_FILE}`);
  });
});

describe("a zstd archive", () => {
  it("gives every tile byte for byte what the gzip archive of the same tiles gives, and none for a missing tile", async () => {
    const gz = new PMTiles(memory("mini-gzip.pmtiles"));
    const zs = zstdArchive("mini-zstd.pmtiles");
    expect((await zs.getHeader()).tileCompression).toBe(4);
    for (const [z, x, y] of TILES) {
      const want = await gz.getZxy(z, x, y);
      const got = await zs.getZxy(z, x, y);
      expect(want, `${z}/${x}/${y} is in the reference`).toBeTruthy();
      expect(Buffer.from(got!.data).equals(Buffer.from(want!.data)), `${z}/${x}/${y}`).toBe(true);
    }
    expect(await zs.getZxy(13, 1, 1)).toBeUndefined();
  });

  it("is refused by name when it holds no dictionary", async () => {
    await expect(zstdArchive("mini-zstd-nodict.pmtiles").getZxy(...TILES[0]!)).rejects.toThrow("zstd tiles but no zstd_dictionary in the archive's metadata");
  });

  it("is refused by name when its dictionary id is not the one the metadata names", async () => {
    await expect(zstdArchive("mini-zstd-wrongid.pmtiles").getZxy(...TILES[0]!)).rejects.toThrow(/zstd_dictionary_id \d+ is not the dictionary's id \d+/);
  });

  it("is refused by name when its dictionary is not the one its tiles were made with", async () => {
    await expect(zstdArchive("mini-zstd-otherdict.pmtiles").getZxy(...TILES[0]!))
      .rejects.toThrow("not valid zstd data for this archive's dictionary (Dictionary mismatch: the tile was made with another dictionary)");
  });

  it("is refused when the decoder file did not load, naming the file and the status", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    vi.resetModules();
    const fresh = await import("../packages/map/src/web/zstd");   // a fresh page: the compiled module is remembered per module
    const made: { pm?: PMTiles } = {};
    made.pm = new PMTiles(memory("mini-zstd.pmtiles"), undefined, fresh.archiveDecompress(() => made.pm as PMTiles));
    await expect(made.pm.getZxy(...TILES[0]!)).rejects.toThrow(`the zstd decoder /${ZSTD_WASM_FILE} did not load (HTTP 404)`);
  });

  it("refuses a compression it has no reader for, as the library does, never an empty tile", async () => {
    const d = archiveDecompress(() => zstdArchive("mini-zstd.pmtiles"));
    await expect(d(new ArrayBuffer(4), 3)).rejects.toThrow("Compression method not supported");
  });
});

describe("the decoder on its own", () => {
  it("refuses a dictionary whose id differs from the metadata's, and a metadata with none", async () => {
    const meta = await zstdArchive("mini-zstd.pmtiles").getMetadata() as Record<string, unknown>;
    await expect(dictionaryDecoder({ ...meta, zstd_dictionary_id: 1 }, WASM)).rejects.toThrow("zstd_dictionary_id 1 is not the dictionary's id");
    await expect(dictionaryDecoder({ ...meta, zstd_dictionary: "" }, WASM)).rejects.toThrow("no zstd_dictionary");
    const z = await dictionaryDecoder(meta, WASM);
    expect(z.dictId).toBe(meta.zstd_dictionary_id);
  });

  it("refuses garbage as a tile, by name", async () => {
    const meta = await zstdArchive("mini-zstd.pmtiles").getMetadata() as Record<string, unknown>;
    const z = await tileZstd(WASM, Uint8Array.from(atob(meta.zstd_dictionary as string), (c) => c.charCodeAt(0)));
    expect(() => z.decode(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(/^(not valid zstd data|zstd tile has no usable content size)/);
    expect(z.decode(new Uint8Array(0)).length).toBe(0);
  });
});

/** the site as the browser sees it: the archive by byte range at one address, the decoder at the site's root */
function stubSite(name: string) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: { headers?: Headers }) => {
    asked.push(String(url));
    if (String(url) === zstdWasmUrl()) return new Response(WASM, { status: 200 });
    const m = /bytes=(\d+)-(\d+)/.exec(init?.headers?.get("range") ?? "");
    const b = file(name);
    const [a, e] = m ? [Number(m[1]), Number(m[2])] : [0, b.length - 1];
    return new Response(b.slice(a, e + 1), { status: 206, headers: { "Content-Length": String(e + 1 - a) } });
  });
  return asked;
}

describe("the protocol the map registers", () => {
  it("draws a zstd archive's tile through `pmtiles://`, opening it with the dictionary reader and fetching the decoder once", async () => {
    const asked = stubSite("mini-zstd.pmtiles");
    const p = new Protocol();
    p.tiles = new ArchiveTable();
    const [z, x, y] = TILES[3]!;
    const url = `pmtiles://https://tiles.example/mini-zstd.pmtiles/${z}/${x}/${y}`;
    const got = await p.tile({ url, type: "arrayBuffer" } as never, new AbortController() as never) as unknown as { data: Uint8Array };
    const want = await new PMTiles(memory("mini-gzip.pmtiles")).getZxy(z, x, y);
    expect(Buffer.from(got.data).equals(Buffer.from(want!.data))).toBe(true);
    await p.tile({ url: `pmtiles://https://tiles.example/mini-zstd.pmtiles/${TILES[5]!.join("/")}`, type: "arrayBuffer" } as never, new AbortController() as never);
    expect(asked.filter((u) => u === zstdWasmUrl())).toHaveLength(1);
  });

  it("opens each archive once and with its own reader", () => {
    const t = new ArchiveTable();
    expect(t.get("https://a.example/a.pmtiles")).toBe(t.get("https://a.example/a.pmtiles"));
    expect(t.get("https://a.example/a.pmtiles")).not.toBe(t.get("https://b.example/b.pmtiles"));
    expect(openArchive("https://c.example/c.pmtiles")).toBeInstanceOf(PMTiles);
  });
});

/** (T1680) `stubSite` with the n-th request for one thing lost: what a dropped signal does */
function stubLossy(name: string, lose: (url: string, range: string, nth: number) => boolean) {
  stubSite(name);
  const good = globalThis.fetch;
  const seen = new Map<string, number>();
  vi.stubGlobal("fetch", async (url: string, init?: { headers?: Headers }) => {
    const range = init?.headers?.get("range") ?? "";
    const nth = (seen.get(`${url} ${range}`) ?? 0) + 1;
    seen.set(`${url} ${range}`, nth);
    if (lose(String(url), range, nth)) throw new TypeError("Failed to fetch");
    return good(url, init as RequestInit);
  });
}

describe("(T1680) an archive that lost one request", () => {
  const address = "https://tiles.example/mini-zstd.pmtiles";
  const good = async () => new Uint8Array((await new PMTiles(memory("mini-gzip.pmtiles")).getZxy(...TILES[3]!))!.data);
  it("its first read: the next tile reads it again (fails with pmtiles' own cache, which keeps the failed promise)", async () => {
    stubLossy("mini-zstd.pmtiles", (u, r, n) => u === address && r.startsWith("bytes=0-") && n === 1);
    const pm = new ArchiveTable().get(address);
    await expect(pm.getZxy(...TILES[3]!)).rejects.toThrow("Failed to fetch");
    expect(Buffer.from((await pm.getZxy(...TILES[3]!))!.data).equals(Buffer.from(await good()))).toBe(true);
  });

  it("its metadata, which holds the dictionary: the next tile reads it again (fails when `decoder` keeps a failed promise)", async () => {
    const h = await new PMTiles(memory("mini-zstd.pmtiles")).getHeader();
    stubLossy("mini-zstd.pmtiles", (u, r, n) => u === address && r.startsWith(`bytes=${h.jsonMetadataOffset}-`) && n === 1);
    const pm = new ArchiveTable().get(address);
    await expect(pm.getZxy(...TILES[3]!)).rejects.toThrow("Failed to fetch");
    expect(Buffer.from((await pm.getZxy(...TILES[3]!))!.data).equals(Buffer.from(await good()))).toBe(true);
  });

  it("the decoder file: the next tile asks for it again (fails when `compiled` keeps a failed promise)", async () => {
    stubLossy("mini-zstd.pmtiles", (u, _r, n) => u === zstdWasmUrl() && n === 1);
    vi.resetModules();
    const fresh = await import("../packages/map/src/web/zstd");
    const pm = new fresh.ArchiveTable().get(address);
    await expect(pm.getZxy(...TILES[3]!)).rejects.toThrow("Failed to fetch");
    expect(Buffer.from((await pm.getZxy(...TILES[3]!))!.data).equals(Buffer.from(await good()))).toBe(true);
  });
});

describe("the overlays' own reads of the atlas (trace-geometry.ts)", () => {
  it("refuse a zstd archive by name where nothing set the reader, and read it where the web did", async () => {
    stubSite("mini-zstd.pmtiles");
    const [z, x, y] = TILES[2]!;
    await expect(atlasTrace("https://t.example/unset/mini-zstd.pmtiles").src.tile(z, x, y)).rejects.toThrow("Compression method not supported");
    setArchiveDecompress(archiveDecompress);
    const got = await atlasTrace("https://t.example/set/mini-zstd.pmtiles").src.tile(z, x, y);
    const want = await new PMTiles(memory("mini-gzip.pmtiles")).getZxy(z, x, y);
    expect(Buffer.from(got!).equals(Buffer.from(want!.data))).toBe(true);
  });
});

/**
 * (T1445) THE PHONE'S JS READS A BYTE-4 ARCHIVE THROUGH ITS TILE SERVER. The phone's overlays (route lines, info marks,
 * corridor ground and lines) ask `serverArchive` (native/serverTiles.ts) for DECODED tiles over loopback HTTP. The server
 * here stands in for the native one: it decodes with the web's reader (the two native decoders are pinned byte for byte
 * by tools/zstd-check.sh), answers 204 for a tile the archive lacks, and records every url it was asked.
 */
describe("the phone's overlay reads through the tile server (native/serverTiles.ts)", () => {
  const BASE = "http://127.0.0.1:8123";
  /** a tile server over the named archives; `fail` makes it answer that status for every tile */
  function tileServerOver(archives: Record<string, PMTiles>, fail?: number) {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (input: string) => {
      const url = String(input);
      asked.push(url);
      const j = /^http:\/\/127\.0\.0\.1:8123\/([^/]+)\.json$/.exec(url);
      if (j) return new Response(JSON.stringify({ tiles: [`${BASE}/t/${j[1]}/{z}/{x}/{y}.pbf`], maxzoom: 12 }), { status: 200 });
      const t = /\/t\/([^/]+)\/(\d+)\/(\d+)\/(\d+)\.pbf\?quiet=1$/.exec(url);
      if (!t) return new Response("", { status: 404 });
      if (fail) return new Response("", { status: fail });
      const got = await archives[decodeURIComponent(t[1]!)]!.getZxy(Number(t[2]), Number(t[3]), Number(t[4]));
      return got ? new Response(got.data, { status: 200 }) : new Response(null, { status: 204 });
    });
    return asked;
  }
  const both = () => ({ "file:///d/gz.pmtiles": new PMTiles(memory("mini-gzip.pmtiles")), "file:///d/zs.pmtiles": zstdArchive("mini-zstd.pmtiles") });

  it("gives every tile of a zstd archive exactly what the gzip archive gives, a miss as null", async () => {
    tileServerOver(both());
    const gz = serverArchive("file:///d/gz.pmtiles");
    const zs = serverArchive("file:///d/zs.pmtiles");
    for (const [z, x, y] of TILES) {
      const want = await gz.tile(z, x, y);
      expect(want, `${z}/${x}/${y} is in the reference`).toBeTruthy();
      expect(Buffer.from((await zs.tile(z, x, y))!).equals(Buffer.from(want!)), `${z}/${x}/${y}`).toBe(true);
    }
    expect([await zs.tile(13, 1, 1), await zs.maxZoom()]).toEqual([null, 12]);
  });

  it("asks quietly, so the map's colouring never hears of an overlay read", async () => {
    const asked = tileServerOver(both());
    await serverArchive("file:///d/zs.pmtiles").tile(...TILES[0]!);
    expect(asked.filter((u) => u.includes("/t/"))).toEqual([`${BASE}/t/${encodeURIComponent("file:///d/zs.pmtiles")}/${TILES[0]!.join("/")}.pbf?quiet=1`]);
  });

  it("reads the TileJSON once for all of an archive's tiles", async () => {
    const asked = tileServerOver(both());
    const zs = serverArchive("file:///d/zs.pmtiles");
    await zs.tile(...TILES[0]!); await zs.tile(...TILES[1]!); await zs.maxZoom();
    expect(asked.filter((u) => u.endsWith(".json"))).toHaveLength(1);
  });

  it("throws, naming the tile, the archive and the status, when the server answers an error (never an empty tile)", async () => {
    tileServerOver(both(), 500);
    await expect(serverArchive("file:///d/zs.pmtiles").tile(...TILES[0]!))
      .rejects.toThrow(`tile server: tile ${TILES[0]!.join("/")} of file:///d/zs.pmtiles answered 500`);
  });

  it("forgets the TileJSON when a tile read cannot reach the server or is refused, and asks it again", async () => {
    for (const how of ["network", 404, 403, 401] as const) {
      let fail = true;
      const base = tileServerOver(both());
      const good = globalThis.fetch;
      vi.stubGlobal("fetch", async (u: string) => {
        if (fail && String(u).includes("/t/")) { if (how === "network") throw new TypeError("Network request failed"); return new Response("", { status: how }); }
        return good(u);
      });
      const a = serverArchive("file:///d/zs.pmtiles");
      await expect(a.tile(...TILES[0]!)).rejects.toThrow();
      fail = false;
      expect(await a.tile(...TILES[0]!), String(how)).toBeTruthy();
      expect(base.filter((u) => u.endsWith(".json")).length, `${how}: the TileJSON was read again`).toBe(2);
    }
  });

  it("throws when the TileJSON cannot be read, and tries again on the next read", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    const a = serverArchive("file:///d/zs.pmtiles");
    await expect(a.tile(...TILES[0]!)).rejects.toThrow("answered 503");
    tileServerOver(both());
    expect(await a.tile(...TILES[0]!)).toBeTruthy();
  });
});

describe("(T1445 review) the web overlays read zstd however late the reader is registered", () => {
  it("an archive opened BEFORE the reader was set still reads zstd once it is set, and refuses before", async () => {
    stubSite("mini-zstd.pmtiles");
    const [z, x, y] = TILES[1]!;
    setArchiveDecompress(undefined);
    const src = atlasTrace("https://t.example/late/mini-zstd.pmtiles").src;   // made first
    await expect(src.tile(z, x, y)).rejects.toThrow("Compression method not supported");
    setArchiveDecompress(archiveDecompress);                                   // registered later
    const got = await src.tile(z, x, y);
    const want = await new PMTiles(memory("mini-gzip.pmtiles")).getZxy(z, x, y);
    expect(Buffer.from(got!).equals(Buffer.from(want!.data))).toBe(true);
  });
});

describe("(T1445 review) the web refuses a zstd tile that claims an absurd size", () => {
  it("names the size and the limit", async () => {
    const meta = await zstdArchive("mini-zstd.pmtiles").getMetadata() as Record<string, unknown>;
    const z = await dictionaryDecoder(meta, WASM);
    // a frame header: magic, descriptor 0xE0 (single segment, 8-byte size), content size 2^29
    const frame = new Uint8Array([0x28, 0xb5, 0x2f, 0xfd, 0xe0, 0, 0, 0, 0x20, 0, 0, 0, 0, 0]);
    expect(() => z.decode(frame)).toThrow("zstd tile claims 536870912 bytes decoded, over the 268435456 limit");
  });
});
