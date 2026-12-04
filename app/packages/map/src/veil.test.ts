/**
 * (T1362) THE LAKE FACTS MAP'S VEIL, on both engines: the web map sets the look on a live map (`applyLook` over a handle that
 * records), the phone is handed a style with the same look written in (`nativeStyle`); both go through the one adapter. A
 * white sheet (`color.veil` at `opacity.veil`) over the ground, every water but the lit one at its opacity times 0.4.
 */
import { describe, expect, it } from "vitest";
import { baseAdapter, type MapHandle } from "./adapters/contract";
import { applyLook } from "./look";
import { nativeStyle } from "./native-style";
import { maplibreDialect } from "./native/maplibre/dialect";
import { resolveTheme } from "./style";

type L = { id: string; paint?: Record<string, unknown> };
const AT = { atlas: "file:///d/atlas.pmtiles", basemap: "file:///d/basemap.pmtiles", outside: "file:///d/outside.geojson", assets: "file:///d/assets/" };
const base = { at: AT, view: "plain", modes: { lake: "plain" }, hide: [], groups: {}, basemap: "map" as const,
               gauges: '{"type":"FeatureCollection","features":[]}' };
const phone = (theme: string, veil: boolean) =>
  (nativeStyle({ ...base, theme, veil }, maplibreDialect).style as unknown as { layers: L[] }).layers;
const web = (theme: string, veil: boolean) => {
  const paint: Record<string, Record<string, unknown>> = {};
  const h: MapHandle = { setVisibility() {}, setPaint: (id, p, v) => { (paint[id] ??= {})[p] = v; }, setFeatureState() {}, clearFeatureStates() {} };
  applyLook(baseAdapter("web"), h, () => true, { ...base, theme, veil }, (e) => { throw e; });
  return paint;
};
const has = (v: unknown, s: string) => JSON.stringify(v).includes(s);

describe("the veil (T1362)", () => {
  for (const theme of ["light", "dark"]) {
    it(`${theme}: the ground wash is the veil's colour at its opacity, the lake layer fades every water that is not lit (phone)`, () => {
      const t = resolveTheme(theme);
      const on = phone(theme, true), off = phone(theme, false);
      const wash = on.find((l) => l.id === "basemap-wash")!.paint!;
      expect([wash["background-color"], wash["background-opacity"]]).toEqual([t["color.veil"], 0.6]);
      expect(off.find((l) => l.id === "basemap-wash")!.paint!["background-opacity"]).toBe(0);
      const lake = on.find((l) => l.id === "lake")!.paint!["fill-opacity"];
      expect(has(lake, '"selected"') && has(lake, "0.4")).toBe(true);
      expect(has(off.find((l) => l.id === "lake")!.paint!["fill-opacity"], '"selected"')).toBe(false);
    });

    it(`${theme}: the web map is painted the same (the one adapter, the one look)`, () => {
      const t = resolveTheme(theme);
      const on = web(theme, true);
      expect([on["basemap-wash"]!["background-color"], on["basemap-wash"]!["background-opacity"]]).toEqual([t["color.veil"], 0.6]);
      expect(has(on.lake!["fill-opacity"], '"selected"') && has(on.lake!["fill-opacity"], "0.4")).toBe(true);
      expect(web(theme, false)["basemap-wash"]!["background-opacity"]).toBe(0);
    });
  }

  it("the veil is the theme's own card colour (white in light and cvd, the paper in dark), never a colour of its own", () => {
    for (const theme of ["light", "cvd", "dark"]) expect(resolveTheme(theme)["color.veil"]).toBe(resolveTheme(theme)["color.ui.card"]);
  });
});
