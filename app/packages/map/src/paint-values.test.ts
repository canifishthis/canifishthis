/**
 * (T1365, kind f80d45554ca11ac0: `TypeError this.expression.evaluate is not a function` in MapLibre's `updatePaintArray`, reached from
 * `setFeatureState` after a tile loads) EVERY PAINT VALUE THE MAP IS HANDED IS A VALID MAPLIBRE VALUE: a constant of the property's type
 * (a string, a number, an array of numbers for a dash or an offset) or an EXPRESSION (an array whose head is the operator's name). Never
 * `undefined`, `null`, a legacy function object (`{ stops: … }`) or an array that is neither. This pins what is checked from our side
 * (the generated style's paint and every value a look sets, through every layer's every mode): a value of another shape is the one
 * way our own style could make a binder with no expression. The report itself is read as a MapLibre race (a layer's paint going between a
 * constant and a feature-state expression while a tile loads), which no test of values can reach; see T1365.
 */
import { describe, expect, it } from "vitest";
import { baseAdapter, type MapHandle } from "./adapters/contract";
import { MAP_STYLE, STYLE_META } from "./style";

/** what is wrong with one paint value, or null */
function paintValueProblem(v: unknown): string | null {
  if (v === undefined || v === null) return `${v} is not a paint value`;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return null;
  if (Array.isArray(v)) {
    if (v.length > 0 && typeof v[0] === "string") return null;                 // an expression: ["case", …]
    return v.every((x) => typeof x === "number") ? null : `an array that is neither an expression nor numbers: ${JSON.stringify(v).slice(0, 60)}`;
  }
  return `an object (a legacy function?): ${JSON.stringify(v).slice(0, 60)}`;
}

describe("(T1365) paint values are constants or expressions", () => {
  it("catches each shape that is neither", () => {
    expect(paintValueProblem(undefined)).toMatch(/undefined/);
    expect(paintValueProblem(null)).toMatch(/null/);
    expect(paintValueProblem({ stops: [[1, 2]] })).toMatch(/object/);
    expect(paintValueProblem([{ a: 1 }, "x"])).toMatch(/neither/);
    expect([paintValueProblem(["case", 1, 2]), paintValueProblem([4, 3]), paintValueProblem("solid"), paintValueProblem(0.5)]).toEqual([null, null, null, null]);
  });

  it("the generated style's paint, every layer", () => {
    const layers = (MAP_STYLE as unknown as { layers: { id: string; paint?: Record<string, unknown> }[] }).layers;
    const bad = layers.flatMap((l) => Object.entries(l.paint ?? {}).map(([k, v]) => [`${l.id}.${k}`, paintValueProblem(v)] as const)).filter(([, p]) => p);
    expect(bad).toEqual([]);
  });

  it("every value a look sets, in every mode of every layer, in every theme", () => {
    const bad: string[] = [];
    const h: MapHandle = { setVisibility: () => {}, setFeatureState: () => {}, clearFeatureStates: () => {},
                           setPaint: (l, p, v) => { const x = paintValueProblem(v); if (x) bad.push(`${l}.${p}: ${x}`); } };
    let n = 0;
    for (const theme of ["light", "dark", "cvd"]) for (const [layer, modes] of Object.entries(STYLE_META.colorModes)) for (const m of Object.keys(modes)) {
      baseAdapter("web").setLayerMode(h, layer, m, theme); n++;
    }
    expect(n).toBeGreaterThan(30);
    expect([...new Set(bad)]).toEqual([]);
  });
});
