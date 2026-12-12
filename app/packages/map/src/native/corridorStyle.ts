/**
 * (T1411 step 2) THE SATELLITE CORRIDORS' LAYERS, written into the phone's style (the owner's pick B, "Outline always,
 * plain outside"; what is drawn is decided in core, `@app/core/corridors` `corridorScene`, and handed in as `CorridorDraw`).
 *
 *   corridor-imagery   (T1541, owner 2026-12-11 "A: normal map outside": the Corridors layer keeps "the same basemap as the
 *                      default layer") the satellite, IN the drawn map: over the basemap's ground fills (its earth, parks,
 *                      landuse, sea) and under its roads, buildings and boundaries, and under all of ours. The map's ground
 *                      stays "map" (`@app/core` `basemapInUse`): its colours and names are the Map layer's.
 *   corridor-plain     the basemap's own paper (`color.ui.basemap.ground`, Protomaps `earth`) over the satellite outside the
 *                      corridors, right above it: outside, the map reads as the Map layer (roads, buildings, our parks,
 *                      lakes, streams, rule lines and names), less the basemap's own park, landuse and sea fills, which are
 *                      under the satellite. A style cannot clip a raster to a shape, nor cut a hole in a tile's fills, so
 *                      the cut is this one fill (measured 2026-12-11: at z11 and up Protomaps' landcover is faded out, its
 *                      opaque ground is earth, parks, landuse and water). Both from the first saved zoom
 *                      (`CORRIDOR_MIN_ZOOM`); only while saved satellite is drawn (`CorridorDraw.plain`). Offline the
 *                      satellite has the saved tiles alone; the paper is local.
 *   corridor-outline   the ring round each kept corridor in the accent ("you chose this"), at every zoom: zoomed out the
 *                      ring closes on itself into a band under the river line. Under every water layer, so the river's
 *                      own colour stays on top. (Owner 2026-12-06: "bolder", to stand out on satellite) a thick accent
 *   corridor-outline-case  line on a wider case of the card colour under it, as the stretch being chosen is drawn.
 *   corridor-pending   the same ring in the faint grey while its download is not finished.
 *   corridor-dot       (T1501, owner 2026-12-09: "when zoomed out show a dot (with grouping for neighbouring items if multiple
 *   corridor-group     near by when really zoomed out) then when you zoom in you get outline") below `CORRIDOR_DOT_ZOOM` each
 *   corridor-count     corridor is a dot (accent, grey while downloading) and the rings are not drawn; up to
 *                      `CORRIDOR_CLUSTER_MAX_ZOOM` near dots are one group, a larger dot with the count on it.
 *
 * Drawn only in the Layers sheet's Corridors layer (`corridorScene`: no other layer hands a `CorridorDraw`).
 *
 * PHONES ONLY, and why not `layers.source.json` (AGENTS rule 28): that file builds the one style the web draws too, and
 * the owner ruled corridors out of the web (2026-12-05); the layers live here, under `native/`, which no web file may
 * import (rule 34a, `tools/check-platform.mjs` rule 5), as the route overlay and look A's runtime layers live beside
 * `runtime-style.ts`. Colours are tokens by name (`resolveTheme`), never literals. The data is baked into the style: a
 * phone's GeoJSON source takes only the data its style declares (`style.ts`), and the list changes rarely.
 */
import { reportFailure } from "@app/core";
import { CORRIDOR_CLUSTER_MAX_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_MIN_ZOOM, corridorDot, type CorridorDraw } from "@app/core/corridors";
import { SECTION_SOURCE_LAYERS } from "../sections";
import { resolveTheme } from "../style";

export const CORRIDOR_SOURCE = "corridors";
export const CORRIDOR_PLAIN_SOURCE = "corridor-plain";
export const CORRIDOR_DOT_SOURCE = "corridor-dots";
export const CORRIDOR_LAYERS = { imagery: "corridor-imagery", plain: "corridor-plain", outlineCase: "corridor-outline-case", outline: "corridor-outline",
                                 pending: "corridor-pending", dot: "corridor-dot", group: "corridor-group",
                                 count: "corridor-count" } as const;
/** (T1541) The basemap's first road layer (Protomaps: `roads_tunnels_other_casing`): the saved satellite goes under it. */
const FIRST_ROAD = "roads_tunnels";
/** The dots' look, px: a dot as wide as the kept ring's band, a group larger, each on a ring of the card colour. */
const DOT_R = 6, GROUP_R = 11, DOT_EDGE = 2;
/** A group's count: the face the phone's style already carries (the spot marks'), the smallest map text (`TYPE.pill`). */
const COUNT_FONT = ["Noto Sans Medium"], COUNT_SIZE = 12;
/** Near dots within this many px are one group. */
const GROUP_RADIUS = 40;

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
  // (T1541) the basemap's first road: the satellite goes under it, over the basemap's ground fills
  const firstRoad = given.findIndex((l) => l.id.startsWith(FIRST_ROAD));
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
    // (T1501) one dot per corridor, grouped by the engine's own clustering while far out
    [CORRIDOR_DOT_SOURCE]: { type: "geojson", cluster: true, clusterMaxZoom: CORRIDOR_CLUSTER_MAX_ZOOM, clusterRadius: GROUP_RADIUS,
                             data: { type: "FeatureCollection", features: draw.drawn.map((c) => ({
                               type: "Feature" as const, properties: { pending: c.state !== "kept" },
                               geometry: { type: "Point" as const, coordinates: corridorDot(c) } })) } },
    ...(draw.plain ? { [CORRIDOR_PLAIN_SOURCE]: { type: "geojson", data: { type: "Feature", properties: {},
                       geometry: { type: "MultiPolygon", coordinates: draw.plain } } } } : {}),
  };
  const ring = (id: string, pending: boolean, colour: unknown, width: unknown = RING_WIDTH) => ({
    id, type: "line", source: CORRIDOR_SOURCE, filter: ["==", ["get", "pending"], pending], minzoom: CORRIDOR_DOT_ZOOM,
    layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": colour, "line-width": width },
  });
  if (draw.plain && firstRoad < 0)
    report(new Error(`corridors: the phone's style has no basemap road ("${FIRST_ROAD}…") to put the saved satellite under; drawn on the paper alone (map/src/native/corridorStyle.ts)`));
  const sat = given[raster]!;
  const plain = draw.plain && firstRoad >= 0 ? [
    { id: CORRIDOR_LAYERS.imagery, type: "raster", source: sat.source, minzoom: CORRIDOR_MIN_ZOOM, paint: { ...((sat as { paint?: object }).paint ?? {}) } },
    { id: CORRIDOR_LAYERS.plain, type: "fill", source: CORRIDOR_PLAIN_SOURCE, minzoom: CORRIDOR_MIN_ZOOM,
      paint: { "fill-color": t["color.ui.basemap.ground"], "fill-antialias": false } }] : [];
  const rings = [ring(CORRIDOR_LAYERS.pending, true, t["color.ui.faint"]),
                 ring(CORRIDOR_LAYERS.outlineCase, false, t["color.ui.card"], KEPT_CASE_WIDTH),
                 ring(CORRIDOR_LAYERS.outline, false, t["color.ui.accent"], KEPT_WIDTH)];
  const grouped = ["has", "point_count"];
  const dots = [
    { id: CORRIDOR_LAYERS.dot, type: "circle", source: CORRIDOR_DOT_SOURCE, maxzoom: CORRIDOR_DOT_ZOOM, filter: ["!", grouped],
      paint: { "circle-radius": DOT_R, "circle-color": ["case", ["get", "pending"], t["color.ui.faint"], t["color.ui.accent"]],
               "circle-stroke-width": DOT_EDGE, "circle-stroke-color": t["color.ui.card"] } },
    { id: CORRIDOR_LAYERS.group, type: "circle", source: CORRIDOR_DOT_SOURCE, maxzoom: CORRIDOR_DOT_ZOOM, filter: grouped,
      paint: { "circle-radius": GROUP_R, "circle-color": t["color.ui.accent"], "circle-stroke-width": DOT_EDGE,
               "circle-stroke-color": t["color.ui.card"] } },
    { id: CORRIDOR_LAYERS.count, type: "symbol", source: CORRIDOR_DOT_SOURCE, maxzoom: CORRIDOR_DOT_ZOOM, filter: grouped,
      layout: { "text-field": ["to-string", ["get", "point_count"]], "text-font": COUNT_FONT, "text-size": COUNT_SIZE,
                "text-allow-overlap": true, "text-ignore-placement": true },
      paint: { "text-color": t["color.ui.card"] } },
  ];
  const layers = [...s.layers];
  if (plain.length) layers.splice(firstRoad, 0, ...(plain as Style["layers"]));
  layers.splice(layers.findIndex(isWater), 0, ...(rings as Style["layers"]));
  // the dots over everything of ours: a place marker, never under a river line
  layers.push(...(dots as Style["layers"]));
  s.layers = layers;
  return s;
}
