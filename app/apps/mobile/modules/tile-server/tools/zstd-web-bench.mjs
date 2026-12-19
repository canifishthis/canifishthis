// (T1445 zstd spike) node decode microseconds per tile: gzip (zlib), brotli (zlib), zstd+dict (wasm, @bokuweb/zstd-wasm).
//   node zstd-web-bench.mjs <gzip.pmtiles> <brotli.pmtiles> <zstd.pmtiles> <list.txt> [passes]
import { readFileSync, openSync, readSync } from "node:fs";
import { gunzipSync, brotliDecompressSync } from "node:zlib";
import { PMTiles } from "pmtiles";
import { init, createDCtx, decompressUsingDict } from "@bokuweb/zstd-wasm";
import { tileZstd } from "./zstd-wasm/tile-zstd.mjs";

const [gz, br, zs, list, passes = "10"] = process.argv.slice(2);
const tiles = readFileSync(list, "utf8").split("\n").filter(Boolean).map((l) => l.split("/").map(Number));
async function blobs(path) {
  const fd = openSync(path, "r");
  const cap = [];
  let lo = Infinity, hi = 0;
  const source = { getKey: () => path, getBytes: async (o, n) => {
    const b = Buffer.alloc(n); const k = readSync(fd, b, 0, n, o);
    const data = b.buffer.slice(b.byteOffset, b.byteOffset + k);
    if (o >= lo && o < hi) cap.push(new Uint8Array(data)); // a tile payload: keep the compressed bytes
    return { data };
  } };
  // directories and metadata are gzip in every archive; only tile payloads are timed
  const pm = new PMTiles(source, undefined, async (b, c) => {
    if (c !== 2 || cap.reading) { const g = gunzipSync(Buffer.from(b)); return g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength); }
    const g = gunzipSync(Buffer.from(b)); return g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength);
  });
  const h = await pm.getHeader();
  lo = h.tileDataOffset; hi = h.tileDataOffset + h.tileDataLength;
  const pm2 = new PMTiles(source, undefined, async (b, c) => (c === h.tileCompression && c !== h.internalCompression ? new ArrayBuffer(0) : (() => { const g = gunzipSync(Buffer.from(b)); return g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength); })()));
  for (const [z, x, y] of tiles) { try { await pm2.getZxy(z, x, y); } catch (e) { if (h.tileCompression === h.internalCompression) throw e; } }
  return { tc: h.tileCompression, cap, meta: await pm.getMetadata() };
}
const G = await blobs(gz), B = await blobs(br), Z = await blobs(zs);
await init();
const dctx = createDCtx();
const dict = new Uint8Array(Buffer.from(Z.meta.zstd_dictionary, "base64"));
const n = tiles.length, P = Number(passes);
function time(label, arr, f) {
  let bytes = 0;
  for (const b of arr.slice(0, 200)) bytes += f(b).length; // warm
  const t0 = process.hrtime.bigint();
  for (let p = 0; p < P; p++) for (const b of arr) bytes += f(b).length;
  const us = Number(process.hrtime.bigint() - t0) / 1000 / (P * arr.length);
  console.log(`${label}: ${us.toFixed(1)} us/tile over ${arr.length} tiles x ${P}`);
}
console.log(`compressed sizes (sum of ${n} tiles): gzip ${G.cap.reduce((a, b) => a + b.length, 0)}, brotli ${B.cap.reduce((a, b) => a + b.length, 0)}, zstd ${Z.cap.reduce((a, b) => a + b.length, 0)}`);
time("gzip   (node zlib)", G.cap, (b) => gunzipSync(b));
time("brotli (node zlib)", B.cap, (b) => brotliDecompressSync(b));
const tiny = await tileZstd(readFileSync(new URL("./zstd-wasm/tile_zstd.wasm", import.meta.url)), dict);
time("zstd+dict (our wasm, DDict)", Z.cap, (b) => tiny.decode(b));
time("zstd+dict (@bokuweb wasm, usingDict)", Z.cap, (b) => decompressUsingDict(dctx, b, dict));
