// (T1445 zstd spike) The web reader's decompress for pmtiles js: PMTiles tile compression 4 = zstd + the archive's
// dictionary (metadata key `zstd_dictionary`, base64). `new PMTiles(source, cache, zstdDecompress(() => pm))`.
// This file is the node proof (zlib for gzip); the browser build uses DecompressionStream for gzip.
// Two wasm decoders: ZSTD_ENGINE=bokuweb (@bokuweb/zstd-wasm, MIT, full codec, resolves from tools/node_modules in the spike
// run) or the default, our own decode-only build (zstd-wasm/tile_zstd.wasm, ZSTD_decompress_usingDDict).
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { init, createDCtx, decompressUsingDict } from "@bokuweb/zstd-wasm";
import { tileZstd } from "./zstd-wasm/tile-zstd.mjs";

export async function zstdDecompress(getPm) {
  const bok = process.env.ZSTD_ENGINE === "bokuweb";
  if (bok) await init();
  const dctx = bok ? createDCtx() : null;
  const wasm = bok ? null : readFileSync(new URL("./zstd-wasm/tile_zstd.wasm", import.meta.url));
  let tiny;
  let dict; // loaded once per archive from its metadata (read through the same decompress, gzip)
  return async (buf, compression) => {
    if (compression === 0 || compression === 1) return buf;
    if (compression === 2) { const g = gunzipSync(Buffer.from(buf)); return g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength); }
    if (compression !== 4) throw new Error(`compression ${compression} is not supported`);
    dict ??= getPm().getMetadata().then((m) => {
      if (!m.zstd_dictionary) throw new Error("zstd tiles but no zstd_dictionary in the metadata");
      return new Uint8Array(Buffer.from(m.zstd_dictionary, "base64"));
    });
    const d = await dict;
    if (bok) { const o = decompressUsingDict(dctx, new Uint8Array(buf), d); return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength); }
    tiny ??= tileZstd(wasm, d);
    const o = (await tiny).decode(new Uint8Array(buf));
    return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength);
  };
}
