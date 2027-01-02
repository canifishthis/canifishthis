/**
 * THE GAUGE DOTS: the live feed's runtime source and the two layers drawn from it (`gauge-dot`, `gauge-label`), and the
 * colour a dot takes for a mode — composed into the style by `runtime-style.ts`, repainted on a view change by `look.ts`.
 */
import { GAUGE_CREDIT, reportFailure, TEMP_STEPS } from "@app/core";
import { STYLE_META, resolveTheme, tempStepColour } from "./style";

/**
 * GeoJSON for a `geojson` source's `data`, parsed.
 *
 * MAPLIBRE TREATS A STRING AS A URL. Handing it the serialised FeatureCollection made the
 * renderer fetch `/%7B%22type%22:%22FeatureCollection%22...%7D` as a relative path; the dev
 * server answered with index.html, and the console filled with
 * `Unexpected token '<', "<!DOCTYPE "... is not valid JSON` — once per map mount, so the
 * count climbed on every tab switch while the app looked fine. The gauge source then began
 * empty and was only rescued by the imperative `setData` in web/useOverlays.ts.
 *
 * The value stays a STRING across the props boundary on purpose: it changes every half hour
 * and a string is what makes React's identity check cheap. Parsing belongs here, at the one
 * point where it meets the renderer.
 *
 * A malformed payload yields an empty collection rather than throwing: a bad feed must not
 * take the whole map down, and an empty source draws nothing. (T368) It is REPORTED: the dots
 * vanishing is a defect we hear of, not a quiet picture.
 */
function geojsonData(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (e) {
    reportFailure(e);
    return { type: "FeatureCollection", features: [] };
  }
}

/**
 * Water temperature, by the steps the rivers wear (T2151, `TEMP_STEPS`), so a dot and the line under it are one colour.
 *
 * IT IS ABSOLUTE, the opposite of the flow scale. Every other scale here is relative to a river's own record, because 12 m³/s is a flood on
 * one creek and a drought on another; 20 °C is 20 °C on every river in the province, it is where British Columbia closes them, and it is where
 * a released fish starts dying. There is also no history to rank it against: HYDAT carries no temperature at all.
 *
 * ITS COLOURS ARE ITS OWN (`color.temp.*`), no status's: cool and critical wore open and closed until T2151, and warm the permit hatch until T83.
 */
function tempExpression(theme: string, satellite: boolean): unknown {
  return ["match", ["coalesce", ["get", "temperatureStep"], "unknown"],
          ...TEMP_STEPS.flatMap(([step]) => [step, tempStepColour(theme, step, satellite)]),
          resolveTheme(theme)["color.water.ungauged"]];
}

/**
 * The gauge dots' colour for a mode, so a view change can repaint them.
 *
 * THE STYLE IS BUILT ONCE, at map creation, and the recolour effect afterwards walks
 * `modes` calling `setLayerMode` per layer. That works for every layer in the generated
 * catalog and silently does nothing for these, because there is no layer whose id is
 * "gauges" — the dots are `gauge-dot` and `gauge-label`, added here from a live feed. So
 * switching from flow to temperature changed which stations were fetched and left them
 * painted on the old scale, which is the most confusing possible half-state: the right
 * roster, in the wrong language.
 * (T2151) `satellite`: over imagery the temperatures wear the satellite set, as the rivers do.
 */
export function gaugeDotColour(theme: string, mode: string | undefined, satellite = false): unknown {
  return mode === "temperature" ? tempExpression(theme, satellite) : rampExpression(theme);
}

/**
 * The flow ramp, as an expression over a feature's own `ramp` property (its standing in the channel's units).
 *
 * Shares the stream layer's stops by construction — read from the same style metadata —
 * so a gauge dot and the river under it are painted from one scale. Two ramps would drift.
 */
function rampExpression(theme: string): unknown {
  const t = resolveTheme(theme) as Record<string, string>;
  const mode = STYLE_META.colorModes.stream?.standing as
    { stops?: [number, { token: string }][] } | undefined;
  const stops = mode?.stops ?? [];
  // `ramp` is the dot's value already in the standing channel's units (`toRamp` in @app/ui: a percentile x 100, or the
  // Change domain 200-300), so the dot reads the river's own stops at every horizon (T126).
  const out: unknown[] = ["interpolate", ["linear"], ["coalesce", ["get", "ramp"], -1]];
  for (const [at, ref] of stops) out.push(at, t[ref.token]);
  // (T586) a station silent in the asked quantity is drawn MUTED, the ungauged grey: it has no standing to colour by
  return ["case", ["==", ["get", "muted"], true], t["color.water.ungauged"], out];
}

/**
 * The gauges' runtime source: the GeoJSON itself, parsed (`geojsonData`).
 *
 * ATTRIBUTION RIDES ON THE SOURCE, so MapLibre's own control
 * aggregates it with the basemap's rather than the app maintaining a
 * second list. It used to appear NOWHERE on the map — the whole list
 * lived behind the Layers button, two taps from the data it covers.
 *
 * This shows on every view, not only Conditions: `Map.web` hands the
 * style an empty FeatureCollection when there are no gauges, so the
 * source exists from the first frame (which is deliberate — see
 * EMPTY_FC, web/ready.ts). The credit is therefore always on, which is the
 * safe direction to be wrong in.
 */
export function gaugeSource(raw: string) {
  return { type: "geojson" as const, data: geojsonData(raw),
           attribution: GAUGE_CREDIT };
}

/** (T636, T1313) the ring round a dot whose gauge reports LEVEL (every view; a flow-only gauge has none), px (the others' paper stroke is 2) */
export const GAUGE_ONLY_RING_PX = 2.5;

/** (T1556) the tapped dot's ring: radius to the ring's middle, and its width, px (the dot is 5 with a 2 stroke: a 2 px gap) */
export const GAUGE_LIT_RING_R = 10, GAUGE_LIT_RING_W = 3;

/** The dot and its number, over the gauges source, on the paper (`paper`: the halo and the dot's stroke). */
export function gaugeLayers(theme: string, modes: Record<string, string>, paper: string) {
  return [
    /**
     * THE PROVINCE, BELOW THE ZOOM WHERE INDIVIDUAL RIVERS MEAN ANYTHING.
     *
     * The question at that zoom is not "what is this creek doing" but "is the country
     * I am driving to wet or dry". The first answer to that was a soft disc per
     * station, blurred and blended, scattered over the map. It was wrong in three ways
     * at once and it looked it:
     *
     *   · IT WAS ON LAND. A disc around a gauge paints country the gauge says nothing
     *     about, and the claim a percentile actually makes is about a CATCHMENT being
     *     wet — which is a shape, not a radius.
     *   · OVERLAPS INVENTED COLOURS. Two discs blending produced a hue that is not on
     *     the scale at all, so the reader was shown a value nobody computed.
     *   · A BLURRED EDGE IS A LIGHTER SHADE, and on a sequential ramp a lighter shade
     *     is a different number. Every disc faded through half the legend on its way
     *     out.
     *
     * So the light moved onto the water. This is the same ramp, the same values, drawn
     * as a wide soft line along the RIVER — which is the only thing we have a reading
     * for. Where there is no water there is no colour, which is the honest picture:
     * the atlas at z5 keeps the mainstems and the mainstems are exactly what carries a
     * gauge, so the province reads as a lit river network on quiet ground.
     *
     * It is drawn UNDER `stream` so the crisp line stays crisp on top of its own glow,
     * and it is gone by z9, where the rivers are wide enough to carry the colour
     * themselves.
     */
    { id: "gauge-dot", type: "circle" as const, source: "gauges",
      // Nothing below z7: at that scale a 5 px dot is noise, and the haze above is
      // saying the same thing in a form a person can actually read.
      minzoom: 7,
      filter: ["<=", ["get", "minz"], ["zoom"]],
      paint: {
        "circle-radius": 5,
        "circle-color": modes.gauges === "temperature"
          ? tempExpression(theme, false) : rampExpression(theme),
        // (T636) a station reporting only the other quantity (`muted`, grey fill) is told apart by its RING, never by words
        "circle-stroke-width": ["case", ["==", ["get", "level"], true], GAUGE_ONLY_RING_PX, 2],
        "circle-stroke-color": ["case", ["==", ["get", "level"], true], resolveTheme(theme)["color.gauge.only"] as string, paper],
      } },
    /**
     * (T1556, owner 2026-12-13: "It should highlight the gauge dot not a river line") THE TAPPED DOT'S RING. The dot the finger
     * tapped (`lit`, set on its one feature by `litGaugeJSON`) wears a ring in the selection ink (`color.highlight`: the ring a
     * tapped water wears, the nearest shared "selected" there is for a mark; the spot pin's selected look is the same
     * idea, a ring round the mark after a gap). Over the dot's own 2 px paper stroke, so a 2 px gap shows between.
     */
    { id: "gauge-dot-lit", type: "circle" as const, source: "gauges",
      minzoom: 7,
      filter: ["all", ["==", ["get", "lit"], true], ["<=", ["get", "minz"], ["zoom"]]],
      paint: {
        "circle-radius": GAUGE_LIT_RING_R,
        "circle-color": resolveTheme(theme)["color.highlight"] as string,
        "circle-opacity": 0,                       // an open ring: no fill
        "circle-stroke-opacity": 1,
        "circle-stroke-width": GAUGE_LIT_RING_W,
        "circle-stroke-color": resolveTheme(theme)["color.highlight"] as string,
      } },
    /** (T2195) ROOM FOR THE DOT: a dot is no symbol, so names and drops would be placed on it. An unseen letter its size holds its place. */
    { id: "gauge-room", type: "symbol" as const, source: "gauges", minzoom: 7, filter: ["<=", ["get", "minz"], ["zoom"]],
      layout: { "text-field": "O", "text-font": ["Noto Sans Medium"], "text-size": 18, "text-allow-overlap": true, "text-padding": 0 }, paint: { "text-opacity": 0 } },
    { id: "gauge-label", type: "symbol" as const, source: "gauges",
      /**
       * READ IT BEFORE YOU CAN FISH IT. A reading is a fact about one point on one
       * river, and at the zoom that river first appears the map is a province — the
       * number is unreadable clutter over country you are not standing in. Four zooms
       * past the dot is roughly "a valley on screen", which is where the number starts
       * to mean something, and never below z8 whatever the river's size, so the Fraser
       * does not label itself from orbit.
       */
      // (T636) a muted dot has no words on the map (its ring says it): no label, no empty pill
      filter: ["all",
               ["has", "label"],
               [">=", ["zoom"], 8],
               ["<=", ["+", ["get", "minz"], 4], ["zoom"]]],
      layout: {
        "text-field": ["get", "label"],
        "text-font": ["Noto Sans Medium"],
        "text-size": 12,
        // THE PILL. An SDF-free stretchable image added at runtime (see `pillImage`),
        // fitted around whatever the text turns out to be — which is what the design
        // draws and what a halo could only approximate. `icon-text-fit` is the whole
        // reason this is an icon rather than a background colour: MapLibre has no such
        // thing for text, and a halo on a busy basemap reads as a smudge.
        "icon-image": "gauge-pill",
        "icon-text-fit": "both" as const,
        "icon-text-fit-padding": [3, 9, 3, 9],
        "icon-anchor": "left" as const,
        "icon-offset": [10, 0],
        "text-offset": [1.05, 0],
        "text-anchor": "left" as const,
        // Let a crowded valley drop labels rather than overlap them; the dots stay.
        "text-allow-overlap": false,
        "icon-allow-overlap": false,
        "text-optional": true,
      },
      paint: {
        "text-color": resolveTheme(theme)["color.gauge.dot"] as string,
      } },
  ];
}
