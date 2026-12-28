/**
 * (T812) The closed-area circles' source and look: drawn in the Salmon view only, the day's circles in their status, the
 * legend's "only" honoured, every colour a theme token (none undefined in any theme).
 */
import { describe, expect, it } from "vitest";
import type { SalmonFacts, StatusIndex } from "@app/core";
import { CLOSED_PART_STATUS, CLOSED_PART_TOKEN, closedAreasData, NO_CIRCLES, SALMON_CIRCLE_TOKENS, salmonCircleLayers, salmonCirclesData } from "./salmon-circles";
import { STYLE_META } from "./style";

const RING: [number, number][] = [[-126.28, 55.15], [-126.27, 55.15], [-126.27, 55.16], [-126.28, 55.15]];
const facts = {
  handles: "0011223344556677", chains: 2, loaded: [], chainOf: () => 0,
  payload: {
    format: "salmon/4", credit: "DFO", default: 0, regions: {}, gears: [], unmapped: [],
    verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "closed", t: "No fishing for salmon" }],
    chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] },
             { r: ["6"], w: "Babine Lake — Morrison Creek", l: ["6:babine-lake#closed:f4c347aad97f"],
               sp: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], g: [0, -1], m: [0, 3] }],
    ca: { "6:babine-lake#closed:f4c347aad97f": { c: [-126.275, 55.152], radius: 400, g: RING, chain: 1, r: "6", w: "Babine Lake — Morrison Creek", items: [] } },
  },
} as unknown as SalmonFacts;
const DAY = new Date(2026, 7, 10);

describe("the closed-area circles on the map (T812)", () => {
  it("draws the day's circles in the Salmon view only", () => {
    const got = salmonCirclesData({ facts, day: DAY }, "salmon");
    expect(got.features).toEqual([{ type: "Feature", properties: { id: "6:babine-lake#closed:f4c347aad97f", status: "closed" },
                                    geometry: { type: "Polygon", coordinates: [RING] } }]);
    expect(salmonCirclesData({ facts, day: DAY }, "status")).toEqual(NO_CIRCLES);
    expect(salmonCirclesData({ facts, day: DAY }, undefined)).toEqual(NO_CIRCLES);
    expect(salmonCirclesData(null, "salmon")).toEqual(NO_CIRCLES);
  });

  it("honours the legend's one class (`only`)", () => {
    expect(salmonCirclesData({ facts, day: DAY, only: "open" }, "salmon").features).toEqual([]);
    expect(salmonCirclesData({ facts, day: DAY, only: "closed" }, "salmon").features).toHaveLength(1);
  });

  it("paints from the theme's tokens: every status colour defined in every theme", () => {
    for (const theme of Object.keys(STYLE_META.themes)) {
      const t = STYLE_META.themes[theme] as Record<string, string>;
      for (const tok of [...Object.values(SALMON_CIRCLE_TOKENS), "color.salmon.casing"]) expect(t[tok], `${theme} ${tok}`).toBeTruthy();
      const layers = salmonCircleLayers(theme);
      expect(layers.map((l) => l.type)).toEqual(["fill", "line", "line"]);
      const fill = layers[0]!.paint["fill-color"] as unknown[];
      expect(fill).toContain(t["color.salmon.closed"]);
      expect(fill.some((x) => x === undefined)).toBe(false);
    }
  });
});

/** (T1801, owner 2026-12-23, answer A: "solid red, only on closed days") the closed part of a lake, on the Standard map only */
describe("the closed parts of lakes on the Standard map (T1801)", () => {
  const parts = { parts: { "seton": { g: RING, d: [[92, 152]] as [number, number][], i: "wbk:1" } } };
  const on = (m: number, d: number, only: "closed" | "own" | null = null) => ({ index: {} as StatusIndex, day: new Date(2026, m, d), only });
  const salmon = { facts, day: DAY };

  it("draws the part on its closed days, on the Standard map, and nothing on another day or map", () => {
    expect(closedAreasData({ salmon, parts, status: on(3, 1) }, "profile").features).toEqual([
      { type: "Feature", properties: { id: "seton", status: CLOSED_PART_STATUS }, geometry: { type: "Polygon", coordinates: [RING] } }]);
    expect(closedAreasData({ salmon, parts, status: on(5, 1) }, "profile")).toEqual(NO_CIRCLES);
    for (const mode of ["standing", "runs", undefined]) expect(closedAreasData({ salmon, parts, status: on(3, 1) }, mode)).toEqual(NO_CIRCLES);
    // the Salmon view keeps its own circles, and never shows the part
    expect(closedAreasData({ salmon, parts, status: on(3, 1) }, "salmon")).toEqual(salmonCirclesData(salmon, "salmon"));
  });

  it("follows the legend's one class, and needs the status day", () => {
    expect(closedAreasData({ salmon, parts, status: on(3, 1, "closed") }, "profile").features).toHaveLength(1);
    expect(closedAreasData({ salmon, parts, status: on(3, 1, "own") }, "profile")).toEqual(NO_CIRCLES);
    expect(closedAreasData({ salmon, parts, status: null }, "profile")).toEqual(NO_CIRCLES);
    expect(closedAreasData({ salmon, parts: null, status: on(3, 1) }, "profile")).toEqual(NO_CIRCLES);
  });

  it("wears the Standard map's closed colour in every theme, with no casing", () => {
    for (const theme of Object.keys(STYLE_META.themes)) {
      const red = (STYLE_META.themes[theme] as Record<string, string>)[CLOSED_PART_TOKEN];
      const [fill, casing, edge] = salmonCircleLayers(theme).map((l) => l.paint);
      const of = (x: unknown) => (x as unknown[])[(x as unknown[]).indexOf(CLOSED_PART_STATUS) + 1];
      expect(red, theme).toBeTruthy();
      expect([of(fill!["fill-color"]), of(edge!["line-color"]), casing!["line-opacity"]], theme)
        .toEqual([red, red, ["match", ["get", "status"], CLOSED_PART_STATUS, 0, 1]]);
    }
  });
});
