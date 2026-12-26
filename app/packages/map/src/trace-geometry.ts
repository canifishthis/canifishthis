/**
 * THE ROUTE, COPIED OUT OF THE TILES — so it draws at every zoom.
 *
 * OWNER 2026-10-21: "if it is zoomed out too much the stream for how gauges connect to where
 * you are dont even draw because it is gone at zoom level so we need to copy geometry on
 * click". The route map lit the reaches between the spot and its gauges by feature-state on
 * the atlas, and feature-state can only colour what the tile at the CURRENT zoom carries.
 * The atlas thins itself by stream magnitude (`MAGNITUDE_LADDER`: a magnitude-5 creek first
 * appears at z12) and the Conditions view stands every river down below z9 — so at the zoom
 * that holds a whole panel on screen, most of the route was simply not there to light.
 *
 * GEOMETRY ONLY FROM THE TILES (owner rule: there is no second geometry store). When a
 * section is opened, the route's section ids are looked up in the same atlas archive the map
 * draws, at a zoom where they exist, and their shapes are handed back as GeoJSON for an
 * overlay that shows at every zoom. The MVT feature id IS the section handle (P18), so the
 * match is exact — no name, no proximity, no guess.
 *
 * BOUNDED. A first pass reads the tiles over the route's box at the deepest zoom that keeps
 * the count within `FIRST_BUDGET`; reaches too small to be in those tiles are then sought one
 * zoom deeper at a time, in a 3x3 block around the END they belong to (small water is at the
 * small end of a chain — the spot on a creek, or an upstream gauge on one), until found, z14,
 * or `MAX_TILES`. Decoded geometry is cached BY SECTION ID when all of the section was read
 * (T1741), and tiles are cached too, bounded: reopening a water reads no tile again.
 *
 * PURE APART FROM THE FETCH. Everything here takes a `TileSource`; `pmtilesSource` is the
 * one binding to the archive, and works wherever `fetch` does — the same helper for the web
 * map and, through the adapter contract's `setTrace`, the native one.
 */
import { reportFailure, now as clockNow } from "@app/core";
import type { SectionKey } from "@app/core";
import { PMTiles, type DecompressFunc } from "pmtiles";
import { openPMTiles } from "./archive-source";
import { decodeTile, type PropFeature, type PropLayer } from "./mvt";
import { perSectionLayers } from "./sections";

export type LonLat = { lon: number; lat: number };
/** [west, south, east, north] */
export type Bbox = [number, number, number, number];

/** The atlas's top zoom: everything exists at 14 (`MAGNITUDE_LADDER`); nothing exists below 4. */
export const ATLAS_MAX_Z = 14;
/** The first pass's zoom range: below 8 a z4–8 tile has thinned all but mainstems. */
const FIRST_LO = 8;
const FIRST_HI = 12;
/** Tiles in the first pass. Atlas tiles here are ~10–20 KB, so 16 is ~250 KB at worst. */
export const FIRST_BUDGET = 16;
/** Every tile one request may read, all passes together. */
export const MAX_TILES = 40;
/**
 * The layers a route's sections live in: the per-section ones (`perSectionLayers`, T124). `under_lake` carries no id
 * and cannot be matched.
 */
export const TRACE_LAYERS: ReadonlySet<string> = new Set(perSectionLayers());

/** One route: a donor's chain, spot first, gauge last (`PanelRoute.path`). */
export interface TraceRoute {
  /** Where the GAUGE sits relative to the spot (`PanelRoute.role`). */
  role: "up" | "down";
  /** The donor's identity colour, from the app's palette (a token, never a literal here). */
  tone: string;
  path: readonly SectionKey[];
  /** The gauge the reader picked in the list: its line is drawn heavier, the rest thinner. */
  on?: boolean;
  /** The spot — the chain's first end. */
  from: LonLat | null;
  /** The gauge — the chain's last end. */
  to: LonLat | null;
  /**
   * (T252) THE CONFLUENCE to mark on this route: where section `at` (a tributary's last reach) ends against section
   * `into` (the confluence reach), found in the tiles' own geometry (`junction`), labelled with `label` as given.
   */
  mark?: { at: SectionKey; into: SectionKey; label: string };
}

export interface TileSource {
  /** One tile's raw MVT bytes (decompressed), or null when the archive has none there. */
  tile(z: number, x: number, y: number): Promise<Uint8Array | null>;
}

/** (T1438 review) A whole archive as a `TileSource`, which also says its deepest zoom: its own header's max_zoom. */
export interface ArchiveSource extends TileSource {
  maxZoom(): Promise<number>;
}

/* ------------------------------------------------------------------ tile math ---- */

const clampLat = (lat: number) => Math.max(-85.05112878, Math.min(85.05112878, lat));

/** The tile a point falls in. */
export function tileOf(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const φ = (clampLat(lat) * Math.PI) / 180;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(φ) + 1 / Math.cos(φ)) / Math.PI) / 2) * n);
  return [Math.max(0, Math.min(n - 1, x)), Math.max(0, Math.min(n - 1, y))];
}

/** Every tile at `z` that the box touches, row by row. */
export function tilesCovering(b: Bbox, z: number): [number, number, number][] {
  const [x0, y0] = tileOf(b[0], b[3], z);           // north-west
  const [x1, y1] = tileOf(b[2], b[1], z);           // south-east
  const out: [number, number, number][] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([z, x, y]);
  return out;
}

/** The deepest zoom in [lo, hi] whose cover of the box is within `budget`; `lo` if none is. */
export function zoomForBudget(b: Bbox, budget: number, lo = FIRST_LO, hi = FIRST_HI): number {
  for (let z = hi; z > lo; z--) if (tilesCovering(b, z).length <= budget) return z;
  return lo;
}

/** The box around every known end, padded by `pad` of its size (a river bends outside its ends). */
export function routeBbox(routes: readonly TraceRoute[], pad = 0.2): Bbox | null {
  const pts = routes.flatMap((r) => [r.from, r.to]).filter((p): p is LonLat => p !== null);
  if (!pts.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of pts) {
    w = Math.min(w, p.lon); e = Math.max(e, p.lon);
    s = Math.min(s, p.lat); n = Math.max(n, p.lat);
  }
  // At least ~1 km of margin, so a route whose ends coincide still reads its own reach.
  const dx = Math.max((e - w) * pad, 0.015), dy = Math.max((n - s) * pad, 0.01);
  return [w - dx, s - dy, e + dx, n + dy];
}

/** The 3x3 block of tiles around a point at `z` — where a small end's reaches are sought. */
export function blockAround(p: LonLat, z: number): [number, number, number][] {
  const [cx, cy] = tileOf(p.lon, p.lat, z);
  const n = 2 ** z;
  const out: [number, number, number][] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < n && y < n) out.push([z, x, y]);
    }
  return out;
}

/**
 * Which end a missing section belongs to: the half of the chain it sits in. Small water
 * is at the small end, and the chain runs spot → gauge, so the first half is sought around
 * the spot and the second around the gauge.
 */
export function endFor(route: TraceRoute, index: number): LonLat | null {
  return index < route.path.length / 2 ? route.from ?? route.to : route.to ?? route.from;
}

/* ---------------------------------------------------------- clip and project ---- */

type Pt = [number, number];

/** A polyline clipped to [0, ext]² (Liang–Barsky per segment), as the pieces left inside. */
export function clipLine(line: readonly Pt[], ext: number): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] | null = null;
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!;
    const dx = x1 - x0, dy = y1 - y0;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0], [dx, ext - x0], [-dy, y0], [dy, ext - y0]] as const) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { cur = null; continue; }
    const a: Pt = [x0 + t0 * dx, y0 + t0 * dy], b: Pt = [x0 + t1 * dx, y0 + t1 * dy];
    if (!cur || t0 > 0) { cur = [a]; out.push(cur); }
    cur.push(b);
    if (t1 < 1) cur = null;
  }
  // A segment that only TOUCHES the edge clips to a point; a zero-length piece is not a line.
  return out.filter((l) => l.some((p) => p[0] !== l[0]![0] || p[1] !== l[0]![1]));
}

/** A ring clipped to [0, ext]² (Sutherland–Hodgman), closed; empty when nothing is inside. */
export function clipRing(ring: readonly Pt[], ext: number): Pt[] {
  let pts: Pt[] = ring.slice(0, ring.length > 1 && ring[0]![0] === ring[ring.length - 1]![0]
                                 && ring[0]![1] === ring[ring.length - 1]![1]
                                 ? -1 : undefined);
  const edges: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= 0, (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= ext, (a, b) => [ext, a[1] + ((b[1] - a[1]) * (ext - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= 0, (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0]],
    [(p) => p[1] <= ext, (a, b) => [a[0] + ((b[0] - a[0]) * (ext - a[1])) / (b[1] - a[1]), ext]],
  ];
  for (const [inside, cross] of edges) {
    if (!pts.length) break;
    const next: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length]!, b = pts[i]!;
      if (inside(b)) { if (!inside(a)) next.push(cross(a, b)); next.push(b); }
      else if (inside(a)) next.push(cross(a, b));
    }
    pts = next;
  }
  return pts.length >= 3 ? [...pts, pts[0]!] : [];
}

/** Twice the signed area in tile units (y down): positive is an MVT exterior ring. */
export const ringArea = (r: readonly Pt[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] - r[i]![0]) * (r[j]![1] + r[i]![1]);
  return a;
};

const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/** A tile-unit point to lon/lat. */
export function project(z: number, x: number, y: number, ext: number, p: Pt): Pt {
  const n = 2 ** z;
  const lon = ((x + p[0] / ext) / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + p[1] / ext)) / n))) * 180) / Math.PI;
  return [round6(lon), round6(lat)];
}

/** One section's shape, gathered from every tile it was found in. */
export interface SectionShape {
  lines: Pt[][];
  /** Polygons as [exterior, ...holes] — a lake, or a stream drawn as a polygon. */
  areas: Pt[][][];
  /** The zoom it was read at — deeper is finer. */
  z: number;
}

/** One tile's part of a section, and the neighbour tiles ("z/x/y") it runs on into: its line or area meets that side. */
interface TileShape extends SectionShape {
  on: Set<string>;
  /** (T1742) the source-layer and the properties of the feature it is drawn by */
  layer: string;
  props: PropFeature["props"];
}

/** Within this of a tile's side (tile units) a clipped point is on it: the clip's own rounding, far under one unit. */
const SIDE_EPS = 1e-6;

/** The features of one decoded tile, clipped to the tile and projected. */
function shapesIn(layers: readonly PropLayer[], z: number, x: number, y: number): Map<number, TileShape> {
  const out = new Map<number, TileShape>();
  for (const l of layers)
    for (const f of l.features) {
      if (f.id === null || f.type === 1) continue;
      const s = out.get(f.id) ?? { lines: [], areas: [], z, on: new Set<string>(), layer: l.name, props: f.props };
      const place = (pts: readonly Pt[]) => pts.map((p) => {
        if (p[0] <= SIDE_EPS) s.on.add(`${z}/${x - 1}/${y}`);
        if (p[0] >= l.extent - SIDE_EPS) s.on.add(`${z}/${x + 1}/${y}`);
        if (p[1] <= SIDE_EPS) s.on.add(`${z}/${x}/${y - 1}`);
        if (p[1] >= l.extent - SIDE_EPS) s.on.add(`${z}/${x}/${y + 1}`);
        return project(z, x, y, l.extent, p);
      });
      if (f.type === 2) {
        if (s.layer !== l.name) { s.layer = l.name; s.props = f.props; }   // a canal has a polygon and a line: its line is what is lit
        for (const ln of f.rings)
          for (const piece of clipLine(ln, l.extent))
            s.lines.push(place(piece));
      } else {
        let poly: Pt[][] | null = null;
        for (const ring of f.rings) {
          const exterior = ringArea(ring) > 0 || poly === null;
          const clipped = clipRing(ring, l.extent);
          if (exterior) {
            poly = clipped.length ? [place(clipped)] : null;
            if (poly) s.areas.push(poly);
          } else if (poly && clipped.length) {
            poly.push(place(clipped));
          }
        }
      }
      out.set(f.id, s);
    }
  return out;
}

/* ------------------------------------------------------------------- caching ---- */

/** Sections remembered between opens. A route is tens of sections; this is many routes. */
export const SECTION_CACHE_MAX = 4000;
/** Raw tiles remembered — the neighbouring route usually reads the same ones. */
export const TILE_CACHE_MAX = 64;

/** Bounded insertion-order (oldest-first) cache. */
export class Lru<K, V> {
  private m = new Map<K, V>();
  readonly max: number;
  constructor(max: number) { this.max = max; }
  get(k: K): V | undefined {
    const v = this.m.get(k);
    if (v !== undefined) { this.m.delete(k); this.m.set(k, v); }
    return v;
  }
  set(k: K, v: V): void {
    this.m.delete(k);
    this.m.set(k, v);
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value as K);
  }
  get size(): number { return this.m.size; }
  delete(k: K): void { this.m.delete(k); }
  clear(): void { this.m.clear(); }
}

/** One tile's sections, by id. */
type TileShapes = Map<number, TileShape>;

/** Per archive: sections by id, and tiles by z/x/y. */
export interface TraceCache {
  /** WHOLE sections only (T1741): a reader takes what is here as all of the section. */
  sections: Lru<number, SectionShape>;
  /** `null`: the read failed (T1680), which is not the same as a tile with nothing in it. */
  tiles: Lru<string, Promise<TileShapes | null>>;
}
export const newTraceCache = (): TraceCache =>
  ({ sections: new Lru(SECTION_CACHE_MAX), tiles: new Lru(TILE_CACHE_MAX) });

/* -------------------------------------------------------------------- the read ---- */

export interface TraceRead {
  /** (T1958) every tile asked for came: a section missing then is in none of them */
  whole: boolean;
  /** (T1958) the tiles the sections found run on into, that this read did not ask for: their shapes are cut short there. */
  runsOn: string[];
  /** Shapes by section id, for every wanted id that was found. */
  shapes: Map<number, SectionShape>;
  /** Wanted ids found nowhere within the budget. */
  missing: number[];
  /** Tiles actually fetched (cache misses), and every z/x/y the plan asked for. */
  fetched: number;
  asked: string[];
}

/** One archive's tiles as their sections' shapes, each kept for the next read (`TraceCache.tiles`); null: the tile did not come. */
function tileReader(src: TileSource, kept: TraceCache["tiles"]) {
  let fetched = 0;
  const read = (z: number, x: number, y: number): Promise<TileShapes | null> => {
    const key = `${z}/${x}/${y}`;
    let p = kept.get(key);
    if (!p) {
      fetched++;
      // ALL route-layer features with an id are kept, not only the ones
      // wanted now: the next route opened nearby asks for different ids from the same tile.
      p = src.tile(z, x, y).then((b): TileShapes | null =>
        (b ? shapesIn(decodeTile(b, TRACE_LAYERS, () => true), z, x, y) : new Map()))
        .catch((e: unknown) => {
          // (T368) a failed tile is REPORTED (unless offline) and NOT kept: the next read asks for it again
          reportFailure(e);
          if (kept.get(key) === p) kept.delete(key);
          return null;
        });
      kept.set(key, p);
    }
    return p;
  };
  return { read, fetched: () => fetched };
}

/**
 * THE ONE TILE READ both overlays make (the route, T831; the Info card's stream map, T1332): the wanted sections' shapes,
 * cached ones answered without a tile, each tile read once per request and kept for the next (`TraceCache`), at most
 * `max` tiles. `read(tiles)` reads those tiles for the sections still missing; a deeper zoom never replaces one found.
 */
function shapeReader(wanted: ReadonlySet<number>, src: TileSource, cache: TraceCache, max: number) {
  const reader = tileReader(src, cache.tiles);
  const shapes = new Map<number, SectionShape>();
  for (const id of wanted) {
    const hit = cache.sections.get(id);
    if (hit) shapes.set(id, hit);
  }
  /** (T1741) the tiles each section found by this read runs on into, at the zoom its shape is of */
  const on = new Map<number, Set<string>>();
  const asked: string[] = [];
  /** (T1680) a tile this read asked for did not come: what was found may lack a piece */
  let holed = false;
  const missingNow = () => [...wanted].filter((id) => !shapes.has(id));
  const seen = new Set<string>();
  const read = async (tiles: readonly [number, number, number][]) => {
    const fresh = tiles.filter(([z, x, y]) => !seen.has(`${z}/${x}/${y}`))
      .slice(0, Math.max(0, max - seen.size));
    for (const [z, x, y] of fresh) seen.add(`${z}/${x}/${y}`);
    const want = new Set(missingNow());
    asked.push(...fresh.map((t) => t.join("/")));
    const got = await Promise.all(fresh.map((t) => reader.read(...t)));
    for (const m of got) {
      if (m === null) { holed = true; continue; }
      for (const [id, s] of m) {
        if (!want.has(id)) continue;
        const had = shapes.get(id);
        if (!had || had.z < s.z) {
          shapes.set(id, { lines: [...s.lines], areas: [...s.areas], z: s.z });
          on.set(id, new Set(s.on));
        } else if (had.z === s.z) {
          had.lines.push(...s.lines); had.areas.push(...s.areas);
          for (const k of s.on) on.get(id)!.add(k);
        }
      }
    }
  };
  const done = (): TraceRead => {
    // (T1680) a line read with a tile missing is drawn now but not kept: kept, its gap outlived the lost signal
    // (T1741) nor is a section that runs on into a tile this read never asked for: a route reads only near its spot and gauge,
    // and the piece it kept was then drawn as the whole river on Facts (Chehalis River, a gap up to the lake)
    if (!holed) for (const [id, sh] of shapes) {
      const next = on.get(id);   // none: it came from the cache, whole
      if (!next || [...next].every((k) => seen.has(k))) cache.sections.set(id, sh);
    }
    return { shapes, missing: missingNow(), fetched: reader.fetched(), asked, whole: !holed,
             runsOn: [...new Set([...on.values()].flatMap((k) => [...k]))].filter((k) => !seen.has(k)) };
  };
  return { read, missingNow, seen, done };
}

/**
 * Find every section on the routes, reading as few tiles as the plan allows.
 *
 * `ids` the wanted shapes are matched by; the routes say where to look. Cached sections are
 * answered without a tile; only the rest steer the plan.
 */
export async function readTrace(routes: readonly TraceRoute[], src: TileSource,
                                cache: TraceCache, budget = { first: FIRST_BUDGET,
                                                              max: MAX_TILES }):
    Promise<TraceRead> {
  const wanted = new Set<number>();
  for (const r of routes) for (const s of r.path) wanted.add(Number(s));
  const { read, missingNow, seen, done } = shapeReader(wanted, src, cache, budget.max);
  if (!missingNow().length) return done();

  // PASS 1: the whole route's box, at the deepest zoom the budget allows.
  const box = routeBbox(routes);
  let z = box ? zoomForBudget(box, budget.first) : ATLAS_MAX_Z;
  if (box) await read(tilesCovering(box, z));
  // DEEPER, AROUND THE ENDS that still have something missing.
  while (missingNow().length && z < ATLAS_MAX_Z && seen.size < budget.max) {
    z++;
    const lost = new Set(missingNow());
    const ends = new Map<string, LonLat>();
    for (const r of routes)
      r.path.forEach((s, i) => {
        if (!lost.has(Number(s))) return;
        const e = endFor(r, i);
        if (e) ends.set(`${e.lon.toFixed(5)},${e.lat.toFixed(5)}`, e);
      });
    if (!ends.size) break;
    await read([...ends.values()].flatMap((e) => blockAround(e, z)));
  }
  return done();
}

/**
 * (T1411) THE WANTED SECTIONS FROM THESE TILES ONLY, at their own zoom: a satellite corridor wants the river's own bends,
 * so no coarser shape an overlay kept (`cache.sections`) answers it; the tiles themselves go through the tile cache.
 */
export async function readSectionsIn(ids: readonly number[], tiles: readonly [number, number, number][], src: TileSource,
                                     cache: TraceCache): Promise<TraceRead> {
  const { read, done } = shapeReader(new Set(ids), src, { tiles: cache.tiles, sections: new Lru(1) }, tiles.length);
  await read(tiles);
  return done();
}

/**
 * (T1332) A WATER'S SECTIONS, read inside its box (`readTrace` with no route: the Info card's stream map): the box at the
 * deepest zoom the first budget allows, then — for sections a thinner zoom left out (`MAGNITUDE_LADDER`) — the whole box
 * one zoom deeper at a time while it fits the budget. A section still missing is not drawn (its number stays in the list).
 */
export async function readSections(ids: readonly number[], box: Bbox, src: TileSource, cache: TraceCache,
                                   budget = { first: FIRST_BUDGET, max: MAX_TILES }): Promise<TraceRead> {
  const { read, missingNow, seen, done } = shapeReader(new Set(ids), src, cache, budget.max);
  if (!missingNow().length) return done();
  let z = zoomForBudget(box, budget.first);
  await read(tilesCovering(box, z));
  while (missingNow().length && z < ATLAS_MAX_Z) {
    z++;
    const tiles = tilesCovering(box, z);
    if (seen.size + tiles.length > budget.max) break;
    await read(tiles);
  }
  return done();
}

/** (T1742) One section of an open water as the archive has it: its shape and properties, and the zoom the map draws it from. */
export interface WaterPiece { id: number; layer: string; props: PropFeature["props"]; lines: Pt[][]; areas: Pt[][][]; z: number; from: number }

/** The first tiles of a water's read: a box in 4 tiles is about one screen of the map that frames it, so its detail is the screen's. */
export const WATER_FIRST = 4;
/** The tiles a water's read may ask for on its way to the sections too small for the first ones. */
export const WATER_MAX = 32;
/** And the tiles of the archive's top zoom it may ask for when no zoom above had any of the water: a small creek's box, whole. */
export const WATER_DEEP = 96;
/** The atlas's first zoom. */
const ATLAS_MIN_Z = 4;

/**
 * (T1742) THE OPEN WATER, READ FROM THE ARCHIVE ITSELF: its sections by id inside its own box, wherever the map looks and
 * whatever it has loaded, so a link, a search, a saved spot or an alert opens it as a tap does. The box at the deepest zoom
 * `WATER_FIRST` tiles cover; then, for sections too small to be there, one zoom deeper at a time to the archive's top or
 * `WATER_MAX`; nothing found by then, the top zoom itself (`WATER_DEEP`), the only one that holds small creeks. Then the zooms above, while they still hold some of it: `from` is the first zoom that has a section, below
 * which the map draws nothing of it. `whole` false: a tile did not come, so ask again.
 */
export async function readWater(ids: readonly number[], box: Bbox, src: ArchiveSource, cache: Pick<TraceCache, "tiles">):
    Promise<{ pieces: WaterPiece[]; whole: boolean }> {
  const want = new Set(ids), found = new Map<number, WaterPiece>();
  const reader = tileReader(src, cache.tiles);
  const top = await src.maxZoom();
  let whole = true;
  const level = async (z: number): Promise<TileShapes[]> => {
    const got = await Promise.all(tilesCovering(box, z).map((t) => reader.read(...t)));
    if (got.includes(null)) whole = false;
    return got.filter((m) => m !== null);
  };
  const first = zoomForBudget(box, WATER_FIRST, ATLAS_MIN_Z, top);
  const seek = async (z: number) => {
    for (const m of await level(z)) for (const id of want) {
      const s = m.get(id), had = found.get(id);
      if (!s || (had && had.z < z)) continue;
      if (had) {
        if (s.lines.length && !had.lines.length) { had.layer = s.layer; had.props = s.props; }
        had.lines.push(...s.lines); had.areas.push(...s.areas);
      } else found.set(id, { id, layer: s.layer, props: s.props, lines: [...s.lines], areas: [...s.areas], z, from: z });
    }
  };
  for (let z = first, spent = 0; z <= top && found.size < want.size; z++) {
    const n = tilesCovering(box, z).length;
    if (z > first && spent + n > WATER_MAX) {
      if (!found.size && tilesCovering(box, top).length <= WATER_DEEP) await seek(top);
      break;
    }
    spent += n;
    await seek(z);
  }
  for (let z = first - 1; z >= ATLAS_MIN_Z && [...found.values()].some((p) => p.from === z + 1); z--)
    for (const m of await level(z)) for (const p of found.values()) if (p.from === z + 1 && m.has(p.id)) p.from = z;
  return { pieces: [...found.values()].sort((a, b) => a.id - b.id), whole };
}

/* ------------------------------------------------------------------ the output ---- */

export interface TraceFeature {
  type: "Feature";
  properties: { role: "up" | "down"; tone: string; kind: "line" | "area" | "join"; order: number; on: boolean;
                /** Only on a `join` point: its words (`TraceRoute.mark.label`). */
                label?: string };
  geometry: { type: "MultiLineString"; coordinates: Pt[][] }
          | { type: "MultiPolygon"; coordinates: Pt[][][] }
          | { type: "Point"; coordinates: Pt };
}
export interface TraceCollection { type: "FeatureCollection"; features: TraceFeature[] }

/**
 * (T252) WHERE A TRIBUTARY MEETS THE CONFLUENCE REACH, from the tiles' own geometry (no second geometry store): of the
 * ends of `at`'s lines (a reach's line ends where it flows into the next, and where a tile clipped it), the one nearest
 * any vertex of `into`. Null when either shape was not found, or `at` has no line (a lake).
 */
export function junction(at: SectionShape | undefined, into: SectionShape | undefined): Pt | null {
  if (!at || !into) return null;
  const ends = at.lines.flatMap((l) => (l.length ? [l[0]!, l[l.length - 1]!] : []));
  const target = [...into.lines.flat(), ...into.areas.flatMap((poly) => poly[0] ?? [])];
  if (!ends.length || !target.length) return null;
  const k = Math.cos((ends[0]![1] * Math.PI) / 180) ** 2;     // a degree of longitude is shorter than one of latitude
  let best: Pt | null = null, bd = Infinity;
  for (const e of ends)
    for (const t of target) {
      const d = k * (e[0] - t[0]) ** 2 + (e[1] - t[1]) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
  return best;
}

/**
 * The overlay: one line feature and at most one area feature per route.
 *
 * `order` is the route's index, so the heaviest donor (first in the panel's weight order)
 * draws on top where two routes share a reach — the spot's own reach is on every one.
 */
export function traceCollection(routes: readonly TraceRoute[],
                                shapes: ReadonlyMap<number, SectionShape>): TraceCollection {
  const features: TraceFeature[] = [];
  routes.forEach((r, i) => {
    const lines: Pt[][] = [], areas: Pt[][][] = [];
    for (const s of r.path) {
      const sh = shapes.get(Number(s));
      if (!sh) continue;
      lines.push(...sh.lines);
      areas.push(...sh.areas);
    }
    const props = { role: r.role, tone: r.tone, order: routes.length - i, on: !!r.on };
    if (areas.length)
      features.push({ type: "Feature", properties: { ...props, kind: "area" },
                      geometry: { type: "MultiPolygon", coordinates: areas } });
    if (lines.length)
      features.push({ type: "Feature", properties: { ...props, kind: "line" },
                      geometry: { type: "MultiLineString", coordinates: lines } });
    // (T252) the confluence, where this route's water meets the other — when the tiles held both reaches
    const at = r.mark ? junction(shapes.get(Number(r.mark.at)), shapes.get(Number(r.mark.into))) : null;
    if (at && r.mark)
      features.push({ type: "Feature", properties: { ...props, kind: "join", label: r.mark.label },
                      geometry: { type: "Point", coordinates: at } });
  });
  return { type: "FeatureCollection", features };
}

/** The box around everything the overlay draws — what "fit" frames once it is in. */
export function collectionBbox(fc: TraceCollection): Bbox | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const take = (p: Pt) => {
    w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]);
  };
  for (const f of fc.features) {
    if (f.geometry.type === "MultiLineString") f.geometry.coordinates.forEach((l) => l.forEach(take));
    else if (f.geometry.type === "Point") take(f.geometry.coordinates);
    else f.geometry.coordinates.forEach((poly) => poly[0]?.forEach(take));
  }
  return Number.isFinite(w) ? [w, s, e, n] : null;
}

/* ------------------------------------------------------------- the archive ---- */

const archives = new Map<string, { src: ArchiveSource; cache: TraceCache }>();

/**
 * (T1445) How this platform reads an archive's tiles beyond gzip: the web sets it (`web/ready.ts`: zstd with the archive's
 * dictionary); unset, pmtiles js reads what it reads by itself and REFUSES a compression it does not know (a throw, not an
 * empty tile). Given the archive, because a dictionary lives in its metadata.
 */
let archiveDecompress: ((pm: () => PMTiles) => DecompressFunc) | undefined;
export function setArchiveDecompress(f: ((pm: () => PMTiles) => DecompressFunc) | undefined): void { archiveDecompress = f; }

/**
 * (T1445) A phone's way to open an archive: through its own tile server, which decodes every compression the archive uses
 * (`native/serverTiles.ts`). Hermes has no wasm, so pmtiles js could read only gzip there.
 */
export type ArchiveOpener = (path: string) => ArchiveSource;

/** An archive read over HTTP by pmtiles js (the web), with the web's reader of zstd tiles when it set one. */
function pmtilesArchive(url: string): ArchiveSource {
  const made: { pm?: PMTiles } = {};
  // The setter is read when a tile is DECODED, not when the archive is made: an overlay that opens its archive before the
  // web registered its reader (`registerPMTiles`) must still read zstd, never keep the default decoder all session.
  let mine: DecompressFunc | undefined;
  const lazy: DecompressFunc = (buf, compression) => {
    if (!archiveDecompress) return new PMTiles("about:blank").decompress(buf, compression);   // the library's own (refuses byte 4)
    return (mine ??= archiveDecompress(() => made.pm as PMTiles))(buf, compression);
  };
  const pm = openPMTiles(url, lazy);
  made.pm = pm;
  return {
    tile: async (z, x, y) => {
      const r = await pm.getZxy(z, x, y);
      return r ? new Uint8Array(r.data) : null;
    },
    maxZoom: async () => (await pm.getHeader()).maxZoom,
  };
}

/**
 * The atlas archive as a `TileSource`, one per URL for the session — the same bytes the
 * map's own `pmtiles://` source reads (an HTTP cache shared with it on the web). (T1445) With `open`, through it (a phone's
 * tile server: the installed file's tiles, decoded) instead of pmtiles js.
 */
export function atlasTrace(url: string, open?: ArchiveOpener): { src: ArchiveSource; cache: TraceCache } {
  let a = archives.get(url);
  if (!a) {
    a = {
      src: open ? open(url) : pmtilesArchive(url),
      cache: newTraceCache(),
    };
    archives.set(url, a);
  }
  return a;
}

/**
 * The whole job: the routes' shapes from the atlas at `url`, as an overlay collection.
 * `ms`, `tiles` (every tile the plan read, cached or not) and `fetched` (the cache misses
 * among them) are the measured cost, reported so a caller (and a test) can see it.
 * (T1445) `open`: a phone's reader of the archive through its tile server (see `atlasTrace`).
 */
export async function traceOverlay(url: string, routes: readonly TraceRoute[], open?: ArchiveOpener):
    Promise<{ fc: TraceCollection; missing: number[]; fetched: number; tiles: number;
              ms: number }> {
  const t0 = clockNow();
  const a = atlasTrace(url, open);
  const got = await readTrace(routes, a.src, a.cache);
  return { fc: traceCollection(routes, got.shapes), missing: got.missing,
           fetched: got.fetched, tiles: got.asked.length, ms: clockNow() - t0 };
}
