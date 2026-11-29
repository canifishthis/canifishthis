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

describe("(T1289) the depth colour bands in the style", () => {
  it("a band wears the fixed step its deep edge is in, in every theme: 13 steps in metres, an edge on a step in the step below", () => {
    for (const t of THEMES) {
      const at = wears(t), ramp = STEPS.map((_s, i) => String(theme(t).values[`color.depth.${i}`]).toUpperCase());
      expect(new Set(ramp).size, t).toBe(13);
      // just inside each step, and exactly on its deep edge (inclusive): the step's own colour
      expect(STEPS.map((s) => at({ deep_m: s + 0.01 })), t).toEqual(ramp);
      expect(STEPS.slice(1).map((s) => at({ deep_m: s })), t).toEqual(ramp.slice(0, 12));
      expect(at({ deep_m: 400 }), t).toBe(ramp[12]);
    }
  });

  it("the key's steps are the style's stops (one list of depths for the map and its key)", () => {
    const src = JSON.parse(readFileSync(new URL("../packages/map/style/layers.source.json", import.meta.url), "utf8")) as
      { layers: { id: string; colorModes: { plain: { stops: [number, unknown][] } } }[] };
    const stops = src.layers.find((l) => l.id === "depth_band")!.colorModes.plain.stops.map(([at]) => at);
    expect([0, ...stops]).toEqual([...DEPTH_BAND_STEPS_M]);
    expect(STEPS).toEqual([...DEPTH_BAND_STEPS_M]);
  });

  it("a feet chart's bands land on the same steps (10 ft = 3.048 m, 20 ft = 6.096 m, 50 ft = 15.24 m, 500 ft = 152.4 m, 700 ft)", () => {
    const at = wears("light"), c = (i: number) => String(theme("light").values[`color.depth.${i}`]).toUpperCase();
    expect([3.048, 6.096, 15.24, 152.4, 213.36].map((deep_m) => at({ deep_m }))).toEqual([c(1), c(2), c(4), c(11), c(12)]);
  });

  it("a band without its number is no depth: the no-data grey, never the shallowest step", () => {
    for (const t of THEMES) {
      const missing = String(theme(t).values["color.water.ungauged"]).toUpperCase();
      expect([wears(t)({}), wears(t)({ deep_m: "12" })], t).toEqual([missing, missing]);
    }
  });

  it("the fill is in the depth group, under the depth lines, from their zoom; decorative (no tap, no id)", () => {
    const ids = style.layers.map((l) => l.id);
    const band = style.layers.find((l) => l.id === "depth_band")!;
    expect([band.type, band["source-layer"], band.minzoom]).toEqual(["fill", "depth_band", 11]);
    expect(ids.indexOf("depth_band")).toBeLessThan(ids.indexOf("contour"));
    expect(ids.indexOf("depth_band")).toBeLessThan(ids.indexOf("contour_index"));
    expect(ids.indexOf("depth_band")).toBeGreaterThan(ids.indexOf("lake"));
    expect(contract.layers.depth_band).toMatchObject({ geometry: "polygon", attrs: ["deep_m"], decorative: true, featureId: null, minzoom: 11 });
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

  it("(owner: \"the fwa lake outline leaves weird boarders\") under the Depth colouring a charted lake draws no FWA shoreline "
     + "and the rim beside its bands is the palest step; every other lake, and every other colouring, keeps its shoreline", () => {
    for (const t of THEMES) {
      const tk = resolveTheme(t);
      // the strip of FWA water beside the chart is the chart's rim, a band feature with deep_m 0: the palest step
      expect(wears(t)({ deep_m: 0 }), t).toBe(String(tk["color.depth.0"]).toUpperCase());
      const at = evaluate(paintFor("lake__edge", "surveyed", tk)["line-opacity"] ?? 1, "paint_line", "line-opacity");
      expect([at({}, { survey: "digitised" }), at({}, { survey: "sheet" }), at({}, {})], t).toEqual([0, 1, 1]);
      expect(JSON.stringify(paintFor("lake__edge", "plain", tk)["line-opacity"] ?? 1), t).not.toContain("survey");
    }
  });

  it("the composed web style carries the bands from the atlas", () => {
    const web = runtimeStyle(WEB, "light", {}, PMTILES).layers as { id: string; source?: string; "source-layer"?: string }[];
    expect(web.find((l) => l.id === "depth_band")).toMatchObject({ source: "atlas", "source-layer": "depth_band" });
  });
});
