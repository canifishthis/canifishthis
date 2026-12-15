/**
 * (T1401, T1364 part 2; owner 2026-12-04, after three rounds of pictures) THE ACCESS MARKS' ICONS, as pixels: a boat launch is a
 * sailboat, a dock and a marina an anchor, a campground a tent: SOLID, `ICON_H` px high, NO box and NO circle round them, the dock
 * ink with a paper edge `EDGE` px wide so they read on any map ("the icons I hate" were Lucide's outlines; boxes "are hard to see").
 * A launch that MAY BE PRIVATE is the same icon in `color.ui.maybe-private` with a small disc and a white "?" at its top right
 * (shape, not colour alone). A cluster is the icons of its kinds SIDE BY SIDE in one group, one shared edge, no box.
 *
 * The drawings are Font Awesome Free SOLID (CC BY 4.0: `app/LICENSES/fontawesome.txt`), their path data copied verbatim.
 * Rasterised here, not shipped as PNGs, on the same rails as the pill and the pin (`pill.ts`, `here-mark.ts`): one list for both
 * renderers (`images.ts`), and the key under a lake's map draws the SAME pixels (`accessKeyIcon`), so key and map cannot disagree.
 * Method: the path is flattened to polygons and filled at 3x the device scale (non-zero winding, as SVG); the edge is the filled
 * shape grown by `EDGE` px (an exact distance transform); each device pixel is the mean of its samples. Straight alpha.
 */
import { ACCESS_ICONS, accessImageName, type AccessIcon } from "@app/core";
import { colour } from "./chrome";
import { pngDataUri } from "./png";
import { rgb } from "./raster";
import type { MarkImage } from "./here-mark";

/** Icon height, px (the owner's 26), the paper edge, px (the owner's 2.5), the gap between a cluster's icons, px. */
export const ICON_H = 26;
export const EDGE = 2.5;
const GAP = 3;
/** Device pixels per CSS pixel, and samples per device pixel along each axis. */
const SCALE = 3, SS = 3, K = SCALE * SS;
/** The "?" disc: radius and ring, px; its centre sits this far inside the group's top-right corner. */
const DISC_R = 7.5, DISC_RING = 1.5, DISC_IN = 1;
/** The room round the group so the edge, and the disc, are never cut. */
const PAD_PLAIN = Math.ceil(EDGE) + 1, PAD_MAYBE = Math.ceil(DISC_R - DISC_IN + DISC_RING + EDGE) + 1;

interface Art { readonly vw: number; readonly vh: number; readonly d: string }
/** Font Awesome Free solid: sailboat, campground, anchor (their own viewBoxes). */
const ART: Readonly<Record<AccessIcon, Art>> = {
  sail: { vw: 512, vh: 512, d: "M240 35.9l0 348.1-224 0c-8.8 0-16 7.2-16 16 0 61.9 50.1 112 112 112l288 0c61.9 0 112-50.1 112-112 0-8.8-7.2-16-16-16l-208 0 0-48 161.7 0c12.9 0 20.5-14.4 13.2-25L269.2 26.9c-8.9-13-29.2-6.7-29.2 9zM192 320l0-184.2c0-16.1-21-22.1-29.6-8.5L47.3 311.5c-6.7 10.7 1 24.5 13.6 24.5L176 336c8.8 0 16-7.2 16-16z" },
  camp: { vw: 512, vh: 512, d: "M344.8 52.3c11.2-13.7 9.2-33.8-4.5-45s-33.8-9.2-45 4.5l-39.2 48-39.2-48C205.6-1.9 185.4-4 171.7 7.2s-15.7 31.4-4.5 45l47.4 58-202 246.9C4.5 367.1 0 379.6 0 392.6L0 432c0 26.5 21.5 48 48 48l416 0c26.5 0 48-21.5 48-48l0-39.4c0-12.9-4.5-25.5-12.7-35.5l-202-246.9 47.4-58zM256 288l112 128-224 0 112-128z" },
  anchor: { vw: 576, vh: 512, d: "M288 64a32 32 0 1 0 0 64 32 32 0 1 0 0-64zM192 96c0-53 43-96 96-96s96 43 96 96c0 41.8-26.7 77.4-64 90.5l0 257.9c62.9-14.3 110.2-69.7 111.9-136.5l-16.1 14.1c-10 8.7-25.1 7.7-33.9-2.3s-7.7-25.1 2.3-33.9l64-56c9-7.9 22.6-7.9 31.6 0l64 56c10 8.7 11 23.9 2.3 33.9s-23.9 11-33.9 2.3L496 307.9C493.9 421 401.6 512 288 512S82.1 421 80 307.9L63.8 322.1c-10 8.7-25.1 7.7-33.9-2.3s-7.7-25.1 2.3-33.9l64-56c9-7.9 22.6-7.9 31.6 0l64 56c10 8.7 11 23.9 2.3 33.9s-23.9 11-33.9 2.3l-16.1-14.1c1.8 66.8 49.1 122.2 111.9 136.5l0-257.9c-37.3-13.2-64-48.7-64-90.5z" },
};

type Pt = [number, number];

/** An SVG path's subpaths as polylines (curves and arcs flattened; every subpath closed, as a fill closes it). */
export function flatten(d: string): Pt[][] {
  const t = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) ?? [];
  const out: Pt[][] = [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, cur: Pt[] = [], lcx = 0, lcy = 0, prev = "";
  const num = (): number => Number(t[i++]);
  const move = (nx: number, ny: number) => { if (cur.length > 1) out.push(cur); cur = [[nx, ny]]; x = sx = nx; y = sy = ny; };
  const line = (nx: number, ny: number) => { cur.push([nx, ny]); x = nx; y = ny; };
  const cubic = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
    for (let s = 1; s <= 12; s++) {
      const u = s / 12, v = 1 - u;
      cur.push([v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * nx, v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * ny]);
    }
    lcx = x2; lcy = y2; x = nx; y = ny;
  };
  const arc = (rx: number, ry: number, rot: number, large: number, sweep: number, nx: number, ny: number) => {
    if (rx === 0 || ry === 0) { line(nx, ny); return; }
    const phi = (rot * Math.PI) / 180, c = Math.cos(phi), s = Math.sin(phi);
    const dx = (x - nx) / 2, dy = (y - ny) / 2, x1 = c * dx + s * dy, y1 = -s * dx + c * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const sq = Math.max(0, (rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1) / (rx * rx * y1 * y1 + ry * ry * x1 * x1));
    const co = (large === sweep ? -1 : 1) * Math.sqrt(sq);
    const cx1 = (co * rx * y1) / ry, cy1 = (-co * ry * x1) / rx;
    const cx = c * cx1 - s * cy1 + (x + nx) / 2, cy = s * cx1 + c * cy1 + (y + ny) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const th1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
    let dth = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
    if (!sweep && dth > 0) dth -= 2 * Math.PI; else if (sweep && dth < 0) dth += 2 * Math.PI;
    const n = Math.max(8, Math.ceil(Math.abs(dth) / (Math.PI / 16)));
    for (let k = 1; k <= n; k++) {
      const a = th1 + (dth * k) / n, ex = rx * Math.cos(a), ey = ry * Math.sin(a);
      cur.push([c * ex - s * ey + cx, s * ex + c * ey + cy]);
    }
    x = nx; y = ny;
  };
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i]!)) cmd = t[i++]!;
    const rel = cmd === cmd.toLowerCase(), up = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    switch (up) {
      case "M": { const a = num() + ox, b = num() + oy; move(a, b); cmd = rel ? "l" : "L"; break; }
      case "L": line(num() + ox, num() + oy); break;
      case "H": line(num() + ox, y); break;
      case "V": line(x, num() + oy); break;
      case "C": { const a = num() + ox, b = num() + oy, c2 = num() + ox, e = num() + oy, f = num() + ox, g = num() + oy; cubic(a, b, c2, e, f, g); break; }
      case "S": {
        const smooth = prev !== "" && "CS".includes(prev.toUpperCase());
        const a = smooth ? 2 * x - lcx : x, b = smooth ? 2 * y - lcy : y;
        const c2 = num() + ox, e = num() + oy, f = num() + ox, g = num() + oy; cubic(a, b, c2, e, f, g); break;
      }
      case "A": { const rx = num(), ry = num(), rot = num(), la = num(), sw = num(); arc(rx, ry, rot, la, sw, num() + ox, num() + oy); break; }
      case "Z": line(sx, sy); move(sx, sy); break;
      default: throw new Error(`access icon path: command ${cmd}`);
    }
    prev = cmd;
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** Fill `polys` (scaled by `k`, shifted by `ox`, `oy` samples) into `mask` (w x h samples), non-zero winding. */
function fill(mask: Uint8Array, w: number, h: number, polys: readonly Pt[][], k: number, ox: number, oy: number): void {
  // an edge: its top y, bottom y, x at the top, dx per dy, direction
  const edges: [number, number, number, number, number][] = [];
  for (const p of polys)
    for (let j = 0; j < p.length; j++) {
      const a = p[j]!, b = p[(j + 1) % p.length]!;
      const [x0, y0, x1, y1] = [a[0] * k + ox, a[1] * k + oy, b[0] * k + ox, b[1] * k + oy];
      if (y0 !== y1) edges.push([Math.min(y0, y1), Math.max(y0, y1), y0 < y1 ? x0 : x1, (x1 - x0) / (y1 - y0), y1 > y0 ? 1 : -1]);
    }
  for (let row = 0; row < h; row++) {
    const yc = row + 0.5, hits: [number, number][] = [];
    for (const [lo, hi, xs, slope, dir] of edges) if (yc >= lo && yc < hi) hits.push([xs + slope * (yc - lo), dir]);
    hits.sort((p, q) => p[0] - q[0]);
    let wind = 0;
    for (let n = 0; n < hits.length - 1; n++) {
      wind += hits[n]![1];
      if (wind === 0) continue;
      const end = Math.min(w, Math.ceil(hits[n + 1]![0] - 0.5));
      for (let c = Math.max(0, Math.ceil(hits[n]![0] - 0.5)); c < end; c++) mask[row * w + c] = 1;
    }
  }
}

/** Squared distance to the nearest source sample (mask 1), exact (Felzenszwalb and Huttenlocher), in samples squared. */
function distance2(mask: Uint8Array, w: number, h: number): Float64Array {
  const INF = 1e20, g = new Float64Array(w * h);
  const pass = (n: number, get: (i: number) => number, set: (i: number, v: number) => void) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1), f = new Float64Array(n);
    for (let i = 0; i < n; i++) f[i] = get(i);
    let r = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    const cross = (q: number, p: number) => (f[q]! + q * q - (f[p]! + p * p)) / (2 * q - 2 * p);
    for (let q = 1; q < n; q++) {
      let s = cross(q, v[r]!);
      while (s <= z[r]!) { r--; s = cross(q, v[r]!); }
      r++; v[r] = q; z[r] = s; z[r + 1] = INF;
    }
    r = 0;
    for (let q = 0; q < n; q++) { while (z[r + 1]! < q) r++; set(q, (q - v[r]!) ** 2 + f[v[r]!]!); }
  };
  for (let i = 0; i < w * h; i++) g[i] = mask[i] ? 0 : INF;
  for (let x = 0; x < w; x++) pass(h, (y) => g[y * w + x]!, (y, val) => { g[y * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, (x) => g[y * w + x]!, (x, val) => { g[y * w + x] = val; });
  return g;
}

/** The "?" in a disc's own px (centre 0, 0, y down): a stroked hook and stem, and a dot. */
const HOOK: readonly Pt[] = (() => {
  const hook: Pt[] = [];
  for (let a = 200; a <= 390; a += 10) hook.push([2.7 * Math.cos((a * Math.PI) / 180), -1.7 + 2.7 * Math.sin((a * Math.PI) / 180)]);
  hook.push([0, 1.2], [0, 2.0]);
  return hook;
})();
const DOT: Pt = [0, 4.1];
const QUESTION_W = 1.9, DOT_R = 1.05;

const dist2seg = (px: number, py: number, a: Pt, b: Pt): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
  return (px - a[0] - t * dx) ** 2 + (py - a[1] - t * dy) ** 2;
};

/** The size of an icon group in CSS px, and its canvas (the group, centred, in its padding). */
export function accessGroupSize(icons: readonly AccessIcon[], maybe: boolean): { width: number; height: number; group: number } {
  const group = icons.reduce((n, i) => n + (ART[i].vw / ART[i].vh) * ICON_H, 0) + GAP * (icons.length - 1);
  const pad = maybe ? PAD_MAYBE : PAD_PLAIN;
  return { width: Math.ceil(group + 2 * pad), height: ICON_H + 2 * pad, group };
}

/**
 * One image: these icons side by side (in the key's order) in `ink`, over a paper edge; with `maybe`, in `brown` with the "?" disc
 * (a paper ring round a brown disc, a paper "?"). `ink`, `brown` and `paper` are colours (`#rrggbb`), resolved by the caller.
 */
export function accessIconImage(icons: readonly AccessIcon[], maybe: boolean, ink: string, brown: string, paper: string): MarkImage {
  const ordered = ACCESS_ICONS.filter((i) => icons.includes(i));
  const { width, height, group } = accessGroupSize(ordered, maybe);
  const pad = maybe ? PAD_MAYBE : PAD_PLAIN;
  const W = width * K, H = height * K;
  const glyph = new Uint8Array(W * H);
  let at = (width - group) / 2;
  for (const i of ordered) {
    const a = ART[i], s = ICON_H / a.vh;
    fill(glyph, W, H, flatten(a.d), s * K, at * K, pad * K);
    at += a.vw * s + GAP;
  }
  const cx = ((width + group) / 2 - DISC_IN) * K, cy = (pad + DISC_IN) * K;
  const ring = new Uint8Array(W * H), disc = new Uint8Array(W * H), mark = new Uint8Array(W * H);
  if (maybe)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - cx) / K, dy = (y + 0.5 - cy) / K, r2 = dx * dx + dy * dy;
        if (r2 > (DISC_R + DISC_RING) ** 2) continue;
        ring[y * W + x] = 1;
        if (r2 > DISC_R ** 2) continue;
        disc[y * W + x] = 1;
        let hit = (dx - DOT[0]) ** 2 + (dy - DOT[1]) ** 2 <= DOT_R ** 2;
        for (let j = 1; j < HOOK.length && !hit; j++) hit = dist2seg(dx, dy, HOOK[j - 1]!, HOOK[j]!) <= (QUESTION_W / 2) ** 2;
        if (hit) mark[y * W + x] = 1;
      }
  const body = new Uint8Array(W * H);
  for (let n = 0; n < body.length; n++) body[n] = glyph[n]! | ring[n]!;
  const d2 = distance2(body, W, H), reach = (EDGE * K) ** 2;
  const [ir, ig, ib] = rgb(maybe ? brown : ink, [0, 0, 0]), [br, bg, bb] = rgb(brown, [138, 75, 0]), [pr, pg, pb] = rgb(paper, [255, 255, 255]);
  const w = width * SCALE, h = height * SCALE, data = new Uint8Array(w * h * 4);
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      let a = 0, r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const n = (py * SS + sy) * W + px * SS + sx;
          let c: [number, number, number] | null = null;
          if (mark[n]) c = [pr, pg, pb];
          else if (disc[n]) c = [br, bg, bb];
          else if (ring[n]) c = [pr, pg, pb];
          else if (glyph[n]) c = [ir, ig, ib];
          else if (d2[n]! <= reach) c = [pr, pg, pb];
          if (c) { a++; r += c[0]; g += c[1]; b += c[2]; }
        }
      if (!a) continue;
      const o = (py * w + px) * 4;
      data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a);
      data[o + 3] = Math.round((255 * a) / (SS * SS));
    }
  return { width: w, height: h, data, pixelRatio: SCALE };
}

/** Every icon combination the map can ask for (a cluster of 1 to 3 icons), each plain and brown. */
export const ACCESS_COMBOS: readonly (readonly AccessIcon[])[] =
  Array.from({ length: (1 << ACCESS_ICONS.length) - 1 }, (_, m) => ACCESS_ICONS.filter((_i, b) => (m + 1) & (1 << b)));

const colours = (theme: string) =>
  ({ ink: colour(theme, "color.info.mark"), paper: colour(theme, "color.info.mark.text"), brown: colour(theme, "color.ui.maybe-private") });

/** The map's access images in this theme (`{ id, ...pixels }`): every combination, plain and brown; built once per theme. */
const made = new Map<string, { id: string; width: number; height: number; data: Uint8Array; pixelRatio: number }[]>();
export function accessImages(theme: string): { id: string; width: number; height: number; data: Uint8Array; pixelRatio: number }[] {
  let list = made.get(theme);
  if (!list) {
    const c = colours(theme);
    list = ACCESS_COMBOS.flatMap((icons) => [false, true].map((maybe) => ({ id: accessImageName(icons, maybe), ...accessIconImage(icons, maybe, c.ink, c.brown, c.paper) })));
    made.set(theme, list);
  }
  return list;
}

/** An access image as a PNG: its id, a `data:` URI, its size in device pixels and its pixel ratio. */
export interface AccessPng { id: string; uri: string; width: number; height: number; pixelRatio: number }

/** Every access image of this theme, drawn here and encoded (`access-pngs.web.ts`; the phone's come built: `access-pngs.native.ts`). Once per theme. */
const drawnMade = new Map<string, AccessPng[]>();
export function drawnAccessPngs(theme: string): AccessPng[] {
  let list = drawnMade.get(theme);
  if (!list) {
    list = accessImages(theme).map((g) => ({ id: g.id, uri: pngDataUri(g.width, g.height, g.data), width: g.width, height: g.height, pixelRatio: g.pixelRatio }));
    drawnMade.set(theme, list);
  }
  return list;
}

/** One of `pngs` for the key under a lake's map: its PNG data URI and its CSS size (the map's own pixels). */
export function keyIconOf(pngs: readonly AccessPng[], icons: readonly AccessIcon[], maybe: boolean): { uri: string; width: number; height: number } {
  const img = pngs.find((g) => g.id === accessImageName(icons, maybe))!;
  return { uri: img.uri, width: img.width / img.pixelRatio, height: img.height / img.pixelRatio };
}
