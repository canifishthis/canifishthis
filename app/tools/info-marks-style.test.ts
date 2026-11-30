/**
 * (T1332 M2 + R3) THE INFO CARD'S MAP MARKS, ASKED OF MAPLIBRE ITSELF: their sources and layers validate under the
 * renderer's own style spec (as `style-spec.test.ts` asks of the generated style), and a cluster's badge, composed BY the
 * map from its sums, wears exactly the letters of the kinds in it (AGENTS 33: the whole string), a single mark its own;
 * no layer writes words beside a cluster (owner 2026-11-30, "C: no words on clusters").
 */
import { describe, expect, it } from "vitest";
import { expression, validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { accessClusterLetters, accessMarkLetter, streamMarkClusterText, streamMarkRange, type AccessClusterCounts } from "@app/core";
import { ACCESS_CLUSTER, NUMBER_CLUSTER, INFO_ACCESS_SOURCE, INFO_NUMBER_SOURCE, INFO_REACH_SOURCE, infoLayers } from "../packages/map/src/info-marks";

const empty = { type: "FeatureCollection", features: [] };

/** An expression evaluated as MapLibre evaluates a symbol's text over one feature's properties. */
function evaluate(expr: unknown, properties: Record<string, unknown>): unknown {
  const e = expression.createExpression(expr, { type: "string", "property-type": "data-driven", expression: { interpolated: false, parameters: ["zoom", "feature"] } } as never);
  if (e.result !== "success") throw new Error(JSON.stringify(e.value));
  return e.value.evaluate({ zoom: 12 }, { type: "Point", properties } as never);
}

describe("the Info marks under MapLibre's own spec", () => {
  for (const theme of ["light", "dark", "cvd"]) {
    it(`${theme}: the three sources (the access one clustered) and every layer validate`, () => {
      const L = infoLayers(theme);
      const errors = validateStyleMin({
        version: 8, glyphs: "https://example.invalid/{fontstack}/{range}.pbf",
        sources: { [INFO_REACH_SOURCE]: { type: "geojson", data: empty }, [INFO_NUMBER_SOURCE]: { type: "geojson", data: empty, ...NUMBER_CLUSTER },
                   [INFO_ACCESS_SOURCE]: { type: "geojson", data: empty, ...ACCESS_CLUSTER } },
        layers: [...L.reach, ...L.numbers, ...L.access],
      } as Parameters<typeof validateStyleMin>[0]);
      expect(errors.map((e) => e.message)).toEqual([]);
    });
  }
});

describe("a cluster's badge, as the map writes it", () => {
  const cases: AccessClusterCounts[] = [
    { launches: 3, camps: 1 }, { launches: 1 }, { camps: 2 }, { docks: 1, marinas: 1 }, { launches: 2, docks: 1, marinas: 3, camps: 1 },
    { marinas: 1, camps: 1 },
  ];
  const letters = ["BC", "B", "C", "DM", "BDMC", "MC"];
  cases.forEach((c, i) =>
    it(`${JSON.stringify(c)}: "${letters[i]}"`, () => {
      expect(evaluate(accessClusterLetters(), { ...c, point_count: 2 })).toBe(letters[i]);
    }));

  it("no layer writes words beside a cluster: its badge is its letters alone", () => {
    for (const theme of ["light", "dark"])
      expect(infoLayers(theme).access.filter((l) => l.type === "symbol").map((l) => l.id))
        .toEqual(["t1332-info-access-letter", "t1332-info-access-cluster-letters"]);
  });

  it("a single mark's letter by its kind", () => {
    expect(["launch", "dock", "marina", "camp"].map((kind) => evaluate(accessMarkLetter(), { kind }))).toEqual(["B", "D", "M", "C"]);
  });
});

describe("a cluster of the stream's numbers, as the map writes it", () => {
  it("the run of numbers it holds, as core says it", () => {
    for (const [lo, hi] of [[4, 5], [1, 3], [12, 14], [7, 7]] as const)
      expect(evaluate(streamMarkClusterText(), { lo, hi, point_count: 2 })).toBe(streamMarkRange(lo, hi));
    expect(streamMarkRange(4, 5)).toBe("4\u20135");
    expect(streamMarkRange(7, 7)).toBe("7");
  });
});
