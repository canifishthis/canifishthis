/**
 * (T1796, owner 2026-12-31 "Both in 1.1") THE RIVER PLACES ANGLERS KNOW BY NAME: pools, bars, runs, canyons, rapids and falls, as a
 * small dark diamond with a paper edge from z11 and the name beside it from z12 (owner 2026-12-23, look "A: Mark and name").
 * COLOURLESS ON PURPOSE: a colour on this map is an answer, and a name is only a reference, never a place one may fish.
 *
 * The list is data in this package (`river-places.json`, as the towns are in `towns.json`): a GeoJSON source with its data inline, so
 * no tiles and no data build carry it. The layer's switch is the group `river_places` (`layers.source.json` `$runtimeGroups`).
 */
import type { GeneratedImage } from "./images";
import { rgb } from "./raster";
import PLACES from "./river-places.json" with { type: "json" };
import type { Tokens } from "./style";

export const RIVER_PLACE_SOURCE = "river-places";
/** The names' layer. */
export const RIVER_PLACES = "river-places";
/** The marks' layer: a layer of its own, under every other mark and name, and taking no room from them. */
export const RIVER_PLACE_MARKS = "river-place-marks";
export const RIVER_PLACE_IMAGE = "river-place";
/** The zoom the names join the marks at (the marks: `RIVER_PLACE_Z`, @app/core). */
export const RIVER_PLACE_NAME_ZOOM = 12;

type Row = readonly [name: string, lon: number, lat: number, ref?: string];
export interface RiverPlace { name: string; lon: number; lat: number; source: "bcfj" | "osm" | "bcgn" }

const rows = (source: RiverPlace["source"], list: readonly (readonly (string | number)[])[]): RiverPlace[] =>
  (list as unknown as readonly Row[]).map(([name, lon, lat]) => ({ name, lon, lat, source }));
export const RIVER_PLACE_LIST: readonly RiverPlace[] =
  [...rows("bcfj", Object.values(PLACES.bcfj).flat()), ...rows("osm", PLACES.osm), ...rows("bcgn", PLACES.bcgn)];

export const RIVER_PLACE_DATA = { type: "FeatureCollection", features: RIVER_PLACE_LIST.map((p) => (
  { type: "Feature", properties: { name: p.name }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) } as const;

export const riverPlaceSources = (): Record<string, Record<string, unknown>> =>
  ({ [RIVER_PLACE_SOURCE]: { type: "geojson", data: RIVER_PLACE_DATA } });

/**
 * The marks: always drawn, and never in another mark's way. With the names in one layer they were placed before the flow arrows,
 * the fish obstacles and the basemap's and the areas' names, and each diamond took their room: a dam, an arrow or a park's name near
 * a place was not drawn. `icon-ignore-placement` gives the room back; the layer's place, the first of the symbols (`runtime-style.ts`),
 * draws those marks and names over a diamond they meet. Hidden until a look turns its group on, as a switched layer of the generated
 * style is.
 */
export function riverPlaceMarksLayer(minzoom: number) {
  return {
    id: RIVER_PLACE_MARKS, type: "symbol" as const, source: RIVER_PLACE_SOURCE, minzoom,
    layout: { visibility: "none" as const, "icon-image": RIVER_PLACE_IMAGE, "icon-allow-overlap": true, "icon-ignore-placement": true },
    paint: {},
  };
}

/** The names, hidden with the marks: each gives way to a water's, and is placed before the basemap's towns and roads. */
export function riverPlacesLayer(t: Tokens) {
  return {
    id: RIVER_PLACES, type: "symbol" as const, source: RIVER_PLACE_SOURCE, minzoom: RIVER_PLACE_NAME_ZOOM,
    layout: { visibility: "none" as const,
              "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11.5, 15, 13.5],
              // beside the mark, on the side with room (one fixed side lost most names to the river's own)
              "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.85, "text-justify": "auto" as const,
              "text-max-width": 9 },
    paint: { "text-color": t["color.ui.ink"] as string, "text-halo-color": t["color.outside"] as string, "text-halo-width": 1.6 },
  };
}

/** The diamond: 18 px across at 3x, `ink` inside a `paper` edge. */
export function riverPlaceImage(ink: string, paper: string): Omit<GeneratedImage, "id"> {
  const n = 54, inner = 18, outer = 26;
  const [ir, ig, ib] = rgb(ink, [0, 0, 0]);
  const [pr, pg, pb] = rgb(paper, [255, 255, 255]);
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const d = (Math.abs(i + 0.5 - n / 2) + Math.abs(j + 0.5 - n / 2));
      const cover = (r: number) => Math.max(0, Math.min(1, 0.5 - (d - r) / Math.SQRT2));
      const a = cover(inner), alpha = cover(outer);
      if (alpha <= 0) continue;
      const k = (j * n + i) * 4;
      data[k] = Math.round(ir * a + pr * (1 - a));
      data[k + 1] = Math.round(ig * a + pg * (1 - a));
      data[k + 2] = Math.round(ib * a + pb * (1 - a));
      data[k + 3] = Math.round(255 * alpha);
    }
  return { width: n, height: n, data, pixelRatio: 3 };
}
