/** (T2125) The Depth map's marks: blue with depth lines, white without; a number for each far out; every image they name is made and valid. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { CHARTS_NEAR_Z } from "@app/core";
import { CHART_CLUSTER, CHART_LAYER_IDS, CHART_SOURCE, chartData, chartImages, chartLayers } from "../packages/map/src/chart-marks";
import { STOCKED_CLUSTER, STOCKED_GROUP_SOURCE, STOCKED_SOURCE, stockedGroupLayers, stockedImages, stockedLayers } from "../packages/map/src/stocked-marks";
import { STYLE_META } from "../packages/map/src/style";

const NAMES = /t2125-chart-[a-z-]+-(both|all-lines|all-only)/g;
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
      const named = [...marks.flatMap((f) => [f.properties.badge, f.properties.dot]), ...JSON.stringify(chartLayers(theme)).match(NAMES)!];
      expect([named.length, named.filter((n) => !ids.has(n!))]).toEqual([7, []]);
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
      light: ["0700c3bd36d925231a82207945221f4637a6c503", "708b95979bc4488a7ab9ce12a8b656b4ee2fa80e"],
      dark: ["fa6eb82ea70698378f019c829acd0d0f5f29710c", "04f286c7eb74b781ea6f2cba1bbc553c4a6709c2"],
      cvd: ["c2f690028ebcf12dee6e46bbd4c993587121603d", "5a01a53d924641c3b2e0d89a74c8765676ed6790"] });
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
