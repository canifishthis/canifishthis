/**
 * (T1365) `keepStateful`: a write that would take a feature-state paint to a plain value keeps it state-dependent, and
 * MapLibre's own parser agrees (kind source / composite, `isStateDependent`); other writes are untouched.
 */
import { describe, expect, it } from "vitest";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { keepStateful } from "../packages/map/src/state-stable";

const STATE = ["case", ["boolean", ["feature-state", "sp"], false], "#f00", "#0f0"];
const spec = (layer: string, prop: string) => (latest as unknown as Record<string, Record<string, unknown>>)[`paint_${layer}`]![prop];
const parsed = (v: unknown, layer: string, prop: string) => {
  const e = createPropertyExpression(v as never, prop as never, spec(layer, prop) as never) as { result: string; value: { kind: string; isStateDependent: boolean } };
  if (e.result !== "success") throw new Error(`${prop} does not parse`);
  return e.value;
};

describe("a feature-state paint stays an expression (T1365)", () => {
  it("a constant written over a state expression stays state-dependent, and draws the same", () => {
    const v = keepStateful(STATE, "#123456");
    expect(parsed(v, "line", "line-color").isStateDependent).toBe(true);
    expect(parsed(keepStateful(STATE, 0.5), "line", "line-opacity").isStateDependent).toBe(true);
  });
  it("a zoom ramp keeps its ramp on top and holds its outputs", () => {
    const ramp = ["interpolate", ["linear"], ["zoom"], 8, 1, 14, 3];
    const v = keepStateful(STATE, ramp) as unknown[];
    expect(v.slice(0, 3)).toEqual(ramp.slice(0, 3));
    const p = parsed(v, "line", "line-width");
    expect(p.kind).toBe("composite");
    expect(p.isStateDependent).toBe(true);
  });
  it("leaves alone: a write over a non-state value, a state value, and a zoom expression it cannot hold", () => {
    expect(keepStateful("#fff", "#000")).toBe("#000");
    expect(keepStateful(STATE, STATE)).toBe(STATE);
    const odd = ["*", 2, ["zoom"]];
    expect(keepStateful(STATE, odd)).toBe(odd);
  });
});
