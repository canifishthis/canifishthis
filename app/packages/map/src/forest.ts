/**
 * (T1443) THE FOREST AS ONE PICTURE LAYER, the way Windy keeps its world map small (owner 2026-12-06, T1324 pick D).
 *
 * The basemap no longer carries wood and forest as vectors (59 MB of its 157): `pipeline/deliver/tiles/forest.py` draws
 * them once into `forest.pmtiles`, z0-10 PNG tiles of one baked colour whose alpha is coverage (~9 MB), and both maps
 * enlarge the z10 tile above z10. This puts it back where the vector wood was: right over the basemap's `landuse_park`,
 * under its water, roads and labels, and under the satellite rasters (which cover the drawn ground whole).
 *
 * Its colour is Protomaps' light wood. Light and colour-blind draw it as it is; dark greys and dims it on the engine
 * (`shade.forest.saturation` / `shade.forest.brightness`: `raster-saturation`, `raster-brightness-max`, which MapLibre
 * and Mapbox both have), so one file serves every theme (owner 2026-12-08, option A).
 *
 * Drawn only when the app names the archive (`TileEndpoints.forest`): a release without one draws no forest, never
 * a request for a file that is not there.
 */
import { MAP_STYLE, type Tokens } from "./style";
import type { TileEndpoints } from "./endpoints";
import type { TileAccess } from "./tile-access";

/** The source and layer id (`layers.source.json`). */
export const FOREST = "forest";
/** The landuse kinds the picture draws: the basemap ships none of them (`pipeline/deliver/tiles/basemap.py`). */
export const FOREST_KINDS = ["wood", "forest"] as const;
/** The basemap layer the picture goes directly over (Protomaps' green fills, where the vector wood was drawn). */
export const FOREST_OVER = "landuse_park";

const num = (t: Tokens, k: string): number => {
  const v = Number((t as Record<string, unknown>)[k]);
  if (!Number.isFinite(v)) throw new Error(`forest: token ${k} missing from the theme`);
  return v;
};

/** The `forest` source: the style's own (`layers.source.json`) at the app's archive, or none without one. */
export function forestSources(at: TileEndpoints, tiles: TileAccess): Record<string, Record<string, unknown>> {
  if (!at.forest) return {};
  const own = (MAP_STYLE.sources as unknown as Record<string, { tileSize?: number; maxzoom?: number }>)[FOREST];
  if (!own) throw new Error("forest: layers.source.json declares no `forest` source");
  return { [FOREST]: { type: "raster", url: tiles.archive(at.forest), tileSize: own.tileSize, maxzoom: own.maxzoom } };
}

/** The forest layer's paint: the vector wood's fade (0 at z6 to `opacity.ground.cover` at z11) and the theme's shade. */
export function forestPaint(t: Tokens): Record<string, unknown> {
  return {
    "raster-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0, 11, num(t, "opacity.ground.cover")],
    "raster-saturation": num(t, "shade.forest.saturation"),
    "raster-brightness-max": num(t, "shade.forest.brightness"),
    // a tile that arrives is drawn at once, as the vector wood was: no fade-in flicker while panning
    "raster-fade-duration": 0,
  };
}

/** `below` (the basemap's layers under its labels) with the forest layer right over `landuse_park`, when drawn. */
export function withForest<L extends { id: string }>(below: L[], t: Tokens, at: TileEndpoints): L[] {
  if (!at.forest) return below;
  const own = (MAP_STYLE.layers as { id: string; source?: string; layout?: unknown }[]).find((l) => l.id === FOREST);
  if (!own) throw new Error("forest: layers.source.json declares no `forest` layer");
  const layer = { id: FOREST, type: "raster", source: FOREST, layout: own.layout, paint: forestPaint(t) } as unknown as L;
  const i = below.findIndex((l) => l.id === FOREST_OVER);
  if (i < 0) throw new Error(`forest: the basemap has no ${FOREST_OVER} layer to draw the forest over`);
  return [...below.slice(0, i + 1), layer, ...below.slice(i + 1)];
}

/** A raster of ours drawn in the ground (`ground: true` in `layers.source.json`), never with the imagery. */
export const isGroundSource = (id: string | undefined): boolean =>
  !!id && !!(MAP_STYLE.sources as unknown as Record<string, { ground?: boolean }>)[id]?.ground;
