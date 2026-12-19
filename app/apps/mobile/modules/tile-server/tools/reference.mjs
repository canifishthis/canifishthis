// (T1155) The JS reference for the tile-server module's PMTiles and MVT-id readers. Run by hand, never in CI (it needs
// the generated atlas, which lives under data/ and is read only here).
//   node reference.mjs sample <archive.pmtiles>            -> a z/x/y list on stdout (seeded, ~200 tiles, a few misses)
//   node reference.mjs ids <archive.pmtiles> <list.txt>    -> per tile: sha256 of the decompressed MVT + ids per layer
// The Swift and Kotlin harnesses print the same lines for the same list; the outputs are diffed byte for byte.
// The MVT walk here is written on its own with BigInt (not the ports' code) so a shared mistake cannot hide.
import { createHash } from "node:crypto";
import { openSync, readSync, readFileSync } from "node:fs";
import { PMTiles } from "pmtiles";

const [mode, archive, listFile] = process.argv.slice(2);
// pmtiles' FileSource wants a Blob; a plain fd read is all this needs
const fd = archive ? openSync(archive, "r") : -1;
const source = {
  getKey: () => archive,
  getBytes: async (offset, length) => {
    const buf = Buffer.alloc(length);
    const n = readSync(fd, buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + n) };
  },
};
// (T1445) ZSTD_WEB=1: read through the web map's own decoder (packages/map/src/web/zstd.ts, run by node's type stripping,
// with the wasm read from the site's public/ folder) instead of pmtiles' default decompress, which refuses byte 4.
let pm;
if (process.env.ZSTD_WEB) {
  const { archiveDecompress, ZSTD_WASM_FILE } = await import("../../../../../packages/map/src/web/zstd.ts");
  const wasm = readFileSync(new URL(`../../../public/${ZSTD_WASM_FILE}`, import.meta.url));
  pm = new PMTiles(source, undefined, archiveDecompress(() => pm, wasm));
} else pm = new PMTiles(source);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lonToX(lon, z) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function latToY(lat, z) {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
}

if (mode === "sample") {
  const h = await pm.getHeader();
  const rand = rng(1155);
  const out = [];
  for (let z = h.minZoom; z <= h.maxZoom; z++) {
    const x0 = lonToX(h.minLon, z), x1 = lonToX(h.maxLon, z);
    const y0 = latToY(h.maxLat, z), y1 = latToY(h.minLat, z);
    const n = z <= 8 ? 16 : 24;
    for (let i = 0; i < n; i++) {
      out.push([z, x0 + Math.floor(rand() * (x1 - x0 + 1)), y0 + Math.floor(rand() * (y1 - y0 + 1))]);
    }
  }
  // outside the zoom range, and a corner of the world: answered "none"
  out.push([h.minZoom - 1, 1, 1], [h.maxZoom + 1, 5, 5], [h.minZoom, 0, 0], [h.maxZoom, 0, 0]);
  for (const l of new Set(out.map(([z, x, y]) => `${z}/${x}/${y}`))) console.log(l);
} else if (mode === "ids") {
  for (const line of readFileSync(listFile, "utf8").split("\n").filter(Boolean)) {
    const [z, x, y] = line.split("/").map(Number);
    const r = await pm.getZxy(z, x, y);
    if (!r) {
      console.log(`${line}\tnone`);
      continue;
    }
    const b = new Uint8Array(r.data);
    console.log(`${line}\t${createHash("sha256").update(b).digest("hex")}\t${describe(b)}`);
  }
} else {
  console.error("usage: reference.mjs sample|ids <archive> [list]");
  process.exit(2);
}

function describe(b) {
  const layers = new Map();
  walk(b, 0, b.length, (f, wire, v, s, e) => {
    if (f !== 3 || wire !== 2) return;
    let name = null;
    const ids = [];
    walk(b, s, e, (f2, w2, v2, s2, e2) => {
      if (f2 === 1 && w2 === 2) name = Buffer.from(b.subarray(s2, e2)).toString("utf8");
      if (f2 === 2 && w2 === 2) {
        walk(b, s2, e2, (f3, w3, v3) => {
          if (f3 === 1 && w3 === 0) ids.push(v3);
        });
      }
    });
    if (name !== null && ids.length) layers.set(name, (layers.get(name) ?? []).concat(ids));
  });
  return [...layers.keys()].sort().map((n) => {
    const ids = layers.get(n);
    const big = ids.some((i) => i > 2n ** 53n);
    const h = createHash("sha256").update(ids.join(",")).digest("hex").slice(0, 16);
    return `${n}:${ids.length}:${big ? "BIG" : h}`;
  }).join(";");
}

// calls cb(field, wire, value (BigInt for varint), start, end) for each field in b[s..e)
function walk(b, s, e, cb) {
  let p = s;
  const varint = () => {
    let r = 0n, sh = 0n;
    for (;;) {
      const c = b[p++];
      r |= BigInt(c & 0x7f) << sh;
      if (c < 0x80) return r;
      sh += 7n;
    }
  };
  while (p < e) {
    const key = Number(varint());
    const f = key >>> 3, w = key & 7;
    if (w === 0) cb(f, w, varint(), 0, 0);
    else if (w === 1) { cb(f, w, 0n, p, p + 8); p += 8; }
    else if (w === 5) { cb(f, w, 0n, p, p + 4); p += 4; }
    else if (w === 2) { const n = Number(varint()); cb(f, w, 0n, p, p + n); p += n; }
    else throw new Error(`wire ${w}`);
  }
}
