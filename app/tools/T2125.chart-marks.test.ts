/** (T2125) The Depth map's marks: blue with depth lines, white without; a number for each far out; every image they name is made and valid. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createExpression, validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { CHARTS_NEAR_Z } from "@app/core";
import { CHART_CLUSTER, CHART_LAYER_IDS, CHART_SOURCE, chartData, chartImages, chartLayers } from "../packages/map/src/chart-marks";
import { GROUP_WIDTHS, STOCKED_CLUSTER, STOCKED_GROUP_SOURCE, STOCKED_SOURCE, stockedGroupLayers, stockedImages, stockedLayers } from "../packages/map/src/stocked-marks";
import { STYLE_META } from "../packages/map/src/style";

const NAMES = /t2125-chart-[a-z-]+-(both|all-lines|all-only)-/g;
describe("(T2125) the lakes with a depth chart", () => {
  it("one point a lake: its colour by its depth lines, its name when it has one", () => {
    const got = chartData([{ lon: -120, lat: 50, sid: 1, lines: true, name: "Stake Lake" }, { lon: -121, lat: 51, sid: 2, lines: false }], "light").features as { properties: Record<string, unknown> }[];
    expect(got.map((f) => [f.properties.sid, f.properties.l, f.properties.badge, f.properties.name])).toEqual([[1, 1, "t2125-chart-light-lines", "Stake Lake"], [2, 0, "t2125-chart-light-only", undefined]]);
    expect(chartData(null, "light").features).toEqual([]);
  });
  it("every image a mark or a group can name is made in every theme, and no two are the same picture", () => {
    for (const theme of Object.keys(STYLE_META.themes)) {
      const made = chartImages(theme), ids = new Set(made.map((i) => i.id));
      const marks = chartData([{ lon: 0, lat: 0, sid: 1, lines: true }, { lon: 0, lat: 0, sid: 2, lines: false }], theme).features as { properties: Record<string, string> }[];
      const named = [...marks.flatMap((f) => [f.properties.badge, f.properties.dot]), ...JSON.stringify(chartLayers(theme)).match(NAMES)!.flatMap((n) => GROUP_WIDTHS.map((_, i) => `${n}${i + 1}`))];
      expect([named.length, named.filter((n) => !ids.has(n!))]).toEqual([4 + 3 * GROUP_WIDTHS.length, []]);
      expect(new Set(made.map((i) => Array.from(i.data).join())).size).toBe(made.length);
    }
  });
  it("(T2154) every badge is, dot by dot, the picture it was before they were drawn a faster way (another colour or shape on purpose: pin it anew)", () => {
    const print = (made: typeof chartImages, theme: string) => {
      const h = createHash("sha1");
      for (const i of made(theme)) h.update(`${i.id}${i.width}x${i.height}${i.pixelRatio}`).update(i.data);
      return h.digest("hex");
    };
    expect(Object.fromEntries(Object.keys(STYLE_META.themes).map((t) => [t, [print(chartImages, t), print(stockedImages, t)]]))).toEqual({
      light: ["bd9e3fd486b456d92a690d096bfec656c7cd12ce", "36c915b2c89788cff4bbed46b1943b82267f639b"],
      dark: ["fde6585902b949127cfe90ff5080f29012c67c98", "9d021b66a235374166cff09f6abfd3450d5d715d"],
      cvd: ["534638503b0d51d148fff67930fbe127ccebe167", "cc506a7b9996a6cdf242696acbd8d157d9461552"] });
  });
  it("(T1910) a group's box is as wide as its longest number needs, and no wider: one digit to four", () => {
    const badge = createExpression((chartLayers("light").find((l) => l.id === CHART_LAYER_IDS.find((i) => i.includes("group")))!.layout as Record<string, unknown>)["icon-image"], "layers[0].layout.icon-image");
    const at = (lines: number, only: number) => badge.result === "success" && badge.value.evaluate({ zoom: 5 }, { type: "Point", properties: { point_count: lines + only, lines } } as never);
    expect([at(6, 5), at(1, 12), at(140, 3), at(0, 7), at(12, 0), at(12345, 0)].map((n) => String(n).replace("t2125-chart-light-", "")))
      .toEqual(["both-1", "both-2", "both-3", "all-only-1", "all-lines-2", "all-lines-4"]);
    const w = Object.fromEntries(chartImages("light").map((i) => [i.id.replace("t2125-chart-light-", ""), i.width / i.pixelRatio]));
    expect([1, 2, 3, 4].map((n) => w[`both-${n}`])).toEqual([...GROUP_WIDTHS]);
  });
  it("(T1910) the number stands in its row, right of the sign: one row is 18 px, its middle 6 px right of the box's, in the text's own ems", () => {
    for (const l of [...chartLayers("light"), ...stockedGroupLayers("light")].filter((x) => x.id.includes("group") && x.type === "symbol")) {
      const at = l.layout as Record<string, unknown>;
      expect([l.id, ((at["text-offset"] as number[])[0]! * 13).toFixed(2), (at["text-offset"] as number[])[1]]).toEqual([l.id, "6.00", 0]);
      if (l.id.includes("chart")) expect((at["text-line-height"] as number) * 13).toBeCloseTo(18);
    }
  });
  it("lakes part by the zoom of their own marks, and every layer is one a tap finds", () => {
    expect([CHART_CLUSTER.clusterMaxZoom, chartLayers("light").map((l) => l.id).sort()]).toEqual([CHARTS_NEAR_Z - 1, [...CHART_LAYER_IDS].sort()]);
  });
  it("the map's own checker accepts these layers and the stocked ones", () => {
    const empty = { type: "geojson", data: chartData(null, "light") };
    const layers = [...stockedLayers(), ...stockedGroupLayers("light"), ...chartLayers("light")];
    expect(validateStyleMin({ version: 8, glyphs: "https://x/{fontstack}/{range}.pbf", sources: { [STOCKED_SOURCE]: empty, [STOCKED_GROUP_SOURCE]: { ...empty, ...STOCKED_CLUSTER }, [CHART_SOURCE]: { ...empty, ...CHART_CLUSTER } },
                              layers } as never)).toEqual([]);
  });
});
