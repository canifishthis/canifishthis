/**
 * (T1400) A light / dark switch with the map open: the live map ends on the style a fresh load in the new theme has —
 * the ground, the basemap, the gauge label's ink and the sprite — through the one style (`runtimeStyle`), as the phone's
 * whole-style swap does.
 */
import { describe, expect, it } from "vitest";
import type * as maplibregl from "maplibre-gl";
import { nativeStyle } from "../native/style";
import { runtimeStyle } from "../runtime-style";
import { PMTILES } from "../tile-access";
import { EMPTY_FC } from "./ready";
import { markStyledIn, restyleForTheme, themeChanges } from "./restyle";

type L = { id: string; paint?: Record<string, unknown> };
type S = { sprite?: string; layers: L[] };
const AT = { atlas: "file:///d/atlas.pmtiles", basemap: "file:///d/basemap.pmtiles", outside: "file:///d/o.geojson",
             assets: "file:///d/map-assets-1/" };
const made = (theme: string) => runtimeStyle({ ...AT, gauges: EMPTY_FC }, theme, {}, PMTILES) as unknown as S;

/** a map that holds the layers' paint and sprite of the style it was "made" with, and records every write */
function fakeMap(style: S) {
  const paint = new Map(style.layers.map((l) => [l.id, { ...(l.paint ?? {}) }]));
  const calls: string[] = [];
  const m = {
    sprite: style.sprite,
    getLayer: (id: string) => (paint.has(id) ? { id } : undefined),
    getPaintProperty: (id: string, k: string) => (paint.get(id) as Record<string, unknown> | undefined)?.[k],
    setPaintProperty: (id: string, k: string, v: unknown) => { calls.push(`${id}.${k}`); (paint.get(id) as Record<string, unknown>)[k] = v; },
    setSprite(s: string) { this.sprite = s; },
    removeLayer: (id: string) => { paint.delete(id); },
    addLayer: (l: L) => { paint.set(l.id, { ...(l.paint ?? {}) }); },
  };
  return { m: m as unknown as maplibregl.Map, paint, calls, raw: m };
}

describe("a theme switch restyles the live map to the fresh style", () => {
  for (const [from, to] of [["light", "dark"], ["dark", "light"], ["light", "cvd"]] as const) {
    it(`${from} to ${to}: every layer's paint and the sprite are the ${to} style's`, () => {
      const { m, paint, raw } = fakeMap(made(from));
      markStyledIn(m, from);
      restyleForTheme(m, AT, to, {});
      const fresh = made(to);
      for (const l of fresh.layers) expect(paint.get(l.id), l.id).toEqual(l.paint ?? {});
      expect([...paint.keys()].sort()).toEqual(fresh.layers.map((l) => l.id).sort());   // (T1900) and no layer of the old theme's own is left
      expect(raw.sprite).toBe(fresh.sprite);
    });
  }

  it("reaches what the look pass never paints: the ground, the basemap, the gauge label's ink", () => {
    const { paint, ...fake } = fakeMap(made("dark"));
    markStyledIn(fake.m, "dark");
    restyleForTheme(fake.m, AT, "light", {});
    expect(paint.get("outside-bc")).toEqual(made("light").layers.find((l) => l.id === "outside-bc")?.paint);
    expect(paint.get("gauge-label")?.["text-color"]).toBe(made("light").layers.find((l) => l.id === "gauge-label")?.paint?.["text-color"]);
    expect(fake.calls.some((c) => c.startsWith("background."))).toBe(true);
  });

  it("is a no-op in the theme the map already wears, and for a map it never styled", () => {
    const a = fakeMap(made("light"));
    markStyledIn(a.m, "light");
    restyleForTheme(a.m, AT, "light", {});
    const b = fakeMap(made("light"));
    restyleForTheme(b.m, AT, "dark", {});
    expect(a.calls).toEqual([]);
    expect(b.calls).toEqual([]);
  });

  it("writes only what differs, and skips a layer the live map does not have", () => {
    const { paint, sprite } = themeChanges(made("light"), made("dark"), (id) => id !== "gauge-label");
    expect(paint.some(([id]) => id === "gauge-label")).toBe(false);
    expect(paint.some(([id]) => id === "outside-bc")).toBe(true);
    expect(sprite).toMatch(/dark$/);
    expect(themeChanges(made("dark"), made("dark"), () => true)).toEqual({ paint: [], sprite: undefined });
  });
});

describe("the phone gets the same style whole (its map is handed a new style when the theme changes)", () => {
  it("the dark native style carries the dark ground and label ink the web restyle writes", () => {
    const base = { at: AT, view: "plain", modes: {}, hide: [], groups: {}, basemap: "map" as const, gauges: EMPTY_FC };
    for (const theme of ["light", "dark"]) {
      const s = nativeStyle({ ...base, theme }).style as unknown as S;
      const fresh = made(theme);
      for (const id of ["outside-bc", "gauge-label"])
        expect(s.layers.find((l) => l.id === id)?.paint).toEqual(fresh.layers.find((l) => l.id === id)?.paint);
    }
  });
});
