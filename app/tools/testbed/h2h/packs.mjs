// (T1155 Work 3) THE 750-PACK BUDGET OF A CORRIDOR: Mapbox groups offline tiles into tile packs by zoom band (0-5, 6-10,
// 11-14, 15-16; a pack is one tile of the band's first zoom, Mapbox's offline concepts page), and a device may hold 750
// unique packs. An estimate only (no download: the app has no corridor download). For the Dean corridor and max zooms 12-16: packs per band and in all.
import fs from 'node:fs';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const cor = JSON.parse(fs.readFileSync(path.join(HERE, 'corridor.json'), 'utf8'));
const BANDS = [[0, 5], [6, 10], [11, 14], [15, 16]];
const tx = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const ty = (lat, z) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z); };
/** Boxes along the corridor line: every segKm of river, its bounding box widened by bufM. [w, s, e, n] */
function corridorBoxes(line, segKm, bufM) {
  const R = 6371e3, rad = (x) => (x * Math.PI) / 180;
  const dist = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin(rad(b[1] - a[1]) / 2) ** 2
    + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2));
  const boxes = [];
  let cur = [line[0]], run = 0;
  for (let i = 1; i < line.length; i++) {
    cur.push(line[i]); run += dist(line[i - 1], line[i]);
    if (run >= segKm * 1000 || i === line.length - 1) { boxes.push(cur); cur = [line[i]]; run = 0; }
  }
  return boxes.map((pts) => {
    const lat = pts[0][1], dLat = bufM / 111_320, dLon = bufM / (111_320 * Math.cos(rad(lat)));
    const r = (v) => Math.round(v * 1e5) / 1e5;
    return [r(Math.min(...pts.map((p) => p[0])) - dLon), r(Math.min(...pts.map((p) => p[1])) - dLat),
            r(Math.max(...pts.map((p) => p[0])) + dLon), r(Math.max(...pts.map((p) => p[1])) + dLat)];
  });
}
const boxes = corridorBoxes(cor.line, Number(process.env.H2H_SEG_KM ?? 4), Number(process.env.H2H_BUF_M ?? 500));
const out = [];
for (const z1 of [12, 13, 14, 15, 16]) {
  const per = {};
  let total = 0, tiles = 0;
  for (const [a, b] of BANDS) {
    if (a > z1) continue;
    const s = new Set();
    for (const [w, so, e, n] of boxes) for (let x = tx(w, a); x <= tx(e, a); x++) for (let y = ty(n, a); y <= ty(so, a); y++) s.add(`${x}/${y}`);
    per[`${a}-${b}`] = s.size; total += s.size;
  }
  for (let z = 0; z <= z1; z++) {
    const s = new Set();
    for (const [w, so, e, n] of boxes) for (let x = tx(w, z); x <= tx(e, z); x++) for (let y = ty(n, z); y <= ty(so, z); y++) s.add(`${x}/${y}`);
    tiles += s.size;
  }
  out.push({ maxZoom: z1, packs: total, perBand: per, tiles, corridorsIn750: Math.floor(750 / total) });
}
console.log(JSON.stringify({ river: cor.name, km: cor.km, boxes: boxes.length, rows: out }, null, 1));
