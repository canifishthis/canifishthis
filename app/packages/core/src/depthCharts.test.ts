import { describe, expect, it } from "vitest";
import { CHART_MAP_LOCK, chartCover, chartMapHeight, chartTiles, DEPTH_CHART_WORDS, depthChartFile, depthChartName, depthChartsMade, depthChartsRefusal, parseDepthCharts, sheetBox, type SheetCorners } from "./depthCharts";

const Q: SheetCorners = [[-120, 50.01], [-119.98, 50.01], [-119.98, 50], [-120, 50]];
const row = (o: object = {}) => ({ year: 1974, unit: "feet", regions: ["3"], lakes: { 11: Q }, ...o });
const index = (charts: object) => ({ format: "depth-charts/1", minAppVersion: "0.0.0", regions: {}, charts });

describe("the depth charts' index (T1910)", () => {
  it("gives a lake its charts, newest first, the ones with no year last", () => {
    const x = parseDepthCharts(index({ "00000001": row(), "00000002": row({ year: null, unit: null, lakes: { 11: null, 12: Q } }), "00000003": row({ year: 1990, unit: "metres" }) }))!;
    expect(x.lakes.get("wbk:11")!.map((c) => [c.sheet, c.year, c.unit, c.corners !== null])).toEqual([
      ["00000003", 1990, "metres", true], ["00000001", 1974, "feet", true], ["00000002", null, null, false]]);
    expect(x.lakes.get("wbk:12")!.map((c) => c.sheet)).toEqual(["00000002"]);
    expect(x.lakes.get("wbk:13")).toBeUndefined();
  });
  it("refuses what it cannot read, and says why", () => {
    expect(depthChartsRefusal(null)).toBe("not a readable depth-charts/1 index (not an object)");
    expect(depthChartsRefusal({ format: "depth-charts/2" })).toBe("not a readable depth-charts/1 index (format depth-charts/2)");
    expect(depthChartsRefusal({ format: "depth-charts/1" })).toBe("not a readable depth-charts/1 index (no charts)");
    for (const bad of [{ year: "1974" }, { unit: "fathoms" }, { regions: "3" }, { regions: [] }, { lakes: { 11: Q.slice(1) } }, { lakes: { x: null } }])
      expect(depthChartsRefusal(index({ "00000001": row(bad) }))).toBe("not a readable depth-charts/1 index (chart 00000001)");
    const pack = { charts: 2, lakes: 1, bytes: 9, sha256: "a".repeat(64), table: "b".repeat(64) };
    const of = (regions: unknown) => depthChartsRefusal({ ...index({}), regions });
    expect([of({ "7A": pack }), of(undefined), of({ "../x": pack }), of({ 3: { ...pack, sha256: "a" } }), of({ 3: { ...pack, bytes: 0 } })]).toEqual([null,
      "not a readable depth-charts/1 index (no regions)", "not a readable depth-charts/1 index (region ../x)",
      "not a readable depth-charts/1 index (region 3)", "not a readable depth-charts/1 index (region 3)"]);
    expect(parseDepthCharts(index({ "00000001": row({ unit: "fathoms" }) }))).toBeNull();
  });
});

it("(T1910) the making is another one when any region's files are, and the same in any order", () => {
  const of = (...p: [string, string][]) => depthChartsMade({ packs: new Map(p.map(([r, s]) => [r, { sha256: s.repeat(64) }])) } as never);
  expect(of(["1", "a"], ["2", "b"])).toMatch(/^[0-9a-f]{8}$/);
  expect(of(["2", "b"], ["1", "a"])).toBe(of(["1", "a"], ["2", "b"]));
  expect(new Set([of(["1", "a"], ["2", "b"]), of(["1", "a"], ["2", "c"]), of(["1", "b"], ["2", "a"]), of(["1", "a"])]).size).toBe(4);
});

describe("a chart's name", () => {
  const list = parseDepthCharts(index({ "00000001": row(), "00000002": row(), "00000003": row({ unit: "metres" }), "00000004": row({ year: null, unit: null }) }))!.lakes.get("wbk:11")!;
  it("is its year and unit, with a letter where two are of one year; an unknown year or unit is not said", () => {
    expect(list.map((c) => depthChartName(list, c).line).sort()).toEqual(["1974 (A), feet", "1974 (B), feet", "1974 (C), metres", "Chart"]);
  });
});

it("the words, whole", () => {
  const { letter, mapToo, ...words } = DEPTH_CHART_WORDS;
  expect(letter(1)).toBe("(B)");
  expect(mapToo("Map of this lake")).toBe("Map of this lake. It has depth charts.");
  expect(words).toEqual({ title: "Depth charts", none: "Map only", noneSub: "no scan", chart: "Chart", unit: { metres: "metres", feet: "feet" },
    open: "Open the chart", fileOnly: "file only", paper: "White paper", done: "Done", remove: "Remove the chart",
    map: "Map of this lake, with its depth charts", failed: "The chart did not load. Check your connection and try again.", loading: "Opening the chart", opening: "opening" });
});

it("the files, the sheet's box and the hold", () => {
  expect([depthChartFile.pdf("00000001"), depthChartFile.map("00000001"), depthChartFile.far("00000001"), depthChartFile.thumb("00000001", "wbk:11"), depthChartFile.lake("wbk:11")])
    .toEqual(["pdf/00000001.pdf", "map/00000001.webp", "far/00000001.webp", "thumb/00000001-11.webp", "lake/11.webp"]);
  expect(sheetBox(Q)).toEqual([-120, 50, -119.98, 50.01]);
  expect(CHART_MAP_LOCK.minZoom).toBe(5);
});

it("the pictures stand in one row while they fit; only a wide map makes more rows", () => {
  const at = (count: number, width: number, wide: boolean) => chartTiles({ count, width, tile: 92, gap: 8, wide });
  expect([at(5, 492, true), at(6, 492, true), at(6, 492, false)]).toEqual(["row", "grid", "row"]);
});

describe("the map's room while the menu is open", () => {
  it("its own height at rest, the page's when the menu is open; never less than its own", () => {
    expect(chartMapHeight({ rest: 240, page: 600, open: false })).toBe(240);
    expect(chartMapHeight({ rest: 240, page: 600, open: true })).toBe(600);
    expect(chartMapHeight({ rest: 320, page: 200, open: true })).toBe(320);
    expect(chartMapHeight({ rest: 240, page: null, open: true })).toBe(240);
  });
  it("a sheet is framed under the name and over the menu, in px", () => {
    const c = chartCover(600, 200);
    expect(c.top).toBe(44);
    expect(Math.round((600 - c.top) * c.sheet)).toBe(200);
    expect([chartCover(0, 200), chartCover(290, 217)]).toEqual([{ top: 0, sheet: 0 }, { top: 0, sheet: 0 }]);   // no room left clear: the whole map
  });
});
