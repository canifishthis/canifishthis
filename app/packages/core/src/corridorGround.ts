/**
 * (T1541, owner 2026-12-11 "Needs the green woods") THE GEOMETRY OF THE MAP'S GROUND ROUND THE SAVED CORRIDORS: where each
 * corridor's satellite may be drawn (its AREA), the paper over it outside the outlines, and the cut that takes the outlines
 * out of each basemap shape drawn again over it. The phone's map reads the basemap's shapes (`@app/map`
 * `native/corridorGround.ts`) and draws them (`native/corridorStyle.ts`); the cutting is here, pure.
 *
 * A style cannot clip a raster to a shape, nor cut a hole in a tile's fills. So each corridor's satellite is bounded to its
 * area: its box snapped out to the z11 tile grid (`GROUND_GRID_Z`: the first zoom satellite is drawn; the engine never
 * draws a tile of it from under that zoom), so at every zoom from there in, the satellite drawn is exactly the area.
 */
import pc, { type MultiPolygon, type Pair, type Polygon } from "polygon-clipping";
import { CORRIDOR_MIN_ZOOM, type MultiPolygonCoords } from "./corridors";

/** [west, south, east, north] */
export type GroundBox = [number, number, number, number];
export type { Pair };

/** The grid each area is snapped to: the first zoom any saved satellite is drawn at. */
export const GROUND_GRID_Z = CORRIDOR_MIN_ZOOM;
/** The deepest zoom the ground is read at (never past the archive's own top zoom: the shipped basemap's is z12), and the
 *  most tiles one read takes (past it, a zoom less). */
export const GROUND_READ_Z = 13;
export const GROUND_MAX_TILES = 256;

const clampLat = (lat: number) => Math.max(-85.05112878, Math.min(85.05112878, lat));

/** A tile's box, exact (the grid's own edges, never rounded degrees: the tiles in a snapped box are exactly its tiles). */
export function tileBox(z: number, x: number, y: number): GroundBox {
  const n = 2 ** z, lon = (i: number) => (i / n) * 360 - 180;
  const lat = (j: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI;
  return [lon(x), lat(y + 1), lon(x + 1), lat(y)];
}

function tileOf(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z, φ = (clampLat(lat) * Math.PI) / 180;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(φ) + 1 / Math.cos(φ)) / Math.PI) / 2) * n);
  return [Math.max(0, Math.min(n - 1, x)), Math.max(0, Math.min(n - 1, y))];
}

/** Every tile at `z` the box touches, row by row. */
export function tilesIn(b: Readonly<GroundBox>, z: number): [number, number, number][] {
  const [x0, y0] = tileOf(b[0], b[3], z), [x1, y1] = tileOf(b[2], b[1], z);
  const out: [number, number, number][] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([z, x, y]);
  return out;
}

/** A box snapped out to the `z` tile grid: the tiles it touches, as one box. */
export function snapBox(b: Readonly<GroundBox>, z = GROUND_GRID_Z): GroundBox {
  const t = tilesIn(b, z), a = t[0]!, o = t[t.length - 1]!;
  const nw = tileBox(z, a[1], a[2]), se = tileBox(z, o[1], o[2]);
  return [nw[0], se[1], se[2], nw[3]];
}

/** Every tile at `z` in the areas, once. */
export function areaTiles(areas: readonly GroundBox[], z: number): [number, number, number][] {
  const seen = new Map<string, [number, number, number]>();
  // a snapped box's edges are tile edges: pulled in a hair, so the tiles beyond them are not counted
  const e = 1e-9;
  for (const a of areas) for (const t of tilesIn([a[0] + e, a[1] + e, a[2] - e, a[3] - e], z)) seen.set(t.join("/"), t);
  return [...seen.values()];
}

/** The zoom ONE corridor's area is read at: the deepest up to `GROUND_READ_Z` and the archive's `top` within the budget;
 *  null: not even its z11 tiles are (a river longer than any the budget was set for), so it gets the paper alone. */
export function groundReadZoom(area: GroundBox, top = GROUND_READ_Z): number | null {
  for (let z = Math.min(GROUND_READ_Z, top); z >= GROUND_GRID_Z; z--) if (areaTiles([area], z).length <= GROUND_MAX_TILES) return z;
  return null;
}

/** What is read for a set of areas: the zoom (the least of the corridors' own, so overlapping areas never draw a shape
 *  twice), the tiles, and the areas over the budget (by index: drawn with the paper alone, and said once). */
export function groundPlan(areas: readonly GroundBox[], top = GROUND_READ_Z):
    { z: number; tiles: [number, number, number][]; over: number[] } {
  const zs = areas.map((a) => groundReadZoom(a, top));
  const over = zs.flatMap((z, i) => (z === null ? [i] : []));
  const ok = zs.filter((z): z is number => z !== null);
  const z = ok.length ? Math.min(...ok) : GROUND_GRID_Z;
  return { z, tiles: areaTiles(areas.filter((_, i) => zs[i] !== null), z), over };
}

const boxPolygon = (b: GroundBox): Polygon => [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]];
const boxOf = (rings: readonly (readonly Pair[])[]): GroundBox => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
};
const meets = (a: GroundBox, b: GroundBox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
/** Even-odd: is the point inside the multipolygon? */
function inside(p: Pair, m: MultiPolygon): boolean {
  let hit = false;
  for (const poly of m) for (const ring of poly)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
}

/** The areas, the paper, and the cuts for one set of outlines. */
export interface GroundCut {
  /** each corridor's area, snapped to the z11 grid: its satellite's bounds */
  readonly areas: readonly GroundBox[];
  /** the areas less the outlines: the paper over the satellite */
  readonly plain: MultiPolygonCoords;
  /** a basemap shape (polygons, lon/lat) with the outlines taken out; empty: all of it was inside */
  polygons(p: Pair[][][]): Pair[][][];
  /** a basemap line with the stretches whose points fall inside an outline taken out */
  line(l: readonly Pair[]): Pair[][];
  /** the same cuts for the shapes of ONE tile: against the outlines' part in that tile alone (a long river's whole outline
   *  against every shape of every tile froze the phone, 2026-12-11), none at all in a tile no outline reaches */
  inTile(box: GroundBox): Pick<GroundCut, "polygons" | "line">;
}

/** THE CUT for a set of outlines (`Corridor.box` and `.shape`). Throws, named, when the clipping library refuses the
 *  outlines or the paper (the caller reports it and draws no satellite, W46). A basemap shape it refuses is dropped, the
 *  paper shows there, and `fail` is told (the caller says it once), never the whole ground lost for one shape. */
export function groundCut(outlines: readonly { box: Readonly<GroundBox>; shape: MultiPolygonCoords }[],
                          fail: (e: Error) => void = (e) => { throw e; },
                          difference: typeof pc.difference = pc.difference): GroundCut {
  const areas = outlines.map((o) => snapBox(o.box));
  const shapes = outlines.map((o) => o.shape.map((p) => p.map((r) => r.map(([x, y]) => [x, y] as Pair))) as MultiPolygon);
  let cut: MultiPolygon, plain: MultiPolygon;
  try {
    cut = shapes.length ? pc.union(shapes[0]!, ...shapes.slice(1)) : [];
    plain = areas.length ? pc.difference(pc.union(boxPolygon(areas[0]!), ...areas.slice(1).map(boxPolygon)), cut) : [];
  } catch (e) {
    throw new Error(`corridor ground: the paper round ${outlines.length} corridor(s) could not be cut: ${(e as Error).message}`);
  }
  return { areas, plain: plain as unknown as MultiPolygonCoords, ...cutsBy(cut, fail, difference),
           inTile(b) {
             if (!cut.length || !cut.some((p) => meets(boxOf(p), b))) return cutsBy([], fail, difference);
             try { return cutsBy(pc.intersection(cut, boxPolygon(b)), fail, difference); } catch (e) {
               // the tile's shapes all dropped: the paper shows in it
               fail(new Error(`corridor ground: the outlines in a tile could not be cut: ${(e as Error).message}`));
               return { polygons: () => [], line: () => [] };
             }
           } };
}

/** Where segment a-b crosses segment c-d, as a share of a-b (0..1); null: it does not. */
function crossAt(a: Pair, b: Pair, c: Pair, d: Pair): number | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (den === 0) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : null;
}

/** The polygon and line cuts by one multipolygon (no cut: every shape as it is). */
function cutsBy(cut: MultiPolygon, fail: (e: Error) => void, difference: typeof pc.difference): Pick<GroundCut, "polygons" | "line"> {
  const cutBoxes = cut.map((p) => boxOf(p));
  const near = (rings: readonly (readonly Pair[])[]) => { const b = boxOf(rings); return cutBoxes.some((c) => meets(c, b)); };
  const edges = cut.flatMap((poly) => poly.flatMap((ring) => ring.slice(1).map((p, i) => [ring[i]!, p] as [Pair, Pair])));
  return {
    polygons(p) {
      if (!cut.length || !near(p.flat())) return p;
      try { return difference(p as MultiPolygon, cut) as Pair[][][]; } catch (e) {
        fail(new Error(`corridor ground: a basemap shape could not be cut: ${(e as Error).message}`));
        return [];
      }
    },
    line(l) {
      if (!cut.length || !near([l])) return l.length > 1 ? [[...l]] : [];
      // each segment split where it crosses an outline's edge; a piece is kept when its middle is outside
      const out: Pair[][] = [];
      let cur: Pair[] = [];
      const end = () => { if (cur.length > 1) out.push(cur); cur = []; };
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1]!, b = l[i]!;
        const sb = boxOf([[a, b]]);
        const ts = [0, ...edges.filter(([c, d]) => meets(sb, boxOf([[c, d]]))).map(([c, d]) => crossAt(a, b, c, d))
                               .filter((t): t is number => t !== null).sort((x, y) => x - y), 1];
        for (let k = 1; k < ts.length; k++) {
          const at = (t: number): Pair => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          const p0 = at(ts[k - 1]!), p1 = at(ts[k]!);
          if (inside(at((ts[k - 1]! + ts[k]!) / 2), cut)) { end(); continue; }
          if (!cur.length) cur.push(p0);
          cur.push(p1);
        }
      }
      end();
      return out;
    },
  };
}
