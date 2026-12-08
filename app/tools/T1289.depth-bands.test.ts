/**
 * T1289 — THE DEPTH COLOUR BANDS, AS THE STYLE DRAWS THEM (owner 2026-11-28: "a color spectrum for depth then the fills
 * for each band are on the spectrum showing depth"; option A, darker = deeper, the thin depth lines on top).
 *
 * The atlas carries each placed chart's bands in the source layer `depth_band` (one attribute, `deep_m`, the band's deep
 * edge in metres). Pinned here, through MapLibre's own evaluator on the paint the app hands the renderer (`paintFor`):
 * the 13 fixed steps in metres in every theme, a band whose deep edge is exactly on a step's edge in the step below it,
 * a feet chart's bands on the same steps, a band without its number painted as no depth; the layer under the depth
 * lines, in their group, from their zoom, decorative (no tap, no id); the lines quieter over it.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { DEPTH_BAND_STEPS_M } from "@app/core";
import { resolveTheme, runtimeStyle } from "@app/map";
import { paintFor } from "../packages/map/src/paint";
import { PMTILES } from "../packages/map/src/tile-access";

const style = JSON.parse(readFileSync(new URL("../packages/map/style/style.json", import.meta.url), "utf8")) as
  { layers: { id: string; type: string; "source-layer"?: string; minzoom?: number }[] };
const meta = JSON.parse(readFileSync(new URL("../packages/map/style/style.meta.json", import.meta.url), "utf8"));
const contract = JSON.parse(readFileSync(new URL("../../pipeline/deliver/tiles/tile-contract.json", import.meta.url), "utf8"));
const theme = (n: string) => JSON.parse(readFileSync(new URL(`../packages/map/style/themes/${n}.json`, import.meta.url), "utf8")) as
  { values: Record<string, unknown> };
const THEMES = ["light", "dark", "cvd"];
/** the shallow edge of each of the 13 fixed steps, metres */
const STEPS = [0, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200];
const WEB = { atlas: "https://tiles.example.invalid/atlas.pmtiles", basemap: "https://tiles.example.invalid/basemap.pmtiles",
              outside: "https://tiles.example.invalid/bc_outside.geojson", assets: "https://tiles.example.invalid/map-assets/" };

function wears(t: string) {
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)["paint_fill"]!["fill-color"];
  const e = createPropertyExpression(paintFor("depth_band", "plain", resolveTheme(t))["fill-color"] as never, "fill-color" as never, spec as never);
  if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
  return (props: Record<string, unknown>) => {
    const c = e.value.evaluate({ zoom: 13 } as never, { type: 3, properties: props } as never) as unknown as
      { r: number; g: number; b: number };
    return "#" + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
}

/** An expression's value for a feature's properties (and feature-state), by MapLibre's own evaluator. */
function evaluate(expr: unknown, group: string, prop: string) {
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)[group]![prop];
  const e = createPropertyExpression(expr as never, prop as never, spec as never);
  if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
  return (props: Record<string, unknown>, state: Record<string, unknown> = {}) =>
    e.value.evaluate({ zoom: 13 } as never, { type: 2, properties: props } as never, state as never) as unknown;
}
/** the same at a zoom of choice */
function evaluateAt(expr: unknown, group: string, prop: string, zoom: number) {
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)[group]![prop];
  const e = createPropertyExpression(expr as never, prop as never, spec as never);
  if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
  return (state: Record<string, unknown>) =>
    e.value.evaluate({ zoom } as never, { type: 3, properties: {} } as never, state as never) as unknown;
}

describe("(T1289) the depth colour bands in the style", () => {
  it("a band wears the fixed step its colour depth (`colour_m`) is in, in every theme: 13 steps in metres, exact edges", () => {
    for (const t of THEMES) {
      const at = wears(t), ramp = STEPS.map((_s, i) => String(theme(t).values[`color.depth.${i}`]).toUpperCase());
      expect(new Set(ramp).size, t).toBe(13);
      // on a step's shallow edge: that step; a hair below it: the step before (MapLibre's step, no fudge)
      expect(STEPS.map((s) => at({ colour_m: s })), t).toEqual(ramp);
      expect(STEPS.slice(1).map((s) => at({ colour_m: s - 0.0001 })), t).toEqual(ramp.slice(0, 12));
      expect(at({ colour_m: 400 }), t).toBe(ramp[12]);
    }
  });

  it("(the release chat 2026-11-29) the deepest water wears the step of its deepest line, never a deeper one", () => {
    const at = wears("light"), c = (i: number) => String(theme("light").values[`color.depth.${i}`]).toUpperCase();
    // an open band stands for its deepest line: 85 m is 60-90, 18 m (Prairie) 15-20 (not 20-30), 141.7 m 120-150
    expect([at({ colour_m: 85 }), at({ colour_m: 18 }), at({ colour_m: 141.7 })]).toEqual([c(8), c(4), c(10)]);
    // a 0-3 m shore band's middle (1.5) is 0-2 water, never "2-5"
    expect(at({ colour_m: 1.5 })).toBe(c(0));
  });

  it("the key's steps are the style's stops (one list of depths for the map and its key)", () => {
    const src = JSON.parse(readFileSync(new URL("../packages/map/style/layers.source.json", import.meta.url), "utf8")) as
      { layers: { id: string; colorModes: { plain: { stops: [number, unknown][] } } }[] };
    const stops = src.layers.find((l) => l.id === "depth_band")!.colorModes.plain.stops.map(([at]) => at);
    expect([0, ...stops]).toEqual([...DEPTH_BAND_STEPS_M]);
    expect(STEPS).toEqual([...DEPTH_BAND_STEPS_M]);
  });

  it("a feet chart's bands land on the same steps: 0-10 ft (middle 1.524 m), 10-20 ft (4.572), 40-50 ft (13.716), 500 ft+ (152.4)", () => {
    const at = wears("light"), c = (i: number) => String(theme("light").values[`color.depth.${i}`]).toUpperCase();
    expect([1.524, 4.572, 13.716, 152.4].map((colour_m) => at({ colour_m }))).toEqual([c(0), c(1), c(3), c(11)]);
  });

  it("a band without its number is no depth: the no-data grey, never the shallowest step", () => {
    for (const t of THEMES) {
      const missing = String(theme(t).values["color.water.ungauged"]).toUpperCase();
      expect([wears(t)({}), wears(t)({ colour_m: "12" }), wears(t)({ deep_m: 12 })], t).toEqual([missing, missing, missing]);
    }
  });

  it("the fill is in the depth group, under the depth lines, from their zoom; decorative (no tap, no id)", () => {
    const ids = style.layers.map((l) => l.id);
    const band = style.layers.find((l) => l.id === "depth_band")!;
    expect([band.type, band["source-layer"], band.minzoom]).toEqual(["fill", "depth_band", 8]);
    expect(ids.indexOf("depth_band")).toBeLessThan(ids.indexOf("contour"));
    expect(ids.indexOf("depth_band")).toBeLessThan(ids.indexOf("contour_index"));
    expect(ids.indexOf("depth_band")).toBeGreaterThan(ids.indexOf("lake"));
    expect(contract.layers.depth_band).toMatchObject({ geometry: "polygon", attrs: ["colour_m", "fine", "lt", "le"], decorative: true, featureId: null, minzoom: 8 });   // T1301 B: the tiles carry the chart from z8 (depth_zoom.DEPTH_START_ZOOM); the style chooses where it draws it
  });

  it("(owner: \"maybe we should go no lines between bands it will look cleaner\") a banded chart's depth lines are not stroked; "
     + "a chart refused for bands keeps its lines, quieter (an opacity under 1); the numbers' layers are untouched", () => {
    for (const t of THEMES) {
      const o = Number(theme(t).values["opacity.contour"]);
      expect(o > 0 && o < 1, t).toBe(true);
      for (const id of ["contour", "contour_index"]) {
        const at = evaluate(paintFor(id, "plain", resolveTheme(t))["line-opacity"], "paint_line", "line-opacity");
        expect([at({ banded: 1 }), at({}), at({ banded: null })], `${t} ${id}`).toEqual([0, o, o]);
      }
      for (const id of ["contour__label", "contour_index__label"])
        expect(JSON.stringify(paintFor(id, "plain", resolveTheme(t))), `${t} ${id}`).not.toContain("banded");
    }
  });

  it("(owner 2026-11-29: \"no fill of original fwa lake shape maybe only a dotted line\"; \"a hatched fill in the uncharted "
     + "part\") under the Depth colouring, where bands draw, a charted lake's plain fill and solid shore give way to a "
     + "quiet hatch under the bands and a dotted shore over them; every other lake, zoom and colouring keeps its own", () => {
    for (const t of THEMES) {
      const tk = resolveTheme(t);
      for (const [id, group, prop] of [["lake", "paint_fill", "fill-opacity"], ["lake__edge", "paint_line", "line-opacity"]] as const) {
        const base = Number(evaluateAt(paintFor(id, "plain", tk)[prop] ?? 1, group, prop, 13)({}));
        const z13 = evaluateAt(paintFor(id, "surveyed", tk)[prop] ?? 1, group, prop, 13);
        const z7 = evaluateAt(paintFor(id, "surveyed", tk)[prop] ?? 1, group, prop, 7);   // below the bands (z8, T1296)
        expect([z13({ survey: "digitised" }), z13({ survey: "sheet" }), z13({}), z7({ survey: "digitised" })], `${t} ${id}`)
          .toEqual([0, base, base, base]);
        // another colouring: the charted lake keeps its fill and shore
        expect(evaluateAt(paintFor(id, "plain", tk)[prop] ?? 1, group, prop, 13)({ survey: "digitised" }), `${t} ${id}`).toBe(base);
      }
      // the hatch (under the bands) and its dotted edge (over them) are drawn on charted lakes only
      for (const [id, group, prop] of [["lake_uncharted", "paint_fill", "fill-opacity"], ["lake_uncharted__edge", "paint_line", "line-opacity"]] as const) {
        const at = evaluateAt(paintFor(id, "plain", tk)[prop] ?? 1, group, prop, 13);
        expect([Number(at({ survey: "digitised" })) > 0, at({ survey: "sheet" }), at({})], `${t} ${id}`).toEqual([true, 0, 0]);
      }
      expect(paintFor("lake_uncharted", "plain", tk)["fill-pattern"], t).toBe("lake_uncharted-hatch");
      expect(Array.isArray(paintFor("lake_uncharted__edge", "plain", tk)["line-dasharray"]), t).toBe(true);
    }
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("lake_uncharted")).toBeLessThan(ids.indexOf("depth_band"));          // the bands cover it
    expect(ids.indexOf("lake_uncharted__edge")).toBeGreaterThan(ids.indexOf("contour_index")); // the dotted shore on top
  });

  it("the composed web style carries the bands from the atlas", () => {
    const web = runtimeStyle(WEB, "light", {}, PMTILES).layers as { id: string; source?: string; "source-layer"?: string }[];
    expect(web.find((l) => l.id === "depth_band")).toMatchObject({ source: "atlas", "source-layer": "depth_band" });
  });
});
