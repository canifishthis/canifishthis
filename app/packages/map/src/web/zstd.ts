/**
 * (T1445) THE WEB MAP READS ZSTD TILES. PMTiles tile compression 4 = zstd with the ARCHIVE'S trained dictionary, the
 * dictionary travelling in the archive's own JSON metadata (`zstd_dictionary`, base64; `zstd_dictionary_id`). pmtiles js
 * reads byte 4 only through a `decompress` it is given, and its `Protocol` builds each archive itself with the default one,
 * so `registerPMTiles` (ready.ts) swaps the protocol's archive table for `ArchiveTable`, which opens every archive with
 * `archiveDecompress` below.
 *
 * THE DECODER IS OUR OWN: zstd 1.5.7's decompressor alone (55 KB wasm, 19 KB gzipped), built from
 * `modules/tile-server/tools/zstd-wasm/` and served from this site's root (`apps/mobile/public/`, `ZSTD_WASM_FILE`):
 * never a CDN, never a third party. The wasm is fetched only when an archive says byte 4, so a site on gzip tiles never asks.
 * One wasm instance per archive (it holds that archive's dictionary); a decode runs start to finish with no await between
 * writing the tile and reading the result, so two tiles never share its memory at once.
 *
 * A byte-4 archive that cannot be read is REFUSED, never drawn empty (W46): no dictionary in the metadata, a dictionary
 * whose id is not the one the metadata names, a wasm that did not load, and a tile the dictionary cannot decode (zstd's frame
 * header carries the dictionary id, so another dictionary is refused, not decoded to garbage) all throw an Error naming the
 * cause; GL reports it on the map's `error` event like any tile failure. Needs wasm bulk-memory (Chrome 75, Firefox 79,
 * Safari 15), which GL 6's own floor already exceeds. Parity with the phones: `modules/tile-server/tools/zstd-check.sh`.
 */
import { PMTiles, type DecompressFunc } from "pmtiles";
import { openPMTiles } from "../archive-source";

/** The decoder's file in `apps/mobile/public/`, named by the first 8 hex of its sha256 (`zstd-wasm/build.sh`; a test checks it). */
export const ZSTD_WASM_FILE = "tile-zstd-e8c22f8b.wasm";
export const zstdWasmUrl = (): string => `/${ZSTD_WASM_FILE}`;

/** What `tile_zstd.c` exports. `long` is i32 on wasm32: a negative size is an error. */
interface Exports {
  memory: WebAssembly.Memory;
  reserve(n: number): number;
  init_dict(dict: number, len: number): number;
  content_size(src: number, n: number): number;
  decode(dst: number, cap: number, src: number, n: number): number;
}

/** zstd's own error codes (`zstd_errors.h`) for the causes a person can act on; any other is shown by number. */
const ZSTD_ERROR: Record<number, string> = {
  10: "not a zstd frame", 20: "corrupt data", 22: "checksum wrong", 30: "the dictionary is corrupt",
  32: "Dictionary mismatch: the tile was made with another dictionary",
};

/** The largest decoded tile read, as on the phones (`1 << 28`). */
export const MAX_TILE_BYTES = 1 << 28;

/** One archive's decoder: its dictionary loaded into a fresh wasm instance. */
export interface TileZstd {
  /** the dictionary's id as zstd reads it from the dictionary itself */
  readonly dictId: number;
  decode(src: Uint8Array): Uint8Array;
}

let compiled: Promise<WebAssembly.Module> | null = null;
/**
 * The module, compiled once a page; the bytes are fetched from our own origin. A failed load is loud on the tiles that
 * waited for it and is then forgotten (T1680): the next tile asks for the file again.
 */
function wasmModule(): Promise<WebAssembly.Module> {
  compiled ??= (async () => {
    const url = zstdWasmUrl();
    const r = await fetch(url);
    if (!r.ok) throw new Error(`the zstd decoder ${url} did not load (HTTP ${r.status}): this map's tiles are zstd and cannot be read`);
    return WebAssembly.compile(await r.arrayBuffer());
  })().catch((e: unknown) => { compiled = null; throw e; });
  return compiled;
}

/** A decoder for one dictionary. `wasm` is the module's bytes or a compiled module (a test hands the file it read). */
export async function tileZstd(wasm: BufferSource | WebAssembly.Module, dict: Uint8Array): Promise<TileZstd> {
  const instance = wasm instanceof WebAssembly.Module ? await WebAssembly.instantiate(wasm, {}) : (await WebAssembly.instantiate(wasm, {})).instance;
  const x = instance.exports as unknown as Exports;
  const heap = () => new Uint8Array(x.memory.buffer);   // memory.grow detaches the old buffer: take it fresh each use
  const dp = x.reserve(dict.length);
  if (!dp) throw new Error("zstd wasm: out of memory for the dictionary");
  heap().set(dict, dp);
  const id = x.init_dict(dp, dict.length);
  if (id < 0) throw new Error(`zstd wasm: the dictionary was refused (code ${id})`);
  let ip = 0, ic = 0, op = 0, oc = 0;
  return {
    dictId: id >>> 0,
    decode(src) {
      if (src.length === 0) return src;
      if (src.length > ic) {
        ic = Math.max(src.length, ic * 2);
        ip = x.reserve(ic);
        if (!ip) throw new Error("zstd wasm: out of memory");
      }
      heap().set(src, ip);
      const n = x.content_size(ip, src.length);
      if (n < 0) throw new Error("zstd tile has no usable content size");
      // the phones refuse the same (2^28): a corrupt size field must not make the page ask for gigabytes
      if (n > MAX_TILE_BYTES) throw new Error(`zstd tile claims ${n} bytes decoded, over the ${MAX_TILE_BYTES} limit`);
      if (n > oc) {
        oc = Math.max(n, oc * 2);
        op = x.reserve(oc);
        if (!op) throw new Error("zstd wasm: out of memory");
      }
      const r = x.decode(op, n, ip, src.length);
      if (r < 0) throw new Error(`not valid zstd data for this archive's dictionary (${ZSTD_ERROR[-r] ?? `zstd error code ${-r}`})`);
      return heap().slice(op, op + r);
    },
  };
}

/** Standard base64 to bytes (the browser's `atob`, which throws on any other character). */
function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** pmtiles' own gzip / none handling, reached through a throwaway archive: its `decompress` is the library's default. */
const libraryDefault = (): DecompressFunc => new PMTiles("about:blank").decompress as DecompressFunc;

/** The decoder an archive's metadata names: the dictionary read, checked against its id, loaded. Throws naming the cause. */
export async function dictionaryDecoder(meta: Record<string, unknown>, wasm: Promise<WebAssembly.Module> | BufferSource = wasmModule()): Promise<TileZstd> {
  const b64 = meta.zstd_dictionary;
  if (typeof b64 !== "string" || b64 === "") throw new Error("zstd tiles but no zstd_dictionary in the archive's metadata");
  const z = await tileZstd(await wasm, fromBase64(b64));
  const named = meta.zstd_dictionary_id;
  if (named !== undefined && named !== z.dictId) throw new Error(`zstd_dictionary_id ${String(named)} is not the dictionary's id ${z.dictId}`);
  return z;
}

/**
 * `decompress` for ONE archive: none and gzip as the library does, zstd with this archive's dictionary, anything else
 * refused by name. `pm` is the archive itself: its metadata (read through gzip, so never through this function's byte 4)
 * holds the dictionary, read once on the first zstd tile; a read that failed is forgotten (T1680), so the next tile tries again.
 */
export function archiveDecompress(pm: () => PMTiles, wasm?: Promise<WebAssembly.Module> | BufferSource): DecompressFunc {
  const base = libraryDefault();
  let decoder: Promise<TileZstd> | null = null;
  return async (buf, compression) => {
    if (compression !== 4) return base(buf, compression);
    decoder ??= pm().getMetadata().then((m: unknown) => dictionaryDecoder(m as Record<string, unknown>, wasm))
      .catch((e: unknown) => { decoder = null; throw e; });
    const o = (await decoder).decode(new Uint8Array(buf));
    return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer;
  };
}

/** One archive opened the way the web reads every archive: with `archiveDecompress`, over `openPMTiles`' reads. */
export function openArchive(address: string, wasm?: Promise<WebAssembly.Module> | BufferSource): PMTiles {
  const made: { pm?: PMTiles } = {};
  made.pm = openPMTiles(address, archiveDecompress(() => made.pm as PMTiles, wasm));
  return made.pm;
}

/**
 * The protocol's table of opened archives, by address. pmtiles' `Protocol` looks an archive up here and, when it is
 * missing, opens it with the library's default `decompress` (which refuses byte 4); this table opens it with ours instead,
 * so a zstd archive needs no registration by address. `protocol.tiles = new ArchiveTable()`.
 */
export class ArchiveTable extends Map<string, PMTiles> {
  override get(address: string): PMTiles {
    let p = super.get(address);
    if (!p) { p = openArchive(address); this.set(address, p); }
    return p;
  }
}
