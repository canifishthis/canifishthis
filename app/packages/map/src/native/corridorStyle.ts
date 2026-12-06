/**
 * (T1411 step 2) THE SATELLITE CORRIDORS' LAYERS, written into the phone's style (the owner's pick B, "Outline always,
 * plain outside"; what is drawn is decided in core, `@app/core/corridors` `corridorScene`, and handed in as `CorridorDraw`).
 *
 *   corridor-plain     the plain ground (`color.ui.basemap.ground`, the drawn map's own paper) over everything outside
 *                      the corridors, directly over the satellite and under the wash, the outside-BC mask and all of ours:
 *                      roads and land shading go, the rule lines, water and names stay on it. From the first saved zoom
 *                      (`CORRIDOR_MIN_ZOOM`); only while saved satellite is drawn (`CorridorDraw.plain`).
 *   corridor-outline   the ring round each kept corridor in the accent ("you chose this"), at every zoom: zoomed out the
 *                      ring closes on itself into a band under the river line. Under every water layer, so the river's
 *                      own colour stays on top. (Owner 2026-12-06: "bolder", to stand out on satellite) a thick accent
 *   corridor-outline-case  line on a wider case of the card colour under it, as the stretch being chosen is drawn.
 *   corridor-pending   the same ring in the faint grey while its download is not finished.
 *
 * PHONES ONLY, and why not `layers.source.json` (AGENTS rule 28): that file builds the one style the web draws too, and
 * the owner ruled corridors out of the web (2026-12-05); the layers live here, under `native/`, which no web file may
 * import (rule 34a, `tools/check-platform.mjs` rule 5), as the route overlay and look A's runtime layers live beside
 * `runtime-style.ts`. Colours are tokens by name (`resolveTheme`), never literals. The data is baked into the style: a
 * phone's GeoJSON source takes only the data its style declares (`style.ts`), and the list changes rarely.
 */
import { reportFailure } from "@app/core";
import { CORRIDOR_MIN_ZOOM, type CorridorDraw } from "@app/core/corridors";
import { SECTION_SOURCE_LAYERS } from "../sections";
import { resolveTheme } from "../style";

export const CORRIDOR_SOURCE = "corridors";
export const CORRIDOR_PLAIN_SOURCE = "corridor-plain";
export const CORRIDOR_LAYERS = { plain: "corridor-plain", outlineCase: "corridor-outline-case", outline: "corridor-outline",
                                 pending: "corridor-pending" } as const;

/** The ring's width by zoom, px: wide zoomed out, where it is the band under the river, a fine ring close in. */
const RING_WIDTH = ["interpolate", ["linear"], ["zoom"], 5, 5, 10, 3, 13, 2];
/** (owner 2026-12-06 "bolder") a kept corridor's ring, and the case under it: thick enough to stand out on satellite */
export const KEPT_WIDTH = ["interpolate", ["linear"], ["zoom"], 5, 7, 10, 5, 13, 4];
export const KEPT_CASE_WIDTH = ["interpolate", ["linear"], ["zoom"], 5, 10, 10, 8, 13, 7];

type Json = Record<string, unknown>;
type Style = { sources: Record<string, Json>; layers: { id: string; type?: string; source?: string; "source-layer"?: string }[] };

/** The first of our water layers: the rings go directly under it (and over the parks and boundaries). */
const isWater = (l: Style["layers"][number]) =>
  l.source === "water-copy" || (l.source === "atlas" && SECTION_SOURCE_LAYERS.includes(l["source-layer"] ?? ""));

/** The style with the corridors in it; the same object when there is nothing to draw. A style with no satellite layer or
 *  no water layer to place them by is reported (W46: never thrown while drawing) and drawn without them, never with the
 *  plain ground over everything or the rings over the rivers. */
export function withCorridors<S extends object>(style: S, draw: CorridorDraw | null | undefined, theme: string,
                                                report: (e: unknown) => void = reportFailure): S {
  if (!draw || (!draw.drawn.length && !draw.plain)) return style;
  const given = (style as S & Style).layers;
  const raster = given.map((l) => l.type).lastIndexOf("raster"), firstWater = given.findIndex(isWater);
  if (raster < 0 || firstWater < 0) {
    report(new Error(`corridors: the phone's style has no ${raster < 0 ? "satellite (raster)" : "water"} layer to place the corridor layers by (map/src/native/corridorStyle.ts)`));
    return style;
  }
  const s = { ...(style as S & Style) };
  const t = resolveTheme(theme);
  const features = draw.drawn.map((c) => ({
    type: "Feature" as const,
    properties: { pending: c.state !== "kept" },
    geometry: { type: "MultiPolygon" as const, coordinates: c.shape },
  }));
  s.sources = {
    ...s.sources,
    [CORRIDOR_SOURCE]: { type: "geojson", data: { type: "FeatureCollection", features } },
    ...(draw.plain ? { [CORRIDOR_PLAIN_SOURCE]: { type: "geojson", data: { type: "Feature", properties: {},
                       geometry: { type: "MultiPolygon", coordinates: draw.plain } } } } : {}),
  };
  const ring = (id: string, pending: boolean, colour: unknown, width: unknown = RING_WIDTH) => ({
    id, type: "line", source: CORRIDOR_SOURCE, filter: ["==", ["get", "pending"], pending],
    layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": colour, "line-width": width },
  });
  const plain = draw.plain ? [{ id: CORRIDOR_LAYERS.plain, type: "fill", source: CORRIDOR_PLAIN_SOURCE, minzoom: CORRIDOR_MIN_ZOOM,
                                paint: { "fill-color": t["color.ui.basemap.ground"], "fill-antialias": false } }] : [];
  const rings = [ring(CORRIDOR_LAYERS.pending, true, t["color.ui.faint"]),
                 ring(CORRIDOR_LAYERS.outlineCase, false, t["color.ui.card"], KEPT_CASE_WIDTH),
                 ring(CORRIDOR_LAYERS.outline, false, t["color.ui.accent"], KEPT_WIDTH)];
  const layers = [...s.layers];
  layers.splice(raster + 1, 0, ...(plain as Style["layers"]));
  layers.splice(layers.findIndex(isWater), 0, ...(rings as Style["layers"]));
  s.layers = layers;
  return s;
}
