/**
 * T1296 — A VERY SHALLOW LAKE'S DEPTH COLOURS (owner 2026-11-30, from the pictures: "B: whole ramp").
 *
 * The tiles mark `fine` 1 on every band of a lake whose deepest depth line is under 3.1 m (decided once in Python,
 * `pipeline/deliver/tiles/depth_fine.py`). Pinned here through MapLibre's own evaluator on what the app hands the renderer: such a
 * band is drawn by `depth_band_fine` alone, on 0.5 m steps over `color.depth.0`..`6`; every other band by `depth_band` alone, on
 * the 13 steps as before (a tile without the attribute included). Never both, never neither.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createPropertyExpression, featureFilter, latest } from "@maplibre/maplibre-gl-style-spec";
import { DEPTH_FINE_STEPS_M } from "@app/core";
import { resolveTheme } from "@app/map";
import { paintFor } from "../packages/map/src/paint";

const style = JSON.parse(readFileSync(new URL("../packages/map/style/style.json", import.meta.url), "utf8")) as
  { layers: { id: string; type: string; "source-layer"?: string; minzoom?: number; filter?: unknown }[] };
const src = JSON.parse(readFileSync(new URL("../packages/map/style/layers.source.json", import.meta.url), "utf8")) as
  { layers: { id: string; group: string; colorModes: { plain: { stops: [number, { token: string }][] } } }[] };
const theme = (n: string) => JSON.parse(readFileSync(new URL(`../packages/map/style/themes/${n}.json`, import.meta.url), "utf8")) as
  { values: Record<string, unknown> };
const THEMES = ["light", "dark", "cvd"];

/** the colour a layer's paint gives a band with these properties, by MapLibre's evaluator */
function wears(layer: string, t: string) {
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)["paint_fill"]!["fill-color"];
  const e = createPropertyExpression(paintFor(layer, "plain", resolveTheme(t))["fill-color"] as never, "fill-color" as never, spec as never);
  if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
  return (props: Record<string, unknown>) => {
    const c = e.value.evaluate({ zoom: 13 } as never, { type: 3, properties: props } as never) as unknown as { r: number; g: number; b: number };
    return "#" + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
}
/** the layer that draws a band with these properties: exactly one of the two */
function drawnBy(props: Record<string, unknown>): string[] {
  return ["depth_band", "depth_band_fine"].filter((id) => {
    const f = featureFilter(style.layers.find((l) => l.id === id)!.filter as never, `layers.${id}.filter`);
    return f.filter({ zoom: 13 } as never, { type: 3, properties: props, geometry: [] } as never);
  });
}
/** the colour a band wears on the map: by the one layer that draws it */
const onMap = (t: string) => (props: Record<string, unknown>) => {
  const [layer] = drawnBy(props);
  return wears(layer!, t)(props);
};
const ramp = (t: string) => Array.from({ length: 13 }, (_v, i) => String(theme(t).values[`color.depth.${i}`]).toUpperCase());

describe("(T1296) a very shallow lake's depth colours", () => {
  it("a 1.5 m lake (Albert Head Lagoon: lines at 0.5, 1, 1.5 m) wears depth.0 to depth.3, in every theme", () => {
    for (const t of THEMES) {
      const c = ramp(t), at = onMap(t);
      // its bands' colour depths: the middles 0.25, 0.75, 1.25 and, inside the 1.5 m line, the line itself
      expect([0.25, 0.75, 1.25, 1.5].map((colour_m) => at({ colour_m, fine: 1 })), t).toEqual([c[0], c[1], c[2], c[3]]);
    }
  });

  it("a 27 m lake (lines every 3 m) keeps today's 13 steps", () => {
    for (const t of THEMES) {
      const c = ramp(t), at = onMap(t);
      expect([1.5, 4.5, 7.5, 10.5, 13.5, 16.5, 19.5, 22.5, 25.5, 27].map((colour_m) => at({ colour_m })), t)
        .toEqual([c[0], c[1], c[2], c[3], c[3], c[4], c[4], c[5], c[5], c[5]]);
    }
  });

  it("the fine steps: 0.5 m each, a value on a step's shallow edge in that step, 3 m and deeper the seventh colour", () => {
    const c = ramp("light"), at = wears("depth_band_fine", "light");
    expect([0, 0.5, 1, 1.5, 2, 2.5, 3, 40].map((colour_m) => at({ colour_m, fine: 1 }))).toEqual([...c.slice(0, 7), c[6]]);
    expect([0.4999, 0.9999, 2.9999].map((colour_m) => at({ colour_m, fine: 1 }))).toEqual([c[0], c[1], c[5]]);
    // a band without its number is no depth, as on the 13 steps
    expect(at({ fine: 1 })).toBe(String(theme("light").values["color.water.ungauged"]).toUpperCase());
  });

  it("the style's fine stops are the key's steps (one list, emitted from Python)", () => {
    const stops = src.layers.find((l) => l.id === "depth_band_fine")!.colorModes.plain.stops;
    expect([0, ...stops.map(([at]) => at)]).toEqual([...DEPTH_FINE_STEPS_M]);
    expect(stops.map(([, r]) => r.token)).toEqual(["color.depth.1", "color.depth.2", "color.depth.3", "color.depth.4", "color.depth.5", "color.depth.6"]);
  });

  it("each band is drawn by exactly one layer: `fine` by the fine one, any other (a tile from before the attribute too) by today's", () => {
    expect([drawnBy({ colour_m: 1, fine: 1 }), drawnBy({ colour_m: 1 }), drawnBy({ colour_m: 1, fine: 0 })])
      .toEqual([["depth_band_fine"], ["depth_band"], ["depth_band"]]);
  });

  it("the fine layer sits with today's: the same source layer, zoom and group, under the depth lines", () => {
    const ids = style.layers.map((l) => l.id);
    const band = style.layers.find((l) => l.id === "depth_band")!, fine = style.layers.find((l) => l.id === "depth_band_fine")!;
    expect([fine.type, fine["source-layer"], fine.minzoom]).toEqual([band.type, band["source-layer"], band.minzoom]);
    expect(src.layers.find((l) => l.id === "depth_band_fine")!.group).toBe("depth");
    expect(ids.indexOf("depth_band_fine")).toBe(ids.indexOf("depth_band") + 1);
    expect(ids.indexOf("depth_band_fine")).toBeLessThan(ids.indexOf("contour"));
  });
});
