/**
 * (T1411 step 2) SATELLITE CORRIDORS: a band of satellite kept on the phone round a river, for use with no connection.
 * The owner's pick (2026-12-05, `tickets/T1411-files/corridors-proposal.md` option B, "Outline always, plain outside"):
 *
 *   LAYER     (T1501, owner 2026-12-09: "Should only be able to view where in corridor layer") the corridors are drawn ONLY
 *             while the Layers sheet's Corridors is chosen, on the default map's ground; the Map and Satellite layers draw
 *             none of them. By zoom (owner: "when zoomed out show a dot (with grouping for neighbouring items ...) then when
 *             you zoom in you get outline if satellite isn't visible yet then when zoom in enough to see satellite you get it
 *             in view"): a DOT per corridor below `CORRIDOR_DOT_ZOOM` (near dots grouped, with a count, the map's own
 *             clustering), the OUTLINE from there, and the saved satellite inside it from its first saved zoom.
 *   OUTLINE   a ring round every saved corridor (zoomed out it is a band under the river line), in the accent ("you chose
 *             this"); grey while the corridor is still downloading.
 *   PLAIN     while saved satellite is drawn (the Corridors layer, a kept corridor on screen inside its saved zoom), everything
 *             outside the outline is one plain ground, with the rule lines, water and names on it: a clean edge where the
 *             saved picture stops.
 *   KEY       a row for what the outline means at this zoom, and one for a corridor still downloading.
 *
 * ONE SOURCE OF TRUTH. The saved corridors live in one store (`corridorStore`): the map's layers, the key rows, the save
 * window, the Offline maps rows and the storage used all read it. Each corridor's outline is computed once, here
 * (`corridorShape`), and the same shape is drawn and handed to the engine's download; the plain ground outside them is
 * computed once per change of the list (`plainGround`), in the store.
 *
 * PHONES ONLY (owner 2026-12-05: "remove corridors from web"; the phones draw with Mapbox alone, the web with MapLibre).
 * This file is reached through `@app/core/corridors`, never the package index, and only from a phone's files (AGENTS 34a);
 * `tools/corridors-web.test.ts` holds the web bundle's import graph clear of it. There is no other gate.
 *
 * A corridor names its water by item id (durable, AGENTS rule 5) and keeps its own outline: never a section id.
 */
import pc, { type MultiPolygon, type Pair, type Polygon } from "polygon-clipping";
import { reportFailure } from "./failure";
import type { ImageryRegion } from "./offline";
import type { Bbox } from "./searchGeometry";

export type { Bbox };

/** The two saved details of the save window (Standard / Close-up), as zoom ranges, cut where Mapbox Satellite's tile
 *  packs are cut. MEASURED on the test phone (2026-12-05, `tickets/T1411-files/corridors-save.md`): z11-13 come in z11
 *  packs, z14-15 in z12 packs, and z16 has no packs (a region of z16 alone loads nothing). The proposal's z11-14 / z11-16
 *  fetched the very same packs (z14 brings z15 with it) at the very same size, so: Standard z11-13, Close-up z11-15.
 *  Past `maxZoom` the saved picture is stretched. The one table the layers, the key, the window and the download read. */
export type CorridorDetail = "standard" | "closeup";
export const CORRIDOR_ZOOMS: Readonly<Record<CorridorDetail, { readonly minZoom: number; readonly maxZoom: number }>> = {
  standard: { minZoom: 11, maxZoom: 13 },
  closeup: { minZoom: 11, maxZoom: 15 },
};

/** The first zoom any saved detail draws its picture at: the plain ground's floor too. */
export const CORRIDOR_MIN_ZOOM = Math.min(...Object.values(CORRIDOR_ZOOMS).map((z) => z.minZoom));

/** (T1501) Below this zoom a corridor is a dot (its outline is too small to see); from it, its outline. A stated default,
 *  under the satellite's first saved zoom so the outline is seen before the picture. */
export const CORRIDOR_DOT_ZOOM = 8;
/** (T1501) Up to this zoom near dots are grouped into one with a count ("when really zoomed out"). */
export const CORRIDOR_CLUSTER_MAX_ZOOM = 6;

/** The band each side of the river, metres (the prototype's 400 m, measured in the proposal). */
export const CORRIDOR_HALF_WIDTH_M = 400;

/** Which of a water a corridor holds (`Corridor.part`). */
export type CorridorPart = "whole" | "lowest" | "highest" | "middle";

/** GeoJSON coordinates: [lon, lat] pairs, rings, polygons. */
export type LonLat = readonly [number, number];
export type MultiPolygonCoords = readonly (readonly (readonly LonLat[])[])[];

/** One saved corridor, as the phone keeps it. */
export interface Corridor {
  readonly id: string;
  /** the water's item id (durable across releases, AGENTS rule 5) */
  readonly item: string;
  /** the water's name, as its page prints it */
  readonly name: string;
  readonly detail: CorridorDetail;
  /** what the water is called in words ("river", "lake": `waterNoun`), for "whole river" */
  readonly noun: string;
  /** which of it is saved: the whole water, or a part from its mouth up ("lowest"), from its top down ("highest"), or
   *  between ("middle") (`corridorPartOf`) */
  readonly part: CorridorPart;
  /** the length of river saved, whole km; null: a lake's (its shore is no length a reader asks for) */
  readonly km: number | null;
  /** the download's state (the Offline maps page's words, `OFFLINE_WORDS.imagery.state`) */
  readonly state: ImageryRegion["state"];
  /** bytes on the device (null: not known yet) */
  readonly bytes: number | null;
  /** the bytes the save window said it would take (`corridorEstimate`); null: not known */
  readonly of: number | null;
  /** while downloading: the share done, 0-1 (the engine's own count); null: not known yet */
  readonly progress: number | null;
  /** (T1549) a failed download's error text from the engine ("DISK_FULL ..."), kept so the window says why in plain words
   *  (`downloadFailWords`); absent: not known */
  readonly failure?: string | null;
  /** the corridor's box [west, south, east, north] */
  readonly box: Bbox;
  /** its outline: the river's band, joined (`corridorShape`) */
  readonly shape: MultiPolygonCoords;
  /** (W46) a region whose record did not read (`corridorUnread`): a failed row to remove, no water, no outline */
  readonly unread?: true;
  /** (T1411, owner 2026-12-06) the stretch saved, km from the mouth, and the river's length then: the Map tab's card says
   *  it and opens the rings on it again. Absent: the whole water, a lake, or a corridor saved before it was kept */
  readonly stretch?: CorridorStretch | null;
  /** (T1411, owner 2026-12-06) the corridor of the same water this one takes the place of: removed once this one is kept
   *  (the saver), never before, so the reader is never left with neither. Absent: none */
  readonly replaces?: string | null;
  /** (T1958) of a river of several parts, the part it was saved from: its scope's key and the name the page gives it. Absent: the whole water, or
   *  saved before it was kept */
  readonly area?: { readonly key: string; readonly name: string } | null;
  /** (T2158) a stretch of a whole river of several parts: the parts it is of, each by its key and its name; absent: one part, all of it, or saved before */
  readonly parts?: readonly { readonly key: string; readonly name: string }[] | null;
}

/** A saved stretch: from and to, km from the mouth (or from one end, `RiverLine.fromMouth`), and the river's km then. */
export interface CorridorStretch {
  readonly from: number;
  readonly to: number;
  readonly total: number;
  /** (T1531) the scope it was cut from (`CorridorScope.key`, `@app/core/corridor-save`): absent, the whole water */
  readonly of?: string;
}

/** The key rows' words (plain, short: an English-second-language reader, owner 2026-11-30), picked whole with option B. */
export const CORRIDOR_WORDS = {
  key: {
    /** zoomed out past the saved detail's first zoom: only the outline shows */
    below: "Satellite saved: zoom in to see it",
    /** inside the saved zooms */
    inside: "Satellite saved",
    /** closer than the saved detail: the saved picture is stretched */
    past: "Satellite saved: less sharp at this zoom",
    /** a corridor whose download is not finished (the grey outline) */
    pending: "Satellite still downloading",
  },
} as const;

// ---- the shape ----------------------------------------------------------------------------------------------------

/** Metres per degree of latitude, and of longitude at the equator (a local flat projection is exact enough at 400 m). */
const M_LAT = 110_540, M_LON = 111_320;
/** A vertex closer than this to the simplified line is dropped before the band is built (metres): the river stays at
 *  least 360 m inside a 400 m band. Measured (T1411 review): 15 m kept 3 times the pieces for no visible change. */
const SIMPLIFY_M = 40;
/** Each round end's sides: a half circle in 8 sides is off the true circle by under 8 m at 400 m. */
const HALF_SIDES = 8;

type XY = [number, number];

/** Douglas-Peucker in metres. A closed ring (a lake's shore: first point = last) is split at its farthest point first, so
 *  its two halves are simplified as lines (one segment from a point to itself measures nothing). */
function simplify(pts: readonly XY[], tol: number): XY[] {
  if (pts.length < 3) return [...pts];
  const [fx, fy] = pts[0]!, [lx, ly] = pts[pts.length - 1]!;
  if (fx === lx && fy === ly) {
    let far = 0, at = 0;
    pts.forEach(([x, y], i) => { const d = Math.hypot(x - fx, y - fy); if (d > far) { far = d; at = i; } });
    if (at === 0) return [pts[0]!];
    return [...simplify(pts.slice(0, at + 1), tol), ...simplify(pts.slice(at), tol).slice(1)];
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a]!, [bx, by] = pts[b]!;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let far = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i]!;
      const d = Math.abs(dy * (px - ax) - dx * (py - ay)) / len;
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** (T1592) Every vertex is rounded to a grid (metres). A braided river's channels share vertices, and the same point reached
 *  by two float paths differs in its last digits: the clipping library then finds two edges that almost touch and fails
 *  ("Unable to find segment ... in SweepLine tree"). On the grid the same point is the same number. The first grid is a
 *  centimetre (nothing at a 400 m band); (T1593) a coarser one is tried only when the join still throws. */
const GRIDS_M = [0.01, 0.1, 1] as const;

/** One segment widened `r` each side, round at both ends: a convex "capsule" (a point alone: a circle). */
function capsule([ax, ay]: XY, [bx, by]: XY, r: number, snap: (v: number) => number): Polygon {
  const len = Math.hypot(bx - ax, by - ay);
  const t0 = len === 0 ? 0 : Math.atan2(by - ay, bx - ax);
  const ring: Pair[] = [];
  const arc = ([cx, cy]: XY, from: number) => {
    for (let i = 0; i <= HALF_SIDES; i++) {
      const t = from + (Math.PI * i) / HALF_SIDES;
      ring.push([snap(cx + r * Math.cos(t)), snap(cy + r * Math.sin(t))]);
    }
  };
  arc([bx, by], t0 - Math.PI / 2);   // round the far end, left to right
  arc([ax, ay], t0 + Math.PI / 2);   // round the near end, back again
  ring.push(ring[0]!);
  return [ring];
}

/** (T1593) Union two at a time, halves first. One call over many pieces makes the library sweep every edge at once, and
 *  near-touching edges of neighbouring capsules then break it (46 of 12,147 BC streams threw, 2 of 2,000 small pieces
 *  each); two at a time joined all 46. Measured on frozen lines: corridors.test.ts. */
function* unionAll(parts: readonly Polygon[]): Generator<void, MultiPolygon> {
  if (parts.length === 0) return [];
  if (parts.length === 1) return pc.union(parts[0]!);
  const mid = parts.length >> 1;
  const joined = pc.union(yield* unionAll(parts.slice(0, mid)), yield* unionAll(parts.slice(mid)));
  if (parts.length >= STEP_PIECES) yield;
  return joined;
}
/** (T2158) The join stops for a breath each time this many pieces, or more, are joined (`corridorShapeSlowly`). */
const STEP_PIECES = 32;

/**
 * A CORRIDOR'S OUTLINE: every line of the river (or of the part of it chosen) widened `half` metres each side, round at
 * the ends and bends, and joined into one shape (a bend that meets itself leaves no seam). Lines as [lon, lat]; out as a
 * GeoJSON MultiPolygon with its box. Nothing to widen: null. The clipping library can refuse a near-degenerate input: the
 * join is tried on a finer grid first, then a coarser one (T1593); when every grid fails it throws, named, for the caller
 * to report (W46); it is never called while drawing.
 *
 * (T1749) `filled`: a lake's lines are its shore (a closed ring for each map tile it lies in). Its outline is the outer
 * edge of the shore's band and everything inside it, islands too; the band alone left the middle of a lake wider than
 * twice `half` with no satellite.
 */
export function corridorShape(lines: readonly (readonly LonLat[])[], o: { half?: number; filled?: boolean } = {}): CorridorOutline | null {
  const work = shapeSteps(lines, o);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}

export interface CorridorOutline { readonly shape: MultiPolygonCoords; readonly box: Bbox }

/** (T2158) The same outline, for the whole of a long river (the Fraser's takes a phone many seconds): between its steps `go` lets the phone draw and
 *  take a tap, and says whether the outline is still wanted. Null: no line to widen, or no longer wanted. */
export async function corridorShapeSlowly(lines: readonly (readonly LonLat[])[], o: { half?: number; filled?: boolean }, go: () => Promise<boolean>):
    Promise<CorridorOutline | null> {
  const work = shapeSteps(lines, o);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
    if (!await go()) return null;
  }
}

function* shapeSteps(lines: readonly (readonly LonLat[])[], { half = CORRIDOR_HALF_WIDTH_M, filled = false }: { half?: number; filled?: boolean }):
    Generator<void, CorridorOutline | null> {
  const all = lines.flat();
  if (!all.length) return null;
  const lat0 = all.reduce((n, p) => n + p[1], 0) / all.length, lon0 = all.reduce((n, p) => n + p[0], 0) / all.length;
  const kx = M_LON * Math.cos((lat0 * Math.PI) / 180);
  let joined: MultiPolygon | null = null;
  for (const grid of GRIDS_M) {
    const snap = (v: number) => Math.round(v / grid) * grid;
    const toXY = ([lon, lat]: LonLat): XY => [snap((lon - lon0) * kx), snap((lat - lat0) * M_LAT)];
    const parts: Polygon[] = [];
    for (const line of lines) {
      // a vertex the grid made equal to the one before it is dropped (a zero-length piece)
      const pts = simplify(line.map(toXY), SIMPLIFY_M).filter((p, i, a) => i === 0 || p[0] !== a[i - 1]![0] || p[1] !== a[i - 1]![1]);
      if (pts.length === 1) parts.push(capsule(pts[0]!, pts[0]!, half, snap));
      for (let i = 1; i < pts.length; i++) parts.push(capsule(pts[i - 1]!, pts[i]!, half, snap));
    }
    try { joined = yield* unionAll(parts); break; } catch (e) {
      if (grid === GRIDS_M[GRIDS_M.length - 1])
        throw new Error(`corridor: the outline of ${lines.length} line(s) could not be joined: ${(e as Error).message}`);
    }
  }
  if (!joined) throw new Error("corridor: the outline could not be joined");
  // joined again: an outer edge may lie inside another's hole
  if (filled) joined = pc.union(joined.map(([outer]) => [outer!]));
  const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
  const shape = joined.map((poly) => poly.map((ring) =>
    ring.map(([x, y]) => [r6(lon0 + x / kx), r6(lat0 + y / M_LAT)] as const)));
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const poly of shape) for (const [x, y] of poly[0]!) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return { shape, box: [w, s, e, n] };
}

/**
 * (T1749) A lake's outline as app 1.0.0 saved it (the band along its shore, with the lake's middle a hole) read as it is
 * saved now: outer edges only, and none that lies inside another (an island's band). The joined parts never cross, so a
 * part is inside when most of its corners are; nothing is clipped, so no saved outline can be refused.
 */
export function filledOutline(shape: MultiPolygonCoords): MultiPolygonCoords {
  if (shape.every((poly) => poly.length === 1)) return shape;
  const outer = shape.map((poly) => poly[0]!);
  const inside = (ring: readonly LonLat[], of: readonly LonLat[]) => ring.filter((p) => pointIn(p, [of])).length > ring.length / 2;
  return outer.filter((ring, i) => !shape.some((poly, j) => j !== i && poly.length > 1 && inside(ring, outer[j]!))).map((ring) => [ring]);
}

/** (T1501) A corridor's dot: a point of its outline (on the band round the river, never in a bend's empty middle). */
export function corridorDot(c: Pick<Corridor, "shape" | "box">): LonLat {
  const ring = c.shape[0]?.[0];
  return ring && ring.length ? ring[Math.floor(ring.length / 2)]! : [(c.box[0] + c.box[2]) / 2, (c.box[1] + c.box[3]) / 2];
}

/** The ground the plain fill covers: British Columbia's box and well past it (the outside-BC mask draws over the rest). */
const PLAIN_BOX: Polygon = [[[-145, 44], [-108, 44], [-108, 64], [-145, 64], [-145, 44]]];

const asPolygons = (m: MultiPolygonCoords): Polygon[] => m.map((p) => p.map((r) => r.map(([x, y]) => [x, y] as Pair)));

/** THE PLAIN GROUND: the box with every drawn corridor cut out (holes that never overlap, so a fill can draw it). The
 *  clipping library can refuse a near-degenerate shape: that throws, named (the store reports it and draws no plain). */
export function plainGround(corridors: readonly Corridor[]): MultiPolygonCoords {
  const shapes = corridors.filter(drawn).map((c) => asPolygons(c.shape) as MultiPolygon);
  if (!shapes.length) return [PLAIN_BOX];
  try { return pc.difference(PLAIN_BOX, ...shapes); } catch (e) {
    throw new Error(`corridor: the plain ground round ${shapes.length} corridor(s) could not be cut: ${(e as Error).message}`);
  }
}

// ---- the store ----------------------------------------------------------------------------------------------------

/** What the store holds: the saved corridors, and the plain ground outside them. */
export interface CorridorSnapshot {
  readonly corridors: readonly Corridor[];
  /** computed again only when the drawn outlines change (not for a state or size that leaves them as they are: a
   *  download's progress); null: it could not be cut (reported), so no plain ground is drawn */
  readonly plain: MultiPolygonCoords | null;
}

/** THE ONE STORE of saved corridors (a phone keeps one: ui-native `corridors/native/store.ts`). Every reader subscribes.
 *  `report` takes a failure to cut the plain ground (core `reportFailure` on a phone; W46: reported, never thrown at a
 *  reader). */
export interface CorridorStore {
  get(): CorridorSnapshot;
  subscribe(listener: () => void): () => void;
  /** the whole list (from the engine's own list of what it keeps) */
  set(corridors: readonly Corridor[]): void;
  /** one corridor added (last), or its state and size moved (in its place) */
  put(c: Corridor): void;
  remove(id: string): void;
}

export function corridorStore(initial: readonly Corridor[] = [], report: (e: unknown) => void = reportFailure): CorridorStore {
  let outlines: readonly Corridor[] | null = null;
  let plain: MultiPolygonCoords | null = null;
  const snap = (corridors: readonly Corridor[]): CorridorSnapshot => {
    const now = corridors.filter(drawn);
    if (outlines === null || !sameOutlines(now, outlines)) {
      outlines = now;
      try { plain = plainGround(now); } catch (e) { report(e); plain = null; }
    }
    return { corridors, plain };
  };
  let now = snap(initial);
  const listeners = new Set<() => void>();
  const next = (corridors: readonly Corridor[]) => {
    now = snap(corridors);
    for (const f of [...listeners]) f();
  };
  return {
    get: () => now,
    subscribe: (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
    set: next,
    // in its place (a progress tick moves nothing: the rows keep their order, and the outlines stay the same list)
    put: (c) => next(now.corridors.some((x) => x.id === c.id) ? now.corridors.map((x) => (x.id === c.id ? c : x))
                                                               : [...now.corridors, c]),
    remove: (id) => next(now.corridors.filter((x) => x.id !== id)),
  };
}

// ---- what is drawn now --------------------------------------------------------------------------------------------

/** A corridor drawn with the grey outline: its pictures are not all on the phone yet. */
function pending(c: Corridor): boolean { return c.state === "downloading" || c.state === "waiting-wifi"; }
/** A corridor drawn at all: a failed download draws nothing (the Offline maps page lists it). */
function drawn(c: Corridor): boolean { return c.state === "kept" || pending(c); }

/** The same outlines drawn: the same corridors, in the same order, each with the same shape. */
const sameOutlines = (a: readonly Corridor[], b: readonly Corridor[]) =>
  a.length === b.length && a.every((c, i) => c.id === b[i]!.id && c.shape === b[i]!.shape);

const overlaps = (a: Bbox, b: Bbox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** A segment crosses or lies in the box (Liang-Barsky). */
export function segmentInBox([x0, y0]: LonLat, [x1, y1]: LonLat, [w, s, e, n]: Bbox): boolean {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - w], [dx, e - x0], [-dy, y0 - s], [dy, n - y0]] as const) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/** A point inside a polygon (its outer ring, not its holes: even-odd over every ring). */
function pointIn([x, y]: LonLat, poly: readonly (readonly LonLat[])[]): boolean {
  let inside = false;
  for (const ring of poly)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
}

/** (T1958) A point inside a corridor's outline: where its satellite is drawn. */
export function corridorHolds(c: Pick<Corridor, "shape" | "box">, p: LonLat): boolean {
  const [w, s, e, n] = c.box;
  return p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n && c.shape.some((poly) => pointIn(p, poly));
}

/**
 * A corridor on screen: its outline itself crosses the screen, not just its box (a winding river's box holds wide land
 * with no saved picture in it; there the key says nothing and the ground stays the drawn map's). Exact and cheap, with
 * no clipping: an edge of the outline in the screen, or the screen wholly inside the outline.
 */
export function corridorOnScreen(c: Pick<Corridor, "shape" | "box">, b: Bbox): boolean {
  if (!overlaps(c.box, b)) return false;
  for (const poly of c.shape)
    for (const ring of poly)
      for (let i = 1; i < ring.length; i++) if (segmentInBox(ring[i - 1]!, ring[i]!, b)) return true;
  const mid: LonLat = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  return c.shape.some((poly) => pointIn(mid, poly));
}

export interface CorridorSceneInput {
  readonly corridors: readonly Corridor[];
  /** (T1501) the Layers sheet's Corridors is chosen: the only layer that draws them */
  readonly layer: boolean;
  /** the camera at rest: its zoom and its bounds [w, s, e, n]; null bounds: every corridor counts as on screen */
  readonly zoom: number;
  readonly bounds: Bbox | null;
}

export interface CorridorScene {
  /** the corridors the map draws an outline for (kept and still downloading) */
  readonly drawn: readonly Corridor[];
  /** saved satellite is drawn on screen now: the ground in use is satellite (`basemapInUse`'s `heldHere`), and the map
   *  draws the plain ground outside the outlines */
  readonly plain: boolean;
  /** the key's rows, in order (`CORRIDOR_WORDS.key`): what the accent outline on screen means at this zoom, then the
   *  grey one's; none when no outline is on screen */
  readonly key: readonly { readonly kind: "kept" | "pending"; readonly label: string }[];
}

/** What a phone's map is handed (`MapProps.corridors`): the corridors to outline, and the plain ground while it is drawn
 *  (the store's `plain`). A new object is a new style for the map: `corridorView` keeps the same one while it draws the
 *  same. */
export interface CorridorDraw {
  readonly drawn: readonly Corridor[];
  /** null: not drawn now */
  readonly plain: MultiPolygonCoords | null;
}

/**
 * WHAT THE CORRIDORS DRAW NOW, from the saved list, the ground and the camera at rest. One function for the outline, the
 * plain ground, the satellite colouring (`heldHere`, the proposal's "Colouring": one colouring for the screen, chosen by
 * the ground drawn) and the key, so the four never disagree.
 */
export function corridorScene(i: CorridorSceneInput): CorridorScene {
  const shown = i.layer ? i.corridors.filter(drawn) : [];
  const onScreen = shown.filter((c) => i.bounds === null || corridorOnScreen(c, i.bounds));
  const kept = onScreen.filter((c) => c.state === "kept");
  const lo = Math.min(...kept.map((c) => CORRIDOR_ZOOMS[c.detail].minZoom));
  const hi = Math.max(...kept.map((c) => CORRIDOR_ZOOMS[c.detail].maxZoom));
  const W = CORRIDOR_WORDS.key;
  const keptRow = !kept.length ? [] : [{ kind: "kept" as const,
    label: i.zoom < lo ? W.below : i.zoom >= hi + 1 ? W.past : W.inside }];
  const pendingRow = onScreen.some(pending) ? [{ kind: "pending" as const, label: W.pending }] : [];
  return {
    drawn: shown,
    plain: kept.length > 0 && i.zoom >= lo,
    key: [...keptRow, ...pendingRow],
  };
}

// ---- one map's view -------------------------------------------------------------------------------------------------

/** The maps that draw corridors: the browse map (every tab's), a water's Map tab, and (T1378) the spot location picker,
 *  which is a full screen over them. The browse map stays mounted under a water's page, so each keeps its own camera, and
 *  the one in front decides the scene. */
export type CorridorMap = "browse" | "water" | "pick";

/** A map's camera at rest. */
export interface CorridorCamera {
  readonly zoom: number;
  readonly bounds: Bbox | null;
}

/** What the maps show of the corridors now: the scene for the camera of the map in front, and what the maps draw. */
export interface CorridorView {
  readonly scene: CorridorScene;
  readonly draw: CorridorDraw | null;
}

/** The camera that decides: the front map's own; null until that map has come to rest once (nothing counts as on screen
 *  then but every corridor at zoom 0: the outline is drawn, the plain ground is not). */
export const frontCamera = (cameras: Partial<Record<CorridorMap, CorridorCamera>>, front: CorridorMap): CorridorCamera | null =>
  cameras[front] ?? null;

const sameKey = (a: CorridorScene["key"], b: CorridorScene["key"]) =>
  a.length === b.length && a.every((r, i) => r.kind === b[i]!.kind && r.label === b[i]!.label);
/** The same outlines in the same colours: the same corridors, shapes and kept-or-grey. */
const sameDrawn = (a: readonly Corridor[], b: readonly Corridor[]) =>
  sameOutlines(a, b) && a.every((c, i) => pending(c) === pending(b[i]!));

/**
 * THE NEXT VIEW, from the last: the very same object when nothing changed, and the very same `draw` when only the key
 * changed (a zoom past the saved detail, a grey corridor panning on or off screen), so the map is handed no new style
 * then: a new style is a style swap, every source reloaded (Mapbox's `styleJSON`).
 */
export function corridorView(prev: CorridorView | null, i: CorridorSceneInput, plain: MultiPolygonCoords | null): CorridorView {
  const scene = corridorScene(i);
  const plainNow = scene.plain ? plain : null;
  const drawSame = prev !== null && sameDrawn(prev.scene.drawn, scene.drawn) && (prev.draw?.plain ?? null) === plainNow
                   && (prev.draw !== null) === (scene.drawn.length > 0);
  if (drawSame && prev.scene.plain === scene.plain && sameKey(prev.scene.key, scene.key)) return prev;
  const draw = drawSame ? prev.draw : scene.drawn.length ? { drawn: scene.drawn, plain: plainNow } : null;
  return { scene, draw };
}
