/**
 * (T1541, owner 2026-12-11 "Needs the green woods") THE MAP'S GROUND ROUND THE SAVED CORRIDORS, for the Corridors layer:
 * outside a saved outline the map must look like the Map layer (its woods and park greens, land-use tints, sea), with the
 * saved satellite only inside.
 *
 * A style cannot clip a raster to a shape, nor cut a hole in a tile's fills. So the satellite is bounded instead: each
 * corridor's satellite source is limited to its AREA, its box snapped out to the z11 tile grid (`GROUND_GRID_Z`: the
 * imagery's 256 px tiles at the first zoom satellite is drawn, so at every zoom from there in, the satellite drawn is
 * exactly the area). Over it, in the area and outside the outlines, the Map layer's ground is drawn again:
 *   plain     the area less the outlines, in the basemap's paper (`earth`'s colour);
 *   features  the basemap's own ground features in the area (`GROUND_LAYERS`: land cover, land use, water), read from the
 *             phone's basemap archive (local: works offline), each clipped to its tile and with the outlines cut out,
 *             for copies of the basemap's own layers (`corridorStyle.ts`) to draw with their own paint.
 * Outside the areas the satellite is not drawn at all, and the real basemap shows.
 */
import pc, { type MultiPolygon, type Pair, type Polygon } from "polygon-clipping";
import { CORRIDOR_MIN_ZOOM, type MultiPolygonCoords } from "@app/core/corridors";
import { decodeTileProps } from "../mvt";
import { clipLine, clipRing, project, tilesCovering, type Bbox, type TileSource } from "../trace-geometry";

/** The grid each area is snapped to: the first zoom any satellite is drawn at (the imagery's tiles are 256 px). */
export const GROUND_GRID_Z = CORRIDOR_MIN_ZOOM;
/** The basemap's source layers whose features are drawn again round a corridor (the ground under its roads). */
export const GROUND_LAYERS: ReadonlySet<string> = new Set(["landcover", "landuse", "water"]);
/** The deepest zoom the ground is read at (never past the archive's own top zoom: the shipped basemap's is z12), and the
 *  most tiles one read takes (past it, a zoom less). */
export const GROUND_READ_Z = 13;
export const GROUND_MAX_TILES = 256;
/** Each feature's own property names the copies' filters and paint read; names are left out (never drawn here). */
const keepProp = (k: string) => !k.startsWith("name") && !k.startsWith("pgf:");

/** The Map layer's ground round the drawn corridors (see the file's head). */
export interface CorridorGround {
  /** each corridor's area [west, south, east, north], snapped to the z11 grid: its satellite's bounds */
  readonly areas: readonly Bbox[];
  /** the areas less the outlines: the paper over the satellite */
  readonly plain: MultiPolygonCoords;
  /** the basemap's ground features in the areas, outlines cut out; `_l` names each one's source layer */
  readonly features: readonly GroundFeature[];
  /** the zoom the features were read at */
  readonly z: number;
}
export interface GroundFeature {
  readonly type: "Feature";
  readonly properties: Record<string, string | number | boolean>;
  readonly geometry: { type: "MultiPolygon"; coordinates: Pair[][][] } | { type: "MultiLineString"; coordinates: Pair[][] };
}

type Pt = [number, number];

/** A tile's box [west, south, east, north]. */
export function tileBox(z: number, x: number, y: number): Bbox {
  // exact (never `project`'s rounded degrees): the edges are the tile grid's own, so the tiles in a box are exactly its tiles
  const n = 2 ** z, lon = (i: number) => (i / n) * 360 - 180;
  const lat = (j: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI;
  return [lon(x), lat(y + 1), lon(x + 1), lat(y)];
}

/** A box snapped out to the `z` tile grid: the tiles it touches, as one box. */
export function snapBox(b: Readonly<Bbox>, z = GROUND_GRID_Z): Bbox {
  const t = tilesCovering([...b] as Bbox, z), a = t[0]!, o = t[t.length - 1]!;
  const nw = tileBox(z, a[1], a[2]), se = tileBox(z, o[1], o[2]);
  return [nw[0], se[1], se[2], nw[3]];
}

const boxPolygon = (b: Bbox): Polygon => [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]];
const boxOf = (pts: readonly (readonly Pt[])[]): Bbox => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const r of pts) for (const [x, y] of r) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
};
const meets = (a: Bbox, b: Bbox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
/** Twice the signed area in tile units (y down): positive is an MVT exterior ring. */
const ringArea = (r: readonly Pt[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] - r[i]![0]) * (r[j]![1] + r[i]![1]);
  return a;
};
/** Even-odd: is the point inside the multipolygon? */
function inside(p: Pt, m: MultiPolygon): boolean {
  let hit = false;
  for (const poly of m) for (const ring of poly)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
}

/** The zoom the areas' tiles are read at: the deepest up to `GROUND_READ_Z` within `GROUND_MAX_TILES`. */
export function groundReadZoom(areas: readonly Bbox[], top = GROUND_READ_Z): number {
  for (let z = Math.min(GROUND_READ_Z, top); z > GROUND_GRID_Z; z--) if (areaTiles(areas, z).length <= GROUND_MAX_TILES) return z;
  return GROUND_GRID_Z;
}
/** Every tile at `z` in the areas, once. */
export function areaTiles(areas: readonly Bbox[], z: number): [number, number, number][] {
  const seen = new Map<string, [number, number, number]>();
  for (const a of areas) {
    // the snapped box's edges are tile edges: pulled in a hair, so the tiles beyond them are not counted
    const e = 1e-9;
    for (const t of tilesCovering([a[0] + e, a[1] + e, a[2] - e, a[3] - e], z)) seen.set(t.join("/"), t);
  }
  return [...seen.values()];
}

/**
 * THE GROUND ROUND THE CORRIDORS (see the file's head), read from the basemap archive `src`. Throws, named, when the
 * clipping library refuses a shape or a tile cannot be read; the caller reports it and draws no satellite (W46).
 */
export async function corridorGround(src: TileSource & { maxZoom?: () => Promise<number> }, outlines: readonly { box: Readonly<Bbox>; shape: MultiPolygonCoords }[]):
    Promise<CorridorGround> {
  const areas = outlines.map((o) => snapBox(o.box));
  const cutShapes = outlines.map((o) => o.shape.map((p) => p.map((r) => r.map(([x, y]) => [x, y] as Pair))) as MultiPolygon);
  const cut: MultiPolygon = cutShapes.length ? pc.union(cutShapes[0]!, ...cutShapes.slice(1)) : [];
  const cutBoxes = cut.map((p) => boxOf(p as Pt[][]));
  let plain: MultiPolygon;
  try {
    plain = pc.difference(pc.union(boxPolygon(areas[0]!), ...areas.slice(1).map(boxPolygon)), cut);
  } catch (e) {
    throw new Error(`corridor ground: the paper round ${outlines.length} corridor(s) could not be cut: ${(e as Error).message}`);
  }
  const z = groundReadZoom(areas, src.maxZoom ? await src.maxZoom() : GROUND_READ_Z);
  const features: GroundFeature[] = [];
  for (const [tz, tx, ty] of areaTiles(areas, z)) {
    const bytes = await src.tile(tz, tx, ty);
    if (!bytes) continue;
    for (const layer of decodeTileProps(bytes, GROUND_LAYERS, keepProp)) {
      const ext = layer.extent, at = (p: Pt) => project(tz, tx, ty, ext, p) as Pair;
      for (const f of layer.features) {
        const properties = { ...f.props, _l: layer.name };
        if (f.type === 3) {
          // MVT rings: each exterior (positive area) starts a polygon, the holes after it are its own
          const polys: Pair[][][] = [];
          let open = false;                  // the last exterior is in the tile: its holes are kept with it
          for (const r of f.rings) {
            const outer = ringArea(r as Pt[]) > 0, c = clipRing(r as Pt[], ext);
            if (outer) open = c.length > 0;
            if (!c.length || (!outer && !open)) continue;
            if (outer) polys.push([c.map(at)]); else polys[polys.length - 1]!.push(c.map(at));
          }
          if (!polys.length) continue;
          let coords: Pair[][][] = polys;
          if (cut.length && cutBoxes.some((b) => meets(b, boxOf(polys.flat() as Pt[][])))) {
            try { coords = pc.difference(polys as MultiPolygon, cut) as Pair[][][]; } catch (e) {
              throw new Error(`corridor ground: a ${layer.name} shape in tile ${tz}/${tx}/${ty} could not be cut: ${(e as Error).message}`);
            }
          }
          if (coords.length) features.push({ type: "Feature", properties, geometry: { type: "MultiPolygon", coordinates: coords } });
        } else if (f.type === 2) {
          // a line: its pieces in the tile, less the stretches whose points fall inside an outline
          const pieces: Pair[][] = [];
          for (const l of f.rings) for (const part of clipLine(l as Pt[], ext)) {
            const ll = part.map(at);
            const test = cut.length && cutBoxes.some((b) => meets(b, boxOf([ll as Pt[]])));
            let cur: Pair[] = [];
            for (const p of ll) {
              if (test && inside(p as Pt, cut)) { if (cur.length > 1) pieces.push(cur); cur = []; } else cur.push(p);
            }
            if (cur.length > 1) pieces.push(cur);
          }
          if (pieces.length) features.push({ type: "Feature", properties, geometry: { type: "MultiLineString", coordinates: pieces } });
        }
      }
    }
  }
  return { areas, plain: plain as unknown as MultiPolygonCoords, features, z };
}
