/**
 * (T1332 M2 + R3) THE INFO CARD'S MAP MARKS, ASKED OF MAPLIBRE ITSELF: their sources and layers validate under the
 * renderer's own style spec (as `style-spec.test.ts` asks of the generated style), and a cluster's image, named BY the map
 * from its sums, is exactly the one that draws the icons of the kinds in it (AGENTS 33: the whole string), a single mark its
 * own; no layer writes words or letters beside a cluster (owner 2026-11-30, "C: no words on clusters"; 2026-12-04: icons).
 */
import { describe, expect, it } from "vitest";
import { expression, validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { accessClusterImage, accessImageName, accessMarkImage, streamMarkClusterText, streamMarkRange, type AccessClusterCounts } from "@app/core";
import { accessImages } from "../packages/map/src/access-icons";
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

describe("an access mark's and a cluster's image, as the map names it", () => {
  const cases: [AccessClusterCounts, string][] = [
    [{ launches: 3, camps: 1 }, "access-sc"], [{ launches: 1 }, "access-s"], [{ camps: 2 }, "access-c"], [{ docks: 1, marinas: 1 }, "access-a"],
    [{ launches: 2, docks: 1, marinas: 3, camps: 1 }, "access-sac"], [{ marinas: 1, camps: 1 }, "access-ac"],
  ];
  cases.forEach(([c, name]) =>
    it(`${JSON.stringify(c)}: "${name}"`, () => {
      expect(evaluate(accessClusterImage(), { ...c, point_count: 2 })).toBe(name);
      // and that image exists, in every theme
      for (const theme of ["light", "dark", "cvd"]) expect(accessImages(theme).map((g) => g.id)).toContain(name);
    }));

  it("a cluster of possibly private marks only is the brown image of THEIR icons; a mixed one wears its public kinds', plain", () => {
    expect(evaluate(accessClusterImage(), { launches_private: 2, docks_private: 1, private: 3, point_count: 3 })).toBe("access-sa-p");
    expect(evaluate(accessClusterImage(), { launches: 1, camps_private: 1, private: 1, point_count: 2 })).toBe("access-s");
  });

  it("the phone's per-theme name ending is the last part of the name", () => {
    expect(evaluate(accessClusterImage(".dark"), { launches: 1, point_count: 2 })).toBe("access-s.dark");
    expect(evaluate(accessMarkImage(".dark"), { kind: "camp", private: true })).toBe("access-c-p.dark");
  });

  it("no layer writes letters or words beside an access mark: symbols of icons alone", () => {
    for (const theme of ["light", "dark"])
      for (const l of infoLayers(theme).access) {
        expect(l.type).toBe("symbol");
        expect(Object.keys(l.layout!).filter((k) => k.startsWith("text-"))).toEqual([]);
      }
  });

  it("a single mark's image by its kind (a dock and a marina are both the anchor); brown when it may be private", () => {
    expect(["launch", "dock", "marina", "camp"].map((kind) => evaluate(accessMarkImage(), { kind }))).toEqual(["access-s", "access-a", "access-a", "access-c"]);
    expect(evaluate(accessMarkImage(), { kind: "launch", private: true })).toBe(accessImageName(["sail"], true));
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
