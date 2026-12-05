// (T1424) WHERE A SPOT'S PIN IS IN A SCREENSHOT, for the pin-tap scenarios (Android and iPhone): host side, no app hook.
import { readPng } from './png.mjs';

/**
 * The pin's centre in points of a screenshot `widthPt` wide: its solid centre (a near-black square about 4 pt wide) with a lighter frame touching all four
 * sides; a letter's stroke is thinner and a button's edge has no light frame all round.
 */
export function findPin(file, widthPt) {
  const img = readPng(file);
  const k = img.w / widthPt;
  const lum = (x, y) => { const i = (y * img.w + x) * img.ch; return (img.px[i] + img.px[i + 1] + img.px[i + 2]) / 3; };
  const N = Math.round(2.4 * k), G = Math.round(0.8 * k), c = N >> 1;
  const dark = (x, y) => lum(x, y) < 50;
  const found = [];
  for (let y = Math.round(img.h * 0.12); y < img.h * 0.85; y++)
    for (let x = G; x < img.w - 4 * N; x++) {
      let all = true;
      for (let dy = 0; dy < N && all; dy += 2) for (let dx = 0; dx < N && all; dx += 2) all = dark(x + dx, y + dy);
      if (!all) continue;
      // grow the dark square to its edges, then its frame must be lighter just beyond all four sides
      let x1 = x + N, y1 = y + N, x0 = x, y0 = y;
      while (x1 - x0 < 8 * k && dark(x1, y + c)) x1++;
      while (y1 - y0 < 8 * k && dark(x + c, y1)) y1++;
      while (x0 > 0 && x - x0 < 8 * k && dark(x0 - 1, y + c)) x0--;
      while (y0 > 0 && y - y0 < 8 * k && dark(x + c, y0 - 1)) y0--;
      const mx = (x0 + x1) >> 1, my = (y0 + y1) >> 1;
      const w = x1 - x0, h = y1 - y0;
      if (w > 8 * k || h > 8 * k || Math.abs(w - h) > 0.3 * Math.max(w, h)) continue;     // a bar or a block, not a square
      let dk = 0, n = 0;
      for (let yy = y0; yy < y1; yy += 2) for (let xx = x0; xx < x1; xx += 2) { n++; if (dark(xx, yy)) dk++; }
      if (dk < 0.95 * n) continue;                                                       // a solid square
      if (lum(x0 - G, my) > 90 && lum(x1 + G, my) > 90 && lum(mx, y0 - G) > 90 && lum(mx, y1 + G) > 90)
        found.push([mx, my]);
    }
  // chrome (a button's corner, a letter) can pass the same test: the pin nearest the middle of the screen is the one
  found.sort((a, b) => Math.hypot(a[0] - img.w / 2, a[1] - img.h * 0.45) - Math.hypot(b[0] - img.w / 2, b[1] - img.h * 0.45));
  return found.length ? [Math.round(found[0][0] / k), Math.round(found[0][1] / k)] : null;
}

/**
 * A spot's PARKING P, or a group's count, in a screenshot `widthPt` wide: a 14 pt mark of the spot colour carrying a light
 * letter (so mostly dark, never solid), with the ground-coloured frame round it. Points that lie within `near` pt of one in
 * `avoid` (the pin itself) are left out; of the rest, the one nearest the middle of the screen. Null when none.
 */
export function findFace(file, widthPt, { avoid = [], near = 12, size = 12, light = false } = {}) {
  const img = readPng(file);
  const k = img.w / widthPt;
  const lum = (x, y) => { const i = (y * img.w + x) * img.ch; return (img.px[i] + img.px[i + 1] + img.px[i + 2]) / 3; };
  const S = Math.round(size * k), G = Math.round(size * 0.21 * k), c = S >> 1;   // size: the mark's side in pt (Mapbox draws it smaller: ~7)
  const found = [];
  for (let y = Math.round(img.h * 0.12); y < img.h * 0.85; y += 2)
    for (let x = G; x < img.w - S - G; x += 2) {
      if (light) {                                                 // Mapbox's mark: a light box, a dark P inside, no dark frame
        let lt = 0, dk = 0, n = 0;
        for (let dy = 0; dy < S; dy += 2) for (let dx = 0; dx < S; dx += 2) { n++; const l = lum(x + dx, y + dy); if (l > 200) lt++; else if (l < 60) dk++; }
        if (lt < 0.25 * n || dk < 0.25 * n || dk > 0.6 * n) continue;
        if (lum(x - G, y + c) < 200 && lum(x + S + G, y + c) < 200 && lum(x + c, y - G) < 200 && lum(x + c, y + S + G) < 200) found.push([(x + c) / k, (y + c) / k]);
        continue;
      }
      if (lum(x + 1, y + 1) >= 50 || lum(x + S - 2, y + 1) >= 50 || lum(x + 1, y + S - 2) >= 50 || lum(x + S - 2, y + S - 2) >= 50) continue;
      let dk = 0, n = 0;
      for (let dy = 0; dy < S; dy += 2) for (let dx = 0; dx < S; dx += 2) { n++; if (lum(x + dx, y + dy) < 50) dk++; }
      if (dk < 0.6 * n || dk > 0.92 * n) continue;                 // a mark with a light letter: not a blob, not a solid pin
      if (lum(x - G, y + c) > 90 && lum(x + S + G, y + c) > 90 && lum(x + c, y - G) > 90 && lum(x + c, y + S + G) > 90)
        found.push([(x + c) / k, (y + c) / k]);
    }
  const mid = [widthPt / 2, (img.h / k) * 0.45];
  const ok = found.filter((p) => avoid.every((a) => Math.hypot(p[0] - a[0], p[1] - a[1]) > near));
  ok.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]));
  return ok.length ? [Math.round(ok[0][0]), Math.round(ok[0][1])] : null;
}
