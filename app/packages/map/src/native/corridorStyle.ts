/**
 * (T1411 step 2) THE SATELLITE CORRIDORS' LAYERS, written into the phone's style (the owner's pick B, "Outline always,
 * plain outside"; what is drawn is decided in core, `@app/core/corridors` `corridorScene`, and handed in as `CorridorDraw`).
 *
 *   corridor-imagery-N (T1541, owner 2026-12-11 "A: normal map outside", then "Needs the green woods") the saved satellite,
 *                      one raster per corridor, its source BOUNDED to the corridor's area (`corridorGround.ts`: its box
 *                      snapped out to the z11 tile grid), IN the drawn map: over the basemap's ground fills and under its
 *                      roads, buildings and boundaries, and under all of ours. The map's ground stays "map" (`@app/core`
 *                      `basemapInUse`): its colours and names are the Map layer's.
 *   corridor-plain     the basemap's own paper (`color.ui.basemap.ground`, Protomaps `earth`) over the satellite in the
 *                      areas and outside the outlines;
 *   corridor-ground-*  and over it a copy of each basemap ground layer from `earth` to the first road (land cover, woods
 *                      and parks, land use, water, the sea), on the basemap's own features in the areas with the outlines
 *                      cut out (`corridorGround.ts`, read from the phone's basemap archive: local, so offline too), with
 *                      each layer's own paint and filter. A style cannot clip a raster to a shape nor cut a hole in a
 *                      tile's fills; this is the cut. Outside: the Map layer exactly (the copies' shapes are the basemap's
 *                      at z13 or less); inside: the satellite. All from the first saved zoom (`CORRIDOR_MIN_ZOOM`), only
 *                      while saved satellite is drawn (`CorridorDraw.plain`) and the ground is read (a moment; until then
 *                      no satellite). Offline the satellite has the saved tiles alone.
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
import { GROUND_LAYERS, type CorridorGround } from "./corridorGround";

export const CORRIDOR_SOURCE = "corridors";
export const CORRIDOR_PLAIN_SOURCE = "corridor-plain";
export const CORRIDOR_DOT_SOURCE = "corridor-dots";
/** (T1541) the Map layer's ground drawn again round the corridors (`corridorGround.ts`), and its copies' id prefix */
export const CORRIDOR_GROUND_SOURCE = "corridor-ground";
export const CORRIDOR_GROUND_PREFIX = "corridor-ground-";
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
                                                report: (e: unknown) => void = reportFailure,
                                                ground: CorridorGround | null = null): S {
  if (!draw || (!draw.drawn.length && !draw.plain)) return style;
  const given = (style as S & Style).layers;
  const raster = given.map((l) => l.type).lastIndexOf("raster"), firstWater = given.findIndex(isWater);
  // (T1541) the basemap's first road: the satellite goes under it, over the basemap's ground fills
  const firstRoad = given.findIndex((l) => l.id.startsWith(FIRST_ROAD)), earth = given.findIndex((l) => l.id === "earth");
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
  };
  const ring = (id: string, pending: boolean, colour: unknown, width: unknown = RING_WIDTH) => ({
    id, type: "line", source: CORRIDOR_SOURCE, filter: ["==", ["get", "pending"], pending], minzoom: CORRIDOR_DOT_ZOOM,
    layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": colour, "line-width": width },
  });
  if (draw.plain && (firstRoad < 0 || earth < 0 || earth > firstRoad))
    report(new Error(`corridors: the phone's style has no basemap ${earth < 0 ? "ground (\"earth\")" : `road ("${FIRST_ROAD}…") after its ground`} to put the saved satellite between; drawn without it (map/src/native/corridorStyle.ts)`));
  const sat = given[raster]!;
  // (T1541) the saved satellite, bounded to each corridor's area, then the Map layer's ground over it outside the outlines
  // (`corridorGround.ts`); until the ground is read (a moment, from the phone's own basemap), no satellite is drawn
  const plain = draw.plain && ground && firstRoad >= 0 && earth >= 0 && earth < firstRoad
    ? groundLayers(s, given, sat, earth, firstRoad, ground, t["color.ui.basemap.ground"]) : [];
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

/** A basemap filter, with the copy's own source layer (`_l`) added: legacy filters stay legacy, expressions stay
 *  expressions (the style spec does not mix the two in one filter). */
export function copyFilter(f: unknown, sourceLayer: string): unknown[] {
  const legacy = !Array.isArray(f) || !JSON.stringify(f).includes('["get"');
  const own = legacy ? ["==", "_l", sourceLayer] : ["==", ["get", "_l"], sourceLayer];
  return f == null ? own : ["all", own, f];
}

/** (T1541) The satellite's sources (one per area, bounded), the paper, the ground's source, and the layers in order:
 *  satellite, paper, then a copy of each basemap ground layer from `earth` to the first road, on the ground's features. */
function groundLayers(s: Style, given: Style["layers"], sat: Style["layers"][number], earth: number, firstRoad: number,
                      ground: CorridorGround, paper: unknown): Style["layers"] {
  const satSource = s.sources[sat.source ?? ""] ?? {};
  const base = given[earth]!.source;
  // bounded to the area, and never a tile from under the first zoom drawn: a lower tile (the engine draws a parent while
  // its children load) would reach past the area's z11 grid
  const bounded = boundedTiles(satSource);
  // (the bounds a hair inside the area: on a tile edge exactly, the engine also takes the tiles that only touch it)
  ground.areas.forEach((a, i) => { s.sources[`${CORRIDOR_LAYERS.imagery}-${i}`] = { ...bounded, bounds: insideBy(a), minzoom: CORRIDOR_MIN_ZOOM }; });
  s.sources[CORRIDOR_PLAIN_SOURCE] = { type: "geojson", data: { type: "Feature", properties: {},
                                       geometry: { type: "MultiPolygon", coordinates: ground.plain } } };
  s.sources[CORRIDOR_GROUND_SOURCE] = { type: "geojson", data: { type: "FeatureCollection", features: ground.features } };
  const paint = { ...((sat as { paint?: object }).paint ?? {}) };
  const copies = given.slice(earth + 1, firstRoad)
    .filter((l) => l.source === base && GROUND_LAYERS.has(l["source-layer"] ?? "") && (l.type === "fill" || l.type === "line"))
    .map((l) => {
      const { "source-layer": sl, filter, ...rest } = l as typeof l & { filter?: unknown };
      // a fill's pieces meet at the read tiles' edges: no antialiased edge, so no hairline where two pieces meet
      const paint = l.type === "fill" ? { ...((l as { paint?: object }).paint ?? {}), "fill-antialias": false } : (l as { paint?: object }).paint;
      return { ...rest, paint, id: `${CORRIDOR_GROUND_PREFIX}${l.id}`, source: CORRIDOR_GROUND_SOURCE,
               filter: copyFilter(filter, sl!), minzoom: Math.max(CORRIDOR_MIN_ZOOM, (l as { minzoom?: number }).minzoom ?? 0) };
    });
  return [
    ...ground.areas.map((_, i) => ({ id: `${CORRIDOR_LAYERS.imagery}-${i}`, type: "raster", source: `${CORRIDOR_LAYERS.imagery}-${i}`,
                                      minzoom: CORRIDOR_MIN_ZOOM, paint })),
    { id: CORRIDOR_LAYERS.plain, type: "fill", source: CORRIDOR_PLAIN_SOURCE, minzoom: CORRIDOR_MIN_ZOOM,
      paint: { "fill-color": paper, "fill-antialias": false } },
    ...copies,
  ] as Style["layers"];
}

/**
 * (T1541) A satellite source the engine bounds: its tiles named in the style. A source read by a TileJSON url (the phone's
 * Mapbox Satellite, `mapbox://mapbox.satellite`) takes its bounds and zooms from the TileJSON (the whole world, from z0),
 * never the style's (measured on the test phone 2026-12-11: the satellite went on past the area). So the tileset's own
 * tiles template, in the engine's canonical form (`mapbox://tiles/<tileset>/{z}/{x}/{y}{ratio}.webp`, the form its cache
 * and tile regions key a raster tile by), stands in for the url. A source with tiles already (Esri's): as it is.
 */
export function boundedTiles(src: Record<string, unknown>): Record<string, unknown> {
  const url = src.url;
  if (typeof url !== "string" || !url.startsWith("mapbox://") || url.startsWith("mapbox://tiles/")) return src;
  const { url: _url, ...rest } = src;
  return { ...rest, tiles: [`mapbox://tiles/${url.slice("mapbox://".length)}/{z}/{x}/{y}{ratio}.webp`] };
}

/** A box pulled in by a millionth of a degree (about 10 cm) on each side. */
export const insideBy = (a: readonly number[], e = 1e-6) => [a[0]! + e, a[1]! + e, a[2]! - e, a[3]! - e];
