/**
 * (T1541, owner 2026-12-11 "Needs the green woods") THE MAP'S GROUND ROUND THE SAVED CORRIDORS, for the Corridors layer:
 * outside a saved outline the map must look like the Map layer (its woods and park greens, land-use tints, sea), with the
 * saved satellite only inside.
 *
 * Each corridor's satellite is bounded to its AREA (`@app/core/corridor-ground`: its box snapped out to the z11 tile
 * grid). Over it, in the area and outside the outlines, the Map layer's ground is drawn again (`corridorStyle.ts`):
 *   plain     the area less the outlines, in the basemap's paper (`earth`'s colour);
 *   features  the basemap's own ground features in the area (`GROUND_LAYERS`: land cover, land use, water), read here from
 *             the phone's basemap archive (local: works offline), each clipped to its tile, with the outlines cut out (in
 *             core), for copies of the basemap's own layers to draw with their own paint.
 * Outside the areas the satellite is not drawn at all, and the real basemap shows.
 */
import { groundCut, groundPlan, GROUND_READ_Z, tileBox, type GroundBox, type Pair } from "@app/core/corridor-ground";
import type { MultiPolygonCoords } from "@app/core/corridors";
import { decodeTileProps } from "../mvt";
import { clipLine, clipRing, project, ringArea, type TileSource } from "../trace-geometry";

/** The basemap's source layers whose features are drawn again round a corridor (the ground under its roads). */
export const GROUND_LAYERS: ReadonlySet<string> = new Set(["landcover", "landuse", "water"]);
/** Each feature's own property names the copies' filters and paint read; names are left out (never drawn here). */
const keepProp = (k: string) => !k.startsWith("name") && !k.startsWith("pgf:");

/** The Map layer's ground round the drawn corridors (see the file's head). */
export interface CorridorGround {
  /** each corridor's area [west, south, east, north], snapped to the z11 grid: its satellite's bounds */
  readonly areas: readonly GroundBox[];
  /** the areas less the outlines: the paper over the satellite */
  readonly plain: MultiPolygonCoords;
  /** the basemap's ground features in the areas, outlines cut out; `_l` names each one's source layer */
  readonly features: readonly GroundFeature[];
  /** the zoom the features were read at */
  readonly z: number;
  /** what could not be drawn, to say once (W46): the corridors over the tile budget (paper alone round them), and the
   *  basemap shapes the clipping library refused (dropped: the paper shows there), with the first refusal's words */
  readonly over: readonly number[];
  readonly failed: number;
  readonly firstFailure: string | null;
}
export interface GroundFeature {
  readonly type: "Feature";
  readonly properties: Record<string, string | number | boolean>;
  readonly geometry: { type: "MultiPolygon"; coordinates: Pair[][][] } | { type: "MultiLineString"; coordinates: Pair[][] };
}

type Pt = [number, number];

/**
 * THE GROUND ROUND THE CORRIDORS (see the file's head), read from the basemap archive `src`. Throws, named, when a shape
 * cannot be cut or a tile cannot be read; the caller reports it and draws no satellite (W46).
 */
export async function corridorGround(src: TileSource & { maxZoom?: () => Promise<number> },
                                     outlines: readonly { box: Readonly<GroundBox>; shape: MultiPolygonCoords }[]):
    Promise<CorridorGround> {
  let failed = 0, firstFailure: string | null = null;
  const cut = groundCut(outlines, (e) => { failed += 1; firstFailure ??= e.message; });
  const { z, tiles, over } = groundPlan(cut.areas, src.maxZoom ? await src.maxZoom() : GROUND_READ_Z);
  const features: GroundFeature[] = [];
  for (const [tz, tx, ty] of tiles) {
    // (2026-12-11) one tile at a time, the JavaScript thread let go between them: a long river's ground is hundreds of
    // tiles, and read in one go it froze the phone's map
    await new Promise((r) => setTimeout(r, 0));
    const bytes = await src.tile(tz, tx, ty);
    if (!bytes) continue;
    const local = cut.inTile(tileBox(tz, tx, ty));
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
          const coords = local.polygons(polys);
          if (coords.length) features.push({ type: "Feature", properties, geometry: { type: "MultiPolygon", coordinates: coords } });
        } else if (f.type === 2) {
          const pieces = f.rings.flatMap((l) => clipLine(l as Pt[], ext)).flatMap((part) => local.line(part.map(at)));
          if (pieces.length) features.push({ type: "Feature", properties, geometry: { type: "MultiLineString", coordinates: pieces } });
        }
      }
    }
  }
  return { areas: cut.areas, plain: cut.plain, features, z, over, failed, firstFailure };
}
