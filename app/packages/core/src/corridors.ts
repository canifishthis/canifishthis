/**
 * (T1411 step 2) SATELLITE CORRIDORS: a band of satellite kept on the phone round a river, for use with no connection.
 * The owner's pick (2026-12-05, `tickets/T1411-files/corridors-proposal.md` option B, "Outline always, plain outside"):
 *
 *   OUTLINE   a ring round every saved corridor at every zoom (zoomed out it is a band under the river line), in the
 *             accent ("you chose this"); grey while the corridor is still downloading.
 *   PLAIN     while saved satellite is drawn (Satellite chosen, the imagery cannot be reached, a kept corridor on screen
 *             inside its saved zoom), everything outside the outline is one plain ground, with the rule lines, water and
 *             names on it: a clean edge where the saved picture stops.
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
import { difference, intersection, union, type MultiPolygon, type Pair, type Polygon } from "polygon-clipping";
import type { Basemap } from "./imagery";
import type { ImageryRegion } from "./offline";
import type { Bbox } from "./searchGeometry";

export type { Bbox };

/** The two saved details of the save window (Standard / Close-up), as zoom ranges: Mapbox's tile packs index z11-14 at
 *  z11 and z15-16 at z12 (the proposal's "Numbers"). Past `maxZoom` the saved picture is stretched. The one table the
 *  layers, the key, the window and the download read. */
export type CorridorDetail = "standard" | "closeup";
export const CORRIDOR_ZOOMS: Readonly<Record<CorridorDetail, { readonly minZoom: number; readonly maxZoom: number }>> = {
  standard: { minZoom: 11, maxZoom: 14 },
  closeup: { minZoom: 11, maxZoom: 16 },
};

/** The first zoom any saved detail draws its picture at: the plain ground's floor too. */
export const CORRIDOR_MIN_ZOOM = Math.min(...Object.values(CORRIDOR_ZOOMS).map((z) => z.minZoom));

/** The band each side of the river, metres (the prototype's 400 m, measured in the proposal). */
export const CORRIDOR_HALF_WIDTH_M = 400;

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
  /** the download's state (the Offline maps page's words, `OFFLINE_WORDS.imagery.state`) */
  readonly state: ImageryRegion["state"];
  /** bytes on the device (null: not known yet) */
  readonly bytes: number | null;
  /** the corridor's box [west, south, east, north] */
  readonly box: Bbox;
  /** its outline: the river's band, joined (`corridorShape`) */
  readonly shape: MultiPolygonCoords;
}

/** The key rows' words (plain, short: an English-second-language reader, owner 2026-11-30), picked whole with option B. */
export const CORRIDOR_WORDS = {
  key: {
    /** zoomed out past the saved detail's first zoom: only the outline shows */
    below: "Satellite saved: zoom in to see it",
    /** inside the saved zooms */
    inside: "Satellite saved",
    /** closer than the saved detail: the saved picture is stretched */
    past: "Satellite saved: less sharp this close",
    /** a corridor whose download is not finished (the grey outline) */
    pending: "Satellite still downloading",
  },
} as const;

// ---- the shape ----------------------------------------------------------------------------------------------------

/** Metres per degree of latitude, and of longitude at the equator (a local flat projection is exact enough at 400 m). */
const M_LAT = 110_540, M_LON = 111_320;
/** A vertex closer than this to the simplified line is dropped before the band is built (metres, far under 400 m). */
const SIMPLIFY_M = 15;
/** The round ends' sides: a 400 m circle in 24 sides is off the true circle by under 4 m. */
const ROUND_SIDES = 24;

type XY = [number, number];

/** Douglas-Peucker in metres. */
function simplify(pts: readonly XY[], tol: number): XY[] {
  if (pts.length < 3) return [...pts];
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

const circle = ([x, y]: XY, r: number): Polygon =>
  [[...Array.from({ length: ROUND_SIDES }, (_, i) => {
    const t = (2 * Math.PI * i) / ROUND_SIDES;
    return [x + r * Math.cos(t), y + r * Math.sin(t)] as Pair;
  }), [x + r, y] as Pair]];

const band = ([ax, ay]: XY, [bx, by]: XY, r: number): Polygon | null => {
  const len = Math.hypot(bx - ax, by - ay);
  if (len === 0) return null;
  const nx = (-(by - ay) / len) * r, ny = ((bx - ax) / len) * r;
  return [[[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny], [ax + nx, ay + ny]]];
};

/** Union in halves: many small pieces join far faster two big halves at a time than one by one. */
function unionAll(parts: readonly Polygon[]): MultiPolygon {
  if (parts.length === 0) return [];
  if (parts.length <= 32) return union(parts[0]!, ...parts.slice(1));
  const mid = parts.length >> 1;
  return union(unionAll(parts.slice(0, mid)), unionAll(parts.slice(mid)));
}

/**
 * A CORRIDOR'S OUTLINE: every line of the river (or of the part of it chosen) widened `half` metres each side, round at
 * the ends and bends, and joined into one shape (a bend that meets itself leaves no seam). Lines as [lon, lat]; out as a
 * GeoJSON MultiPolygon with its box. Nothing to widen: null.
 */
export function corridorShape(lines: readonly (readonly LonLat[])[], half = CORRIDOR_HALF_WIDTH_M):
    { shape: MultiPolygonCoords; box: Bbox } | null {
  const all = lines.flat();
  if (!all.length) return null;
  const lat0 = all.reduce((n, p) => n + p[1], 0) / all.length, lon0 = all.reduce((n, p) => n + p[0], 0) / all.length;
  const kx = M_LON * Math.cos((lat0 * Math.PI) / 180);
  const toXY = ([lon, lat]: LonLat): XY => [(lon - lon0) * kx, (lat - lat0) * M_LAT];
  const parts: Polygon[] = [];
  for (const line of lines) {
    const pts = simplify(line.map(toXY), SIMPLIFY_M);
    pts.forEach((p, i) => {
      parts.push(circle(p, half));
      const b = i > 0 ? band(pts[i - 1]!, p, half) : null;
      if (b) parts.push(b);
    });
  }
  const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
  const shape = unionAll(parts).map((poly) => poly.map((ring) =>
    ring.map(([x, y]) => [r6(lon0 + x / kx), r6(lat0 + y / M_LAT)] as const)));
  const flat = shape.flat(2);
  const box: Bbox = [Math.min(...flat.map((p) => p[0])), Math.min(...flat.map((p) => p[1])),
                     Math.max(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[1]))];
  return { shape, box };
}

/** The ground the plain fill covers: British Columbia's box and well past it (the outside-BC mask draws over the rest). */
const PLAIN_BOX: Polygon = [[[-145, 44], [-108, 44], [-108, 64], [-145, 64], [-145, 44]]];

const asPolygons = (m: MultiPolygonCoords): Polygon[] => m.map((p) => p.map((r) => r.map(([x, y]) => [x, y] as Pair)));

/** THE PLAIN GROUND: the box with every drawn corridor cut out (holes that never overlap, so a fill can draw it). */
export function plainGround(corridors: readonly Corridor[]): MultiPolygonCoords {
  const shapes = corridors.filter(drawn).flatMap((c) => asPolygons(c.shape));
  return shapes.length ? difference(PLAIN_BOX, ...shapes) : [PLAIN_BOX];
}

// ---- the store ----------------------------------------------------------------------------------------------------

/** What the store holds: the saved corridors, and the plain ground outside them (computed once per change). */
export interface CorridorSnapshot {
  readonly corridors: readonly Corridor[];
  readonly plain: MultiPolygonCoords;
}

/** THE ONE STORE of saved corridors (a phone keeps one: ui-native `corridors/store.native.ts`). Every reader subscribes. */
export interface CorridorStore {
  get(): CorridorSnapshot;
  subscribe(listener: () => void): () => void;
  /** the whole list (from the engine's own list of what it keeps) */
  set(corridors: readonly Corridor[]): void;
  /** one corridor added, or its state and size moved */
  put(c: Corridor): void;
  remove(id: string): void;
}

export function corridorStore(initial: readonly Corridor[] = []): CorridorStore {
  const snap = (corridors: readonly Corridor[]): CorridorSnapshot => ({ corridors, plain: plainGround(corridors) });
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
    put: (c) => next([...now.corridors.filter((x) => x.id !== c.id), c]),
    remove: (id) => next(now.corridors.filter((x) => x.id !== id)),
  };
}

// ---- what is drawn now --------------------------------------------------------------------------------------------

/** A corridor drawn with the grey outline: its pictures are not all on the phone yet. */
function pending(c: Corridor): boolean { return c.state === "downloading" || c.state === "waiting-wifi"; }
/** A corridor drawn at all: a failed download draws nothing (the Offline maps page lists it). */
function drawn(c: Corridor): boolean { return c.state === "kept" || pending(c); }

const overlaps = (a: Bbox, b: Bbox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
/** A corridor on screen: its outline itself crosses the screen, not just its box (a winding river's box holds wide land
 *  with no saved picture in it; there the key says nothing and the ground stays the drawn map's). */
function onScreenNow(c: Corridor, b: Bbox): boolean {
  if (!overlaps(c.box, b)) return false;
  const screen: Polygon = [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]];
  return intersection(screen, asPolygons(c.shape) as MultiPolygon).length > 0;
}

export interface CorridorSceneInput {
  readonly corridors: readonly Corridor[];
  /** the reader's ground choice (the Layers sheet) */
  readonly chosen: Basemap;
  /** can the imagery be reached now (`imageryUp`) */
  readonly up: boolean;
  /** the camera at rest: its zoom and its bounds [w, s, e, n]; null bounds: every corridor counts as on screen */
  readonly zoom: number;
  readonly bounds: Bbox | null;
}

export interface CorridorScene {
  /** the corridors the map draws an outline for (kept and still downloading) */
  readonly drawn: readonly Corridor[];
  /** saved satellite is drawn on screen now: the ground in use is satellite though the imagery cannot be reached
   *  (`basemapInUse`'s `heldHere`), and the map draws the plain ground outside the outlines */
  readonly plain: boolean;
  /** the key's rows, in order (`CORRIDOR_WORDS.key`): what the accent outline on screen means at this zoom, then the
   *  grey one's; none when no outline is on screen */
  readonly key: readonly { readonly kind: "kept" | "pending"; readonly label: string }[];
}

/** What a phone's map is handed (`MapProps.corridors`): the corridors to outline, and the plain ground while it is drawn
 *  (the store's `plain`, computed once per change of the list). */
export interface CorridorDraw {
  readonly drawn: readonly Corridor[];
  /** null: not drawn now */
  readonly plain: MultiPolygonCoords | null;
}

/** The scene as the map draws it. */
export const corridorDraw = (scene: CorridorScene, snap: CorridorSnapshot): CorridorDraw | null =>
  scene.drawn.length ? { drawn: scene.drawn, plain: scene.plain ? snap.plain : null } : null;

/**
 * WHAT THE CORRIDORS DRAW NOW, from the saved list, the ground and the camera at rest. One function for the outline, the
 * plain ground, the satellite colouring (`heldHere`, the proposal's "Colouring": one colouring for the screen, chosen by
 * the ground drawn) and the key, so the four never disagree.
 */
export function corridorScene(i: CorridorSceneInput): CorridorScene {
  const shown = i.corridors.filter(drawn);
  const onScreen = shown.filter((c) => i.bounds === null || onScreenNow(c, i.bounds));
  const kept = onScreen.filter((c) => c.state === "kept");
  const lo = Math.min(...kept.map((c) => CORRIDOR_ZOOMS[c.detail].minZoom));
  const hi = Math.max(...kept.map((c) => CORRIDOR_ZOOMS[c.detail].maxZoom));
  const W = CORRIDOR_WORDS.key;
  const keptRow = !kept.length ? [] : [{ kind: "kept" as const,
    label: i.zoom < lo ? W.below : i.zoom >= hi + 1 ? W.past : W.inside }];
  const pendingRow = onScreen.some(pending) ? [{ kind: "pending" as const, label: W.pending }] : [];
  return {
    drawn: shown,
    plain: i.chosen === "satellite" && !i.up && kept.length > 0 && i.zoom >= lo,
    key: [...keptRow, ...pendingRow],
  };
}
