/**
 * Composing the style the renderer actually gets: a basemap underneath, our water on top.
 *
 * Two archives, deliberately:
 *   basemap  a Protomaps build of OpenStreetMap for BC (data/source/protomaps/basemap.pmtiles) — earth, roads,
 *            landcover, places. Generic, replaceable, and NOT ours to style; the flavour
 *            comes from @protomaps/basemaps so it looks like every other OSM map, which is
 *            the point. A fisherman should recognise the ground before they read our water.
 *   atlas    our pipeline's tiles (data/generated/tiles/atlas.pmtiles) — every stream, lake,
 *            wetland and administrative boundary in the province, carrying identity but no
 *            regulation. Colour arrives at runtime by feature-state.
 *
 * Our layers are appended AFTER the basemap's, so regulated water always draws over roads
 * and landcover. The generated style (`style.json`) is the source of truth for that half
 * and is never edited here — this only stacks it on a ground and points the source at a
 * real URL.
 */
import { layers as basemapLayers, namedFlavor } from "@protomaps/basemaps";
import { GEAR_LEGEND, IMAGERY, RIVER_PLACE_Z } from "@app/core";
import { MAP_STYLE, NO_VALUES, STYLE_META, defaultView, resolveTheme, withFollowers, type Tokens } from "./style";
import { NO_ASSETS, type TileEndpoints } from "./endpoints";
import type { TileAccess } from "./tile-access";
import { gaugeLayers, gaugeSource } from "./gaugeDots";
import { landOutline } from "./on-imagery";
import { AGE_LAYERS, ageCreekPaint, agePaint, BANK_CUE_LAYERS, BANK_LAYERS, BANK_MINZOOM, BANK_MODES, bankCuePaint, bankHalfPaint, GEAR_BANK_LAYERS, gearBankPaint, SALMON_CASING_LAYER, salmonCasingPaint, ISSUE_LAYERS, issuePaint, CLOSED_CUE_LAYER, closedCuePaint, casingPaint, glowPaint, hasGlow, copyFillPaint, copyLinePaint, GEAR_LAYERS, gearPaint, markShownIn, markWidth, NOACCESS_LAYER, noaccessPaint, nobaselineOpacity, paintFor, ringPaint, RUNS_PASS_LAYER, runsPassPaint, VEIL_LAYER, veilPaint, SELECTION_CASING, SELECTION_GLOW, SELECTION_RINGS, splitStream, STREAM_HEAVY, streamWidths } from "./paint";
import { traceLayers, traceSources } from "./trace-overlay";
import { COPY_CASING, COPY_FILL, COPY_LINE, COPY_SOURCE, EMPTY_COPY, copyFilter } from "./water-copy";
import { BASEMAP_LABELS, basemapLabelPaint, placesByImportance, WATER_NAMES } from "./labels";
import { ATLAS_CREDIT, BASEMAP_CREDIT, creditLayers, creditSources } from "./credits";
import { withMarkers } from "./markers";
import { riverPlaceMarksLayer, riverPlacesLayer, riverPlaceSources } from "./river-places";
import { lakeNamesLayer, lookASources, OUR_TOWN_NAMES, quieterGround, regionBandLayer, regionNamesLayer, TOWNS_UNTIL, townDotsLayer, townLayers } from "./look-a";

/** The basemap's layers, cut at its first symbol layer so ours can be placed first. */
function splitBasemap(flavor: Parameters<typeof basemapLayers>[1], tokens: Tokens) {
  /*
   * THE BASEMAP'S OWN PARKS COME OUT — AND NOTHING ELSE DOES.
   *
   * We draw parks from the province's own boundaries now, knowing which are national
   * (closed), which are provincial (open) and which are ecological reserves. The basemap
   * cannot tell those apart, so its green competes with ours and its labels used to win
   * every collision against ours.
   *
   * BUT `landuse_park` IS NOT A PARK LAYER. It is Protomaps' green-space layer, and its
   * filter takes wood, forest, scrub, grassland, glacier and sand along with the parks.
   * Hiding it — which is what this did first — removed about 80% of British Columbia's
   * ground colour to suppress 3%: measured on our own extract, `wood` is 62.6% of the
   * landuse layer's bytes and every park kind together is 3.1%. The map went beige, and
   * `landcover` cannot fill in for it because Protomaps ships that only to z7.
   *
   * So the filter is narrowed rather than the layer dropped. Out go the kinds we now draw
   * ourselves and draw better — the parks, and `military`/`naval_base`, which are
   * `no_access` on our side and must read as closed rather than as green space.
   */
  /*
   * AND ITS WATER LABELS GO, because we draw those now — from the FWA, which is the same
   * gazette the regulations name water by. Two sets of river and lake names on one map is
   * worse than either alone: OSM and the FWA disagree about spellings, about which channel
   * of a braid carries the name, and about whether a widening is a lake at all, so a reader
   * gets a river labelled twice, slightly differently, and no way to tell which name a
   * regulation means. `water_label_ocean` and the island labels stay — we do not draw the
   * sea, and nobody is fishing a regulation on the Strait of Georgia.
   */
  const BASEMAP_NAMES_WATER = new Set(["water_label_lakes", "water_waterway_label"]);
  /*
   * (T1208, look A) AND THE PROVINCE'S OWN NAME: "BRITISH COLUMBIA" across the middle of the map names the one place every
   * reader already knows they are in, and took the room a town or a lake's name needed (T1200).
   */
  const BASEMAP_NAMES_DROPPED = new Set(["places_region"]);
  const OURS_NOW = ["national_park", "park", "protected_area", "nature_reserve",
                    "military", "naval_base"];
  const all = (basemapLayers("basemap", flavor, { lang: "en" }) as
               { id: string; type?: string; filter?: unknown[] }[])
    .filter((l) => !BASEMAP_NAMES_WATER.has(l.id) && !BASEMAP_NAMES_DROPPED.has(l.id))
    .map((l) => (l.id === "landuse_park" && Array.isArray(l.filter)
      ? { ...l, filter: (l.filter as unknown[]).filter(
            (v) => typeof v !== "string" || !OURS_NOW.includes(v)) }
      : l));
  /*
   * AND ITS NAMES WEAR OUR INKS (`labels.ts`): one label style across the map, the basemap's included. Painted for the
   * drawn ground here; `setBasemap` repaints them for imagery and back.
   */
  /*
   * (T420) THE GROUND'S FILLS DRAW NO ANTIALIASED OUTLINE. A fill with `fill-antialias` (on by default) is drawn twice:
   * its triangles, then every ring again as a 1-px line to soften the edge. The basemap's green fills are the most
   * detailed polygons on the map zoomed out (`landuse` ~15k vertices in one z7 tile over the Lower Mainland, 3–10× our
   * atlas), so the outline pass is the single largest piece of a low-zoom frame that nobody sees: on a fill-limited GPU
   * proxy (SwiftShader, Pixel 9 viewport) switching it off saves 13–15 % of the frame at z5–z9, and the picture moves
   * ≤ 1.33 % of pixels (>24/255) over 9 places z5–z11, under the basemap's own 2 % render gate (T280). Our own fills keep
   * theirs: the same switch on them saved nothing measurable. Both maps read this style.
   */
  const ground = all.map((l) => (l.type === "fill"
    ? { ...l, paint: { ...(l as { paint?: Record<string, unknown> }).paint, "fill-antialias": false } }
    : l));
  const named = ground.map((l) => (BASEMAP_LABELS.includes(l.id)
    ? { ...l, paint: { ...(l as { paint?: Record<string, unknown> }).paint, ...basemapLabelPaint(l.id, tokens, "map") } }
    : l)).map(placesByImportance)
    // (T1208) the light theme's softer ground and one water blue (`look-a.ts`); dark's tokens are its flavour's own
    .map((l) => quieterGround(l as { id: string; type?: string; paint?: Record<string, unknown> }, tokens) as typeof l)
    // (T1209) a town of ours is named by ours below z10 (`TOWNS_UNTIL`), never twice
    .map((l) => (l.id === "places_locality" && Array.isArray(l.filter)
      ? { ...l, filter: [...l.filter, ["any", [">=", ["zoom"], TOWNS_UNTIL],
                                       ["!", ["in", ["coalesce", ["get", "name:en"], ["get", "name"]], OUR_TOWN_NAMES]]]] }
      : l));
  const i = named.findIndex((l) => l.type === "symbol");
  return i < 0 ? { below: named, labels: [] as typeof named }
               : { below: named.slice(0, i), labels: named.slice(i) };
}

/**
 * THE EXTERNAL RASTER SOURCES the generated style declares — the satellite imagery (the provider in use's source,
 * `IMAGERY.source`: Esri World Imagery, online-only).
 *
 * Copied from `style.json` rather than restated here, so the URL, tile size and the
 * attribution Esri requires live in ONE place (`layers.source.json`), where the builder
 * refuses an external source without a credit. Our own authoring keys (`external`,
 * `$comment`) are stripped: MapLibre's validator rejects properties it does not know.
 * `imagery` (the build's template, `imageryTiles`) replaces the provider's source's tiles and nothing else.
 */
function externalRasters(imagery?: string): Record<string, Record<string, unknown>> {
  return Object.fromEntries(Object.entries(MAP_STYLE.sources)
    .filter(([, v]) => (v as { type?: string }).type === "raster")
    .map(([id, v]) => {
      const own = Object.fromEntries(Object.entries(v as Record<string, unknown>)
        .filter(([k]) => k !== "external" && !k.startsWith("$")));
      return [id, id === IMAGERY.source ? imagerySource(own, imagery) : own];
    }));
}

/**
 * (T1411) THE PROVIDER IN USE'S SOURCE over the style's (Esri's). Esri (the web): the style's
 * own, its tiles the build's template when one is handed in (a keyed one, `imageryTiles`). A provider read by a TileJSON
 * url (Mapbox's `mapbox://mapbox.satellite`, a Mapbox phone build): that url (a source has `url` or `tiles`, never both)
 * and its own credit, in place of Esri's.
 */
function imagerySource(own: Record<string, unknown>, imagery?: string): Record<string, unknown> {
  if (IMAGERY.url === null) return imagery ? { ...own, tiles: [imagery] } : own;
  // a provider of its own url (Mapbox): the style's Esri template and credit are not its; its url whatever was handed in
  const { tiles: _esri, ...rest } = own;
  return { ...rest, url: IMAGERY.url, attribution: IMAGERY.attribution };
}

/**
 * Every vector source the generated style declares besides `atlas` — the field's `basins` — pointed at the atlas archive
 * with its own maxzoom, and promoting its layers' ids as `atlas` does (feature-state is how the field is coloured).
 */
function fieldSources(atlasUrl: string, tiles: TileAccess): Record<string, Record<string, unknown>> {
  // `pmtiles://atlas` is the generated style's placeholder for "the atlas archive" (layers.source.json), not an address
  return Object.fromEntries(Object.entries(MAP_STYLE.sources as Record<string, { type?: string; url?: string; maxzoom?: number }>)
    .filter(([id, s]) => id !== "atlas" && s.type === "vector" && s.url === "pmtiles://atlas")
    .map(([id, s]) => [id, {
      type: "vector" as const, url: tiles.archive(atlasUrl), maxzoom: s.maxzoom,
      promoteId: Object.fromEntries((MAP_STYLE.layers as { id: string; source?: string; "source-layer"?: string }[])
        .filter((l) => l.source === id && STYLE_META.featureIds[l.id] !== undefined)
        .map((l) => [l["source-layer"] ?? l.id, STYLE_META.featureIds[l.id]!])),
    }]));
}

/** (T848 fix 2) A mark's layout: hidden (`visibility: none`, no bucket) in a mode that never shows it. */
const shownIn = <L extends Record<string, unknown>>(shown: boolean, layout: L): L =>
  (shown ? layout : { ...layout, visibility: "none" as const });

/** Raster layers (imagery) go UNDER everything of ours; see the layer list below. */
const isRaster = (l: { type?: string }) => l.type === "raster";

/** The last geometry layer (not a name) drawing a source-layer: where a selection ring over its polygons goes. */
const lastDrawing = (sourceLayer: string): string | undefined =>
  (MAP_STYLE.layers as { id: string; type?: string; "source-layer"?: string }[])
    .filter((l) => l["source-layer"] === sourceLayer && l.type !== "symbol").at(-1)?.id;

/**
 * `tiles`: how the sources address the archives (`tile-access.ts`), always named by the caller: the web map passes
 * `PMTILES`, the phone's style its engine's own (`nativeStyle`'s dialect).
 */
export function runtimeStyle(at: TileEndpoints, theme: string,
                             modes: Record<string, string> = {}, tiles: TileAccess) {
    // The BASEMAP has two flavours; ours has three. A colour-blind reader needs our outcome
  // hues changed, not the ground under them, so cvd rides on the light ground.
  const flavor = namedFlavor(theme === "dark" ? "black" : "light");
  const { below: baseBelowLabels, labels: baseLabels } = splitBasemap(flavor, resolveTheme(theme));
  const paper = resolveTheme(theme)["color.outside"] as string;
  // A lake's outline takes the lake's mode on the FIRST frame too — see `withFollowers`.
  const layerModes = withFollowers(modes);
  // Our layers, painted for the first frame. Their GEOMETRY goes over the basemap's ground; their NAMES go over the
  // basemap's names (see `...baseLabels` below).
  const ours = MAP_STYLE.layers.filter((l) => !isRaster(l as { type?: string })).flatMap((l) => {
    const view = defaultView();
    const mode = layerModes[l.id] ?? view?.modes[l.id];
    const coloured = mode ? { ...l, paint: landOutline(l.id, paintFor(l.id, mode, resolveTheme(theme)), resolveTheme(theme), false) } : l;   // (T923) the satellite-only casing is not drawn on the first (drawn-map) frame
    // THE FIELD IS NOT DRAWN outside the modes it draws in — on the first frame too (`fieldMoved` in the adapter)
    const painted = l.id === STYLE_META.field?.layer && !(STYLE_META.field.drawnIn).includes(mode ?? "")
      ? { ...coloured, layout: { ...(coloured as { layout?: Record<string, unknown> }).layout, visibility: "none" } } as unknown as typeof coloured
      : coloured;
    /*
     * THE GLOW IS GONE, AND THE FIELD IS WHY.
     *
     * It was a wide blurred line under each river, drawn below z9, colouring the
     * province by flow at the zooms where a river is a hairline. That is exactly the
     * job the basin field now does — same question, same band (the glow stopped at z9,
     * the field runs z4–8), same ramp — and two answers to one question stacked on one
     * another is the failure this app keeps producing. The field does it better: a
     * catchment is the shape a percentile is a claim about, where a blurred line is a
     * claim about a corridor of arbitrary width.
     *
     * It was also on EVERY view, so the Regulations map was lit by flow it was not
     * showing a legend for.
     */
    /*
     * THE SELECTION'S OUTLINE (owner 2026-10-21): what is selected keeps its colour and is ringed — a ring over a
     * lake's / wetland's own polygons (after the last layer drawing that source-layer), a casing directly UNDER the
     * stream line so the line's colour stays on top. Shown by feature-state `selected` only; see `SELECTION_CASING`.
     */
    const ring = (id: string, sourceLayer: string) => ({
      id, type: "line" as const, source: "atlas", "source-layer": sourceLayer,
      layout: { "line-join": "round" as const }, paint: ringPaint(resolveTheme(theme)) });
    // FOUND, NOT NAMED: the lake's last layer moved from `lake_flowing` to `lake__edge` when the shoreline was drawn
    // over the boundaries (T83), and a ring placed by name would have slid under the shoreline it rings.
    const ringed = l.id === lastDrawing("lake") ? ring(SELECTION_RINGS.lake, "lake")
      : l.id === lastDrawing("wetland") ? ring(SELECTION_RINGS.wetland, "wetland") : undefined;
    /*
     * (T213) THE GEAR MARKS ROUND A LAKE (`gearPaint`): a solid ink ring for fly fishing only, a dashed one for a bait
     * ban, over the lake's own outline and under the selection's ring. Built with no day: nothing is marked until the
     * adapter paints them with the status and method days.
     */
    const gear = (lid: "stream" | "lake", widthOf?: unknown) => GEAR_LEGEND.map((mark) => ({
      id: GEAR_LAYERS[lid][mark], type: "line" as const, source: "atlas", "source-layer": lid,
      layout: shownIn(markShownIn("gear", layerModes[lid] ?? view?.modes[lid] ?? "plain", lid),
                      { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: gearPaint(lid, layerModes[lid] ?? view?.modes[lid] ?? "plain", mark, resolveTheme(theme), NO_VALUES, widthOf),
    }));
    // (T2008) a lake closed to most anglers 16 and over: its stripes and its border, under the gear marks and the selection's ring
    const lakeMode = layerModes.lake ?? view?.modes.lake ?? "plain", ages = markShownIn("age", lakeMode, "lake");
    const age = [
      { id: AGE_LAYERS.stripes, type: "fill" as const, source: "atlas", "source-layer": "lake",
        layout: shownIn(ages, {}), paint: agePaint("stripes", lakeMode, resolveTheme(theme)) },
      { id: AGE_LAYERS.edge, type: "line" as const, source: "atlas", "source-layer": "lake",
        layout: shownIn(ages, { "line-join": "round" as const }), paint: agePaint("edge", lakeMode, resolveTheme(theme)) },
    ];
    if (ringed && l.id === lastDrawing("lake")) return [painted, ...age, ...gear("lake"), ringed];
    if (ringed) return [painted, ringed];
    /*
     * (T175) THE WATER COPY, directly UNDER the water's own layers: where the atlas draws the water the atlas wins,
     * and below the zoom it does (the copy's ceiling, set by the map) the copy is the water. Under every label and
     * pin. Painted with the lake's and the stream's own paint (`copyFillPaint`, `copyLinePaint`) in every view.
     */
    const tk = resolveTheme(theme);
    if (l.id === "lake") return [{
      id: COPY_FILL, type: "fill" as const, source: COPY_SOURCE, filter: copyFilter("lake"),
      paint: copyFillPaint((painted as { paint?: Record<string, unknown> }).paint ?? {}) }, painted];
    // (T1208) the soft band just inside each region's edge, under its dashes; (T1209) the towns' dots over it, under the
    // water's lines (`townDotsLayer`)
    if (l.id === "region__edge") return [regionBandLayer(tk), painted, townDotsLayer(tk)];
    if (l.id !== "stream") return [painted];
    const streamPaint = (painted as { paint?: Record<string, unknown> }).paint ?? paintFor("stream", "plain", tk);
    const copyLine = copyLinePaint(streamPaint, tk);
    /*
     * (T848) THE STREAM IN TWO LAYERS (`splitStream`): `stream` at the width zoom and order give, and the lit and closed
     * sections over it at the width they are drawn at (`STREAM_HEAVY`) — so no width on the busy layers reads feature-state.
     * Each mark is sized from the stream's width only where it can show (`markWidth`); one its mode never shows is not drawn.
     */
    const sMode = mode ?? "plain";
    const sw = streamWidths(sMode, tk);
    // (no mode: the stream is the catalogue's bare layer, and nothing is drawn over it)
    const split = mode ? splitStream(streamPaint, sw, nobaselineOpacity(sMode)) : { stream: streamPaint, heavy: { "line-opacity": 0 } };
    const stream = { ...painted, paint: split.stream } as typeof painted;
    const heavy = { ...painted, id: STREAM_HEAVY, paint: split.heavy } as unknown as typeof painted;
    const copied = [
      { id: COPY_CASING, type: "line" as const, source: COPY_SOURCE, filter: copyFilter("stream"),
        layout: { "line-cap": "round" as const, "line-join": "round" as const },
        paint: casingPaint(copyLine["line-width"], tk) },
      { id: COPY_LINE, type: "line" as const, source: COPY_SOURCE, filter: copyFilter("stream"),
        layout: { "line-cap": "round" as const, "line-join": "round" as const }, paint: copyLine },
    ];
    const casing = {
      id: SELECTION_CASING, type: "line" as const, source: "atlas", "source-layer": "stream",
      layout: { "line-cap": "round" as const, "line-join": "round" as const },
      paint: casingPaint(markWidth("casing", sMode, sw), tk),
    };
    /*
     * ONLY IN THE MODE THAT MEANS ANYTHING BY IT.
     *
     * This overlay was emitted for every mode, and its opacity reads `feature-state`
     * "standing" — which MapLibre keeps until something clears it. So leaving the
     * Conditions map for the Regulations map left the states behind, and rivers with no
     * baseline stayed dashed on a map where "no baseline" is not a thing being asked
     * about. Tapping one rewrote its state and the dash vanished, which is what made it
     * look like a rendering glitch rather than a stale layer.
     *
     * It was then built only for the standing mode — at map CREATION. The map is created on
     * whichever tab the app opens and is not remounted between tabs, so a reader who
     * started on the Map tab never saw a dash on Conditions (the one-pathway audit,
     * 2026-10-21). Now it is ALWAYS built and its opacity is the adapter's, painted with
     * the stream's own mode (`nobaselineOpacity`): every flow mode reads the number its
     * colour reads, every other mode is 0 — so nothing can leak, and nothing is missing.
     */
    // (T735) look C's glow, directly under the casing; a theme with no glow (opacity 0) has no such layer
    const glow = { id: SELECTION_GLOW, type: "line" as const, source: "atlas", "source-layer": "stream",
      layout: { "line-cap": "round" as const, "line-join": "round" as const },
      paint: glowPaint(markWidth("glow", sMode, sw), tk) };
    return [...copied, ...(hasGlow(tk) ? [glow] : []), casing,
      // (T887) the keep casing: under the gear edges and the line, built with no day (nothing is kept until a day is
      // installed). Under the gear edges, which a cased keep section pushes outside it (`gearPaint`), so a fly-only or
      // bait-ban mark is never hidden by it.
      { id: SALMON_CASING_LAYER, type: "line" as const, source: "atlas", "source-layer": "stream",
        layout: shownIn(markShownIn("salmonCasing", sMode), { "line-cap": "round" as const, "line-join": "round" as const }),
        paint: salmonCasingPaint(sMode, tk, NO_VALUES, sw.base) },
      // (T213) the gear edges: under the line (its colour stays the read), over the selection casing
      ...gear("stream", markWidth("gear", sMode, sw)),
      stream, heavy,
    /*
     * "MEASURED HERE, BUT NOTHING TO COMPARE IT TO" — DRAWN AS A DASH.
     *
     * That state was a purple on the flow ramp, which is the one thing a sequential
     * scale must not carry: every other colour on it means a POSITION between low and
     * high, and this one means the axis does not exist here. A reader with any form of
     * colour blindness had no way to tell it from a value at all, and a reader without
     * had to learn a hue that appears nowhere else.
     *
     * A DASH IS NOT A COLOUR. It reads as "this line is provisional" without competing
     * for a place on the ramp, it survives any palette, and it needs no legend entry to
     * be understood.
     *
     * ITS OWN LAYER, because `line-dasharray` is not data-driven in MapLibre — it
     * cannot be varied per feature. What CAN be is opacity, so this layer covers every
     * stream and shows only where the feature-state says -1. The dash is the neutral
     * ungauged grey, so it carries the whole distinction and the colour carries none of
     * it; the solid line is hidden under it (T1825, `splitStream`), or nobody sees a gap.
     */
    {
      id: "stream-nobaseline", type: "line" as const, source: "atlas",
      "source-layer": "stream",
      layout: shownIn(markShownIn("nobaseline", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: {
        "line-color": resolveTheme(theme)["color.water.ungauged"] as string,
        // Slightly heavier than the river under it, so the gaps read as gaps rather
        // than as a thin line that failed to draw.
        "line-width": ["interpolate", ["linear"], ["zoom"],
                       6, 1.2, 10, 2, 14, 3.2],
        "line-dasharray": [2.5, 2],
        "line-opacity": nobaselineOpacity(mode ?? "plain"),
      }},
    /*
     * (T165) NO PUBLIC ACCESS — DRAWN DOTTED GREY (owner 2026-10-23), the under-lake route's idea a little
     * stronger. Its own layer for the same reason as the dash above; the stream layer hides the section under it
     * (`paintFor`), and the adapter repaints it with the stream's mode and day (`noaccessPaint`). Built with no day
     * (nothing is no-access until a day is installed), so the first frame draws no dots.
     */
    {
      id: NOACCESS_LAYER, type: "line" as const, source: "atlas",
      "source-layer": "stream",
      layout: shownIn(markShownIn("noaccess", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: noaccessPaint(mode ?? "plain", resolveTheme(theme)),
    },
    /*
     * (T199) A PASSING RUN, DASHED (`runsPassPaint`): over the stream line, shown only in the Run timing mode where
     * the section's `rt` label is `pass`. Its own layer for the same reason as the dots above.
     */
    {
      id: RUNS_PASS_LAYER, type: "line" as const, source: "atlas",
      "source-layer": "stream",
      layout: shownIn(markShownIn("runs", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: runsPassPaint(sMode, tk, markWidth("runs", sMode, sw)),
    },
    /*
     * (T1029) THE ONE-BANK CUE (`bankHalfPaint`, `bankCuePaint`, look B): the stretch drawn wider and split down the
     * middle, the side and the bank's chain by feature-state (`bk`, the bank channel's label); built with no day (the
     * salmon day is installed later, by the adapter, as `stream-closed`'s), so the first frame draws none. Shown only in the colourings that answer a rule (Salmon, Standard): on the plain map
     * a visible layer of its own layout would be one more bucket per stream tile (the map lab's `lab.test.ts`). The layout
     * is the other overlays' (butt caps, round joins), so where they are shown it adds no bucket. The adapter shows /
     * hides them with the mode.
     */
    ...(["right", "left"] as const).flatMap((side) => [
      { id: BANK_LAYERS[side], paint: bankHalfPaint(side, sMode, tk, NO_VALUES, sw.base) },
      { id: BANK_CUE_LAYERS[side], paint: bankCuePaint(side, sMode, tk, NO_VALUES, sw.base) },
    ]).map(({ id, paint }) => ({
      id, type: "line" as const, source: "atlas", "source-layer": "stream", minzoom: BANK_MINZOOM,
      layout: shownIn(BANK_MODES.includes(sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint,
    })),
    /*
     * (T377) CLOSED, STRIPED (`closedCuePaint`): a dashed stripe in the paper's colour down a closed stream — closed's
     * cue besides its colour. Over the stream line and the one-bank stretch (T1029, owner 2026-11-25: "A: cues above the
     * stripe": a fully closed river reads closed across both halves without its colour), shown only where its mode and day paint the section closed; built
     * with no day (nothing is closed until a day is installed), so the first frame draws none.
     */
    {
      id: CLOSED_CUE_LAYER, type: "line" as const, source: "atlas",
      "source-layer": "stream",
      layout: shownIn(markShownIn("closed", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: closedCuePaint(sMode, tk, NO_VALUES, markWidth("closed", sMode, sw)),
    },
    // (T2008) a creek closed to most anglers 16 and over: red stripes across its line (`ageCreekPaint`), the Rules map only
    {
      id: AGE_LAYERS.creek, type: "line" as const, source: "atlas", "source-layer": "stream",
      layout: shownIn(markShownIn("age", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: ageCreekPaint(sMode, tk, NO_VALUES, markWidth("age", sMode, sw)),
    },
    /*
     * (T759) THE ISSUE STRIPE (`issuePaint`): dashes down a stream whose water has a DFO rule the feed could not place,
     * over the line, the one-bank stretch (T1029 A) and closed's own stripe, in the Salmon view only. Casing first, ink on it. Built with no
     * section labelled and, outside Salmon, no opacity: the first frame draws none.
     */
    ...(["casing", "stripe"] as const).map((part) => ({
      id: ISSUE_LAYERS[part], type: "line" as const, source: "atlas", "source-layer": "stream",
      layout: shownIn(markShownIn("issue", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: issuePaint(part, sMode, tk, markWidth("issue", sMode, sw)),
    })),
    /*
     * (T1029, owner 2026-11-25: "A: cues above the stripe") THE LINE'S OWN CUES OVER THE ONE-BANK STRETCH: the closed cue
     * and the issue stripe above are drawn AFTER the bank layers, and the gear edge (under the line elsewhere) is drawn
     * again here, outside the widened stretch (`gearBankPaint`), so no cue of the line is hidden on a bank section.
     */
    ...GEAR_LEGEND.map((mark) => ({
      id: GEAR_BANK_LAYERS[mark], type: "line" as const, source: "atlas", "source-layer": "stream", minzoom: BANK_MINZOOM,
      layout: shownIn(BANK_MODES.includes(sMode) && markShownIn("gear", sMode), { "line-cap": "butt" as const, "line-join": "round" as const }),
      paint: gearBankPaint(sMode, mark, tk, NO_VALUES, sw.base),
    }))];
  }) as { id: string; type?: string }[];

  return {
    version: 8 as const,
    glyphs: at.glyphs ?? `${at.assets ?? NO_ASSETS}fonts/{fontstack}/{range}.pbf`,
    sprite: at.sprite ?? `${at.assets ?? NO_ASSETS}sprites/v4/${theme === "dark" ? "dark" : "light"}`,
    sources: {
      // EACH SOURCE STOPS WHERE ITS ARCHIVE STOPS, so the camera can go past it (CAMERA_MAX_ZOOM, z18) and the map
      // overzooms the last real tile instead of asking the archive for tiles it does not hold — a blank map. (T1438
      // review) THE ARCHIVE'S OWN HEADER SAYS WHERE: the atlas and the basemap declare NO `maxzoom`, so the TileJSON each
      // engine reads decides (the web's `pmtiles://` protocol and the phone's tile server both answer the header's
      // max_zoom). A style's own `maxzoom` would win over the header's (GL JS `loadTileJson`), and the app is shipped
      // against archives of two generations: z13-top (before T1438) and z12-top. A stated 12 overzoomed a z13 archive's
      // z12 tile and lost every feature first drawn at z13; a stated 13 asked a z12 archive for z13 tiles it does not
      // hold. `tools/overzoom.test.ts` holds this. (`ATLAS_MAX_ZOOM` / `BASEMAP_MAX_ZOOM` name what the pipeline builds.)
      // (T235) ODbL's credit, linked — `credits.ts` holds every credit the map shows
      basemap: { type: "vector" as const, url: tiles.archive(at.basemap), attribution: BASEMAP_CREDIT },
      ...externalRasters(at.imagery),
      // `outside` IS a URL — the mask is fetched. `gauges` is not: it is the GeoJSON
      // itself, so it has to be parsed. See `geojsonData` (gaugeDots.ts) for why that distinction
      // cost us an error on every map mount.
      ...(at.outside ? { outside: { type: "geojson" as const, data: at.outside } } : {}),
      ...(at.gauges ? { gauges: gaugeSource(at.gauges) } : {}),
      atlas: {
        type: "vector" as const,
        url: tiles.archive(at.atlas),
        // no `maxzoom`: the archive's header decides (the basemap's comment above)
        // Every reach, lake and boundary in this archive is derived from the Province's
        // Freshwater Atlas, and the rules painted over them from the Province's synopsis.
        // Both are open data with an attribution condition, and the map is where they are
        // actually drawn. (T235) It also holds OpenStreetMap names and channels: credited here too (`ATLAS_CREDIT`).
        attribution: ATLAS_CREDIT,
        /**
         * NO `promoteId` ON THE ATLAS (T202, owner 2026-10-27). A section's id is its MVT feature id (P18,
         * `pipeline/tests/test_tile_mvt_ids.py`); the tiles no longer repeat it as a `section_id` property (18 MB).
         *
         * AND AN OBJECT `promoteId` PROMOTES EVERY SOURCE-LAYER, listed or not: GL JS's `getId` reads
         * `feature.properties[promoteId[sourceLayer]]` whenever the source has a promoteId, so a layer missing from the
         * object gets `properties[undefined]` — `id: undefined`, no feature-state, no tap (shipped that way once, T202).
         * The area layers on this source are drawn static and take no feature-state (their ids reach the style as
         * values, `areaData`, exactly as on the phone, whose `nativeStyle` has never carried this), so the atlas
         * promotes nothing and every feature keeps its MVT id. The basins and the units read their own sources.
         */
      },
      /*
       * THE FIELD'S OWN SOURCE: the same archive, stopped at the last zoom it carries basins at, so MapLibre overzooms
       * those tiles up to the handover instead of asking for deeper ones that have none (`sources.basins` in
       * layers.source.json says why). Only the basin layer reads it, and only while the field is drawn.
       */
      ...fieldSources(at.atlas, tiles),
      // THE ROUTE OVERLAY's two sources, empty until a panel fills them — see trace-overlay.ts.
      ...traceSources(),
      // (T175) THE WATER COPY's source, empty until a map keeps a water's lines — see water-copy.ts.
      [COPY_SOURCE]: { type: "geojson" as const, data: EMPTY_COPY },
      // (T235) the credits a mode or an overlay adds, each on an empty source of its own — see credits.ts
      ...creditSources(),
      // (T1208, T1209) the region label points and the towns, inline (`look-a.ts`)
      ...lookASources(),
      // (T1796) the named river places, inline (`river-places.ts`)
      ...riverPlaceSources(),
    },
    // (T1439) every atlas layer, generated or built here, takes its source-layer's tile-marker clauses (`markers.ts`)
    layers: withMarkers([
      /**
       * A flat ground under everything, so no tile gap ever shows as bare canvas.
       *
       * The basemap archive is clipped to the province, so there are no tiles beyond it —
       * everything outside BC is already empty. A background under the whole map is
       * therefore the mask: BC is painted over it by the basemap, and what shows through
       * is exactly what is not British Columbia.
       *
       * This is NOT the outside-BC mask — that is the `outside` fill near the top of the
       * stack, drawn from a GeoJSON cookie cutter. This is only the colour behind the
       * basemap, so a tile that has not arrived yet is not a black hole.
       */
      { id: "outside-bc", type: "background" as const,
        paint: { "background-color": resolveTheme(theme)["color.outside"] as string } },
      // THE BASEMAP, SPLIT AT ITS FIRST LABEL — and our own labels go in the seam.
      //
      // MapLibre places symbols in layer order and the FIRST one to claim a spot keeps it.
      // Spread whole, the basemap's own park and place labels are all ahead of ours, so
      // every name this app adds loses the collision and is silently dropped: measured,
      // `park_closed__label` rendered ZERO features over Glacier National Park while
      // Protomaps' pale-green "Glacier National Park of Canada" sat on top of it. v1 hit
      // exactly this and its comment says so — waterbody names losing to land-use labels.
      //
      // Ours are the ones that carry a consequence: which water is closed, which land you
      // may not cross, which river you are standing on. They go first; the basemap's
      // decorative labels fill in around them.
      ...baseBelowLabels,
      /*
       * THE SATELLITE GROUND, directly over the drawn one and under everything else: the
       * Conditions wash, the outside-BC mask (so the province still reads as the place we
       * answer for), our water, and every label. Hidden until the map's `basemap` prop asks
       * for it — see `setBasemap` in the adapter contract.
       */
      ...(MAP_STYLE.layers as { id: string; type?: string }[]).filter(isRaster),
      /**
       * A SHEET OF PAPER OVER THE GROUND, for the Conditions view only.
       *
       * The flow ramp has to carry a seven-step ordered scale on 1.4-pixel lines, over an
       * OpenStreetMap basemap built to be looked at: green parks, tan landcover, white
       * roads with casings, every one of them saturated enough to compete. Rewriting the
       * ramp fixed the stop that was literally the paper's colour, but no palette wins that
       * fight on its own — the answer is to stop the fight, by muting everything the
       * question is not about.
       *
       * A fill over the basemap and UNDER our water, not a change to the basemap's own
       * paint: the flavour is Protomaps' and is deliberately not ours to restyle (see the
       * file header), and a wash is one layer to turn on rather than forty to recolour.
       *
       * Opacity 0 by default. The web map (`web/`) raises it when the stream layer is in `standing`
       * mode, which is exactly when the Conditions ramp is on screen.
       */
      { id: "basemap-wash", type: "background" as const,
        paint: {
          "background-color": resolveTheme(theme)["color.outside"] as string,
          "background-opacity": 0,
        } },
      // PAINTED HERE, not on `load`. Shipping the style unpainted meant MapLibre drew its
      // own defaults — black lines across the province — for the frame or two before the
      // adapter ran, which reads as the map flashing.
      // THE MASK, over the basemap and over our water alike, under the labels. A fill of
      // a rectangle-minus-BC: everything it covers is somewhere we have no answers for.
      // A background cannot do this job — it sits under the basemap, so the far bank of a
      // border river would still be drawn as ordinary ground.
      ...(at.outside ? [{
        id: "outside", type: "fill" as const, source: "outside",
        paint: {
          // `color.mask`, NOT `color.outside`. They were one token and it had two jobs:
          // the PAPER (the ground under a tile that has not arrived, and the fill of a
          // gauge label's pill) and the "we have no answers here" fill beyond the
          // province. Darkening one darkened the other, so the mask could not be made to
          // read without turning the loading state grey and the pills with it.
          "fill-color": resolveTheme(theme)["color.mask"] as string,
          /*
           * OPAQUE WHEN ZOOMED OUT, a tint when zoomed in.
           *
           * The basemap archive is clipped to tiles that TOUCH British Columbia, and at low
           * zoom one tile is enormous — so the coverage ends on a tile boundary somewhere
           * out over Washington, and the mask was painting a 72% wash over ground that
           * stopped abruptly mid-screen. Beyond it sat the bare `color.outside` paper,
           * which is near-white, next to a dark washed slab. Two different "not British
           * Columbia" greys with a straight edge between them, and neither edge was a real
           * boundary.
           *
           * Carrying the mask to full opacity by z6 hides the seam completely: zoomed out,
           * the province reads as a clean silhouette on flat ground, which is the honest
           * picture — we have no answers out there and no obligation to draw it. By z8 the
           * tint is back, and that is where it earns its keep: close in you want to see the
           * far bank of a border river, faintly, so the water does not just stop.
           *
           * (T470) LIGHTER AT MID ZOOM: `opacity.outside.mid` from z8 to z11, so the dark band stops competing with the
           * water, then back to `opacity.outside` at z12 — the close-in map is the one it was.
           */
          "fill-opacity": ["interpolate", ["linear"], ["zoom"],
                           6, 1,
                           8, resolveTheme(theme)["opacity.outside.mid"] as number,
                           11, resolveTheme(theme)["opacity.outside.mid"] as number,
                           12, resolveTheme(theme)["opacity.outside"] as number],
        },
      }] : []),
      ...ours.filter((l) => l.type !== "symbol"),
      // (T1796) the river places' marks, UNDER every other mark and name: a diamond hides none of them (their names: below)
      riverPlaceMarksLayer(RIVER_PLACE_Z),
      // our other names and marks (areas, units, obstacles) UNDER the basemap's: a town's name outranks a park's
      ...ours.filter((l) => l.type === "symbol" && !WATER_NAMES.includes(l.id)),
      /*
       * The basemap's own labels, AFTER ours — see the split above. They still draw; they
       * just no longer get first refusal on every position on the map.
       *
       * CONFINING THEM TO BC IS NOT DONE HERE. It needs the mask as a literal (a `within`
       * expression cannot reference a source) and the mask is fetched, so it is applied in
       * `web/outsideMask.ts` once it lands — in ONE place, through `toExpression`, because
       * Protomaps writes most of these filters in the legacy syntax and combining a legacy
       * filter with an expression under `all` makes MapLibre parse the whole thing as
       * legacy.
       *
       * This file used to do it too, with the raw filter and no conversion. Two
       * implementations of one behaviour, and only one of them was fixed when the legacy
       * syntax bit — so the map threw `filter[1][0]: "!" found` the moment a remount found
       * the mask already cached and took the constructor path instead of the effect.
       */
      ...baseLabels,
      // (T1209) THE TOWNS TO FIND YOUR WAY BY, over the basemap's names and under the water's: a lake is named first
      ...townLayers(resolveTheme(theme)),
      // (T1208) "Region n", once per region, OVER the towns (placed before them: under them, every region's name lost to a
      // town at province zoom; a town's name has four anchors to move round it)
      regionNamesLayer(resolveTheme(theme)),
      // (T1796) THE NAMED RIVER PLACES, over the towns' names and under the water's (a river is named before a pool on it)
      riverPlacesLayer(resolveTheme(theme)),
      /*
       * (T299) OUR WATER NAMES, OVER THE BASEMAP'S — and so placed FIRST. MapLibre places symbols from the TOP of the style
       * down (`PauseablePlacement` walks the layer order from the last layer), and a placed label keeps its spot. With
       * ours under the basemap's, every town, road and island name claimed its ground before a river was named, and on a
       * phone the Fraser went unlabelled under "Cape Horn Interchange". v1 put the water names last for exactly this
       * reason (`archive/webapp/src/components/Map.tsx`: "this must come after ... so lake/wetland/manmade/stream names
       * win collision priority"). The basemap's names fill in around them. Only the water's names: over the towns, the
       * tidal area's "Tidal water" took Vancouver's place at z9, so the area names stay under the basemap's (above).
       */
      ...ours.filter((l) => WATER_NAMES.includes(l.id)),
      // (T1210) the lakes named zoomed out, over the rivers' names (placed first): a lake is the bigger landmark
      lakeNamesLayer(resolveTheme(theme)),
      // (T1362) THE LAKE VEIL, over every lake's depth and name, under the marks: opacity 0 until a lake's Facts map turns it on
      { id: VEIL_LAYER, type: "fill" as const, source: "atlas", "source-layer": "lake", paint: veilPaint(false, resolveTheme(theme)) },
      /**
       * WHICH WAY THE WATER GOES, on a highlighted route only.
       *
       * The route panel's job is to show the chain of reaches between where you are and
       * the station that speaks for you. Colouring them says WHICH; it does not say which
       * END is the gauge, and on a braided lowland river that is genuinely ambiguous.
       *
       * FWA BLUE LINES RUN MOUTH TO SOURCE — verified against the Fraser, whose first
       * vertex is at Vancouver and whose last is above Prince George — so the line's own
       * direction points UPSTREAM, and a line-placed ◀ points downstream. `text-keep-upright:
       * false` stops MapLibre helpfully flipping it on west-flowing rivers, which would make
       * half the province's arrows lie. ◀ in Regular, not ▲ in Medium turned 180
       * (2026-10-21): Medium has no geometric shapes, so the arrows were never drawn; a
       * line-placed ▲ points across the line; and the 180° turn pivots it off the line.
       *
       * Drawn from feature-state rather than a filter: a `filter` cannot read feature
       * state, so the layer covers every stream and its opacity is 0 unless selected.
       */
      ...(at.gauges ? [{
        id: "route-arrows", type: "symbol" as const, source: "atlas",
        "source-layer": "stream",
        minzoom: 7,
        layout: {
          "symbol-placement": "line" as const,
          "symbol-spacing": 70,
          "text-field": "◀",
          "text-font": ["Noto Sans Regular"],
          "text-size": 11,
          "text-keep-upright": false,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
          "text-rotation-alignment": "map" as const,
          "text-pitch-alignment": "map" as const,
        },
        paint: {
          "text-color": resolveTheme(theme)["color.highlight"] as string,
          "text-opacity": ["case",
                           ["boolean", ["feature-state", "selected"], false], 0.95, 0],
          "text-halo-color": paper,
          "text-halo-width": 1.4,
        },
      }] : []),
      /**
       * THE GAUGES, LAST — which is what puts them ON TOP.
       *
       * They were written above this line and drew UNDERNEATH every river, because a
       * MapLibre style is painted in array order and the comment saying "above the water"
       * was describing an intention rather than the code. A gauge dot under a two-pixel
       * river line is a dot you cannot see and cannot tap.
       *
       * Drawn as a dot plus its own number — never a dot alone, because a bare dot says
       * "something is here" and the number is the point. The halo and the dot's stroke are
       * the PAPER the mark sits on — the same colour the map already uses for ground
       * outside the province. A second near-white token would only ever hold the same
       * value, and two names for one meaning is how a palette drifts.
       */
      ...(at.gauges ? gaugeLayers(theme, modes, paper) : []),
      // (T235) the credits' layers: draw nothing, visible while the look draws their data (credits.ts)
      ...creditLayers(),
      /*
       * THE ROUTE OVERLAY, LAST OF ALL — over every river and every gauge dot. Present in
       * every view and empty unless a route map fills it (`setTrace`), so declaring it costs
       * a frame nothing and a route never needs the style rebuilt to appear.
       */
      ...traceLayers(theme),
    ]),
  };
}
