/**
 * (T1825, bug hunt r14-paint-2) THE DASH OF A RIVER WITH A READING AND NO USUAL RANGE CAN BE SEEN. The solid line under it has the
 * same grey, so it is hidden exactly where the dash is drawn, in the style the map starts with and in every later repaint; on a
 * water's focused map, where the other waters have no dash, their grey line stays. And the key's "zoom in" is the style's own zoom.
 */
import { describe, expect, it } from "vitest";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { MAP_KEY, OBSTACLE_Z, PRIVATE_LAND_Z } from "@app/core";
import { baseAdapter, type MapHandle } from "../packages/map/src/contract";
import { NOBASELINE_LAYER, STREAM_HEAVY } from "../packages/map/src/paint";
import { runtimeStyle } from "../packages/map/src/runtime-style";
import { MAP_STYLE } from "../packages/map/src/style";
import { PMTILES } from "../packages/map/src/tile-access";

const spec = (latest as unknown as { paint_line: Record<string, never> }).paint_line["line-opacity"]!;
const opacity = (value: unknown, state: Record<string, unknown>) => {
  const e = createPropertyExpression(value ?? 1, "line-opacity" as never, spec);
  if (e.result !== "success") throw new Error(JSON.stringify(e.value));
  return Math.round(Number(e.value.evaluate({ zoom: 12 } as never, { type: 2, properties: { ord: 5 } } as never, state as never)) * 100) / 100;
};
type Paints = Record<string, Record<string, unknown>>;
/** [the solid line, the wider one over it, the dash] */
const drawn = (paint: Paints, state: Record<string, unknown>) => ["stream", STREAM_HEAVY, NOBASELINE_LAYER].map((id) => opacity(paint[id]?.["line-opacity"], state));
const painted = (mode: string, focus = false): Paints => {
  const paint: Paints = {};
  const h: MapHandle = { setVisibility: () => {}, setPaint: (id, prop, v) => { (paint[id] ??= {})[prop] = v; } } as MapHandle;
  const a = baseAdapter();
  a.setLayerMode(h, "stream", mode, "light");
  if (focus) a.setFocus(h, true, "light");
  return paint;
};
const started = (mode: string): Paints => Object.fromEntries((runtimeStyle({ atlas: "a.pmtiles", basemap: "b.pmtiles" } as never, "light", { stream: mode }, PMTILES) as
  unknown as { layers: { id: string; paint?: Record<string, unknown> }[] }).layers.map((l) => [l.id, l.paint ?? {}]));

describe("the no-usual-range dash", () => {
  for (const [name, of] of [["the first style", started], ["a repaint", painted]] as const) {
    it(`${name}: the solid line is not drawn under the dash, and is drawn for every other water`, () => {
      const p = of("standing");
      expect(drawn(p, { standing: -1 })).toEqual([0, 0, 1]);
      expect(drawn(p, { standing: -1, selected: true })).toEqual([0, 0, 1]);
      expect(drawn(p, { standing: 40 })).toEqual([1, 0, 0]);
      expect(drawn(p, {})).toEqual([1, 0, 0]);
      expect(drawn(of("plain"), { standing: -1 })).toEqual([1, 0, 0]);
    });
  }
  it("a focused map: this water keeps its dash, another keeps its grey line", () => {
    const p = painted("standing", true);
    expect(drawn(p, { standing: -1, part: true })).toEqual([0, 0, 1]);
    const [line, , dash] = drawn(p, { standing: -1 });
    expect([line! > 0, dash]).toEqual([true, 0]);
  });
});

describe("the key's words for private land", () => {
  it("say to zoom in exactly where the map does not draw it yet", () => {
    expect(MAP_STYLE.layers.find((l) => l.id === "parcel_private")!.minzoom).toBe(PRIVATE_LAND_Z);
    expect(MAP_STYLE.layers.find((l) => l.id === "obstacle")!.minzoom).toBe(OBSTACLE_Z);   // (T2122)
    expect([MAP_KEY.privateLand, MAP_KEY.privateLandFar]).toEqual(["Private land", "Private land: zoom in to see it"]);
  });
});
