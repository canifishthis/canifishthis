/**
 * (T1825, T2198) THE DASH OF A RIVER WHOSE CLARITY NOBODY KNOWS CAN BE SEEN. The solid line under it has the same colour, so it is faint
 * exactly where the dash is drawn, in the style the map starts with and in every later repaint; on a water's focused map, where the other
 * waters have no dash, their line stays. And a river with its own gauge is the wider one.
 */
import { describe, expect, it } from "vitest";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { baseAdapter, type MapHandle } from "../packages/map/src/contract";
import { KNOWN, STREAM_HEAVY, UNCLEAR_LAYER } from "../packages/map/src/paint";
import { runtimeStyle } from "../packages/map/src/runtime-style";
import { PMTILES } from "../packages/map/src/tile-access";

const spec = (latest as unknown as { paint_line: Record<string, never> }).paint_line["line-opacity"]!;
const opacity = (value: unknown, state: Record<string, unknown>) => {
  const e = createPropertyExpression(value ?? 1, "line-opacity" as never, spec);
  if (e.result !== "success") throw new Error(JSON.stringify(e.value));
  return Math.round(Number(e.value.evaluate({ zoom: 12 } as never, { type: 2, properties: { ord: 5 } } as never, state as never)) * 100) / 100;
};
type Paints = Record<string, Record<string, unknown>>;
/** [the solid line, the wider one over it, the dash] */
const drawn = (paint: Paints, state: Record<string, unknown>) => ["stream", STREAM_HEAVY, UNCLEAR_LAYER].map((id) => opacity(paint[id]?.["line-opacity"], state));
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

const U = KNOWN.unclear, G = KNOWN.ownGauge;
describe("the dash of unknown clarity", () => {
  for (const [name, of] of [["the first style", started], ["a repaint", painted]] as const) {
    it(`${name}: the solid line is faint under the dash, and whole for every other water`, () => {
      const p = of("standing");
      expect(drawn(p, { standing: 40, kn: U })).toEqual([0.3, 0, 1]);
      expect(drawn(p, { kn: U })).toEqual([0.3, 0, 1]);
      expect(drawn(p, { standing: 40, kn: U + G })).toEqual([0, 0.3, 1]);
      expect(drawn(p, { standing: 40, kn: G })).toEqual([0, 1, 0]);
      expect(drawn(p, { standing: 40 })).toEqual([1, 0, 0]);
      expect(drawn(p, { standing: -1 })).toEqual([1, 0, 0]);
      expect(drawn(p, {})).toEqual([1, 0, 0]);
      expect(drawn(of("plain"), { kn: U + G })).toEqual([1, 0, 0]);
    });
  }
  it("a focused map: this water keeps its dash, another keeps its line", () => {
    const p = painted("standing", true);
    expect(drawn(p, { kn: U, part: true })).toEqual([0, 0.3, 1]);   // the part is the wide line
    const [line, , dash] = drawn(p, { kn: U });
    expect([line! > 0, dash]).toEqual([true, 0]);
  });
});
