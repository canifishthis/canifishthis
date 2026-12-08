import { describe, expect, it } from "vitest";
import { NO_VALUES } from "../style";
import { nativeStyle } from "./style";
import { valuesKeyOf } from "./usePhoneStyle";

const AT = { atlas: "file:///d/a.pmtiles", basemap: "file:///d/b.pmtiles", outside: "file:///d/o.geojson", assets: "file:///d/assets/" };
const input = { at: AT, theme: "light", view: "plain", hide: [], groups: {}, basemap: "map" as const,
                gauges: '{"type":"FeatureCollection","features":[]}' };

describe("the style's values key (T733: one compose per tab switch)", () => {
  it("does not change when only the lake channels arrive (the style reads nothing from them)", () => {
    expect(valuesKeyOf({ ...NO_VALUES, stocked: 45000, survey: 1200 })).toBe(valuesKeyOf(NO_VALUES));
  });
  it("and the style they would have composed is the same, in the lake modes too", () => {
    for (const lake of ["stocked", "surveyed", "profile"]) {
      const modes = { lake, stream: "profile" };
      const a = nativeStyle({ ...input, modes, values: NO_VALUES }).style;
      const b = nativeStyle({ ...input, modes, values: { ...NO_VALUES, stocked: 45000, survey: 1200 } }).style;
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    }
  });
  it("changes when a value the style reads does", () => {
    expect(valuesKeyOf({ ...NO_VALUES, runs: { key: "x", basins: {} } as never })).not.toBe(valuesKeyOf(NO_VALUES));
  });
});
