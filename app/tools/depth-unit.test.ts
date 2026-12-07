import { describe, expect, it } from "vitest";
import { createExpression } from "@maplibre/maplibre-gl-style-spec";
import { MAP_STYLE } from "../packages/map/src/style";
import { depthTextFields, withDepthUnit } from "../packages/map/src/depth-unit";

const IDS = ["contour__label", "contour_index__label"];
const text = (field: unknown, depth_m: number) => {
  const e = createExpression(field as never, "text-field");
  if (e.result !== "success") throw new Error("text-field does not parse");
  return e.value.evaluate({ zoom: 14 }, { type: 2, properties: { depth_m }, geometry: [] } as never);
};

describe("(T1403 item 4) the depth lines' numbers follow the Depth units setting", () => {
  const layers = MAP_STYLE.layers as never as { id: string; metadata?: Record<string, unknown>; layout?: Record<string, unknown> }[];
  it("metres: the style's own text, one unit (\"22 m\")", () => {
    const f = depthTextFields(layers, "metres");
    expect(f.map(([id]) => id).sort()).toEqual([...IDS].sort());
    for (const [, field] of f) expect([3.048, 22, 15.24].map((m) => text(field, m))).toEqual(["3 m", "22 m", "15.2 m"]);
  });
  it("feet: whole feet only (\"72 ft\"), never both", () => {
    for (const [, field] of depthTextFields(layers, "feet")) {
      const out = [3.048, 22, 15.24, 99.06].map((m) => text(field, m));
      expect(out).toEqual(["10 ft", "72 ft", "50 ft", "325 ft"]);
      for (const o of out) expect(o).not.toContain(" m");
    }
  });
  it("the phone's copy is written in feet in place, and left alone in metres", () => {
    const copy = JSON.parse(JSON.stringify(layers)) as typeof layers;
    withDepthUnit(copy, "metres");
    expect(JSON.stringify(copy)).toBe(JSON.stringify(layers));
    withDepthUnit(copy, "feet");
    for (const id of IDS) expect(text(copy.find((l) => l.id === id)!.layout!["text-field"], 22)).toBe("72 ft");
  });
});
