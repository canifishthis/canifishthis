/** (T1796) The named river places: the list, its layer, its switch and its mark, on both maps. */
import { describe, expect, it, vi } from "vitest";
import { LAYER_DEFAULTS, layersVM, RIVER_PLACE_Z } from "@app/core";
import { generatedImages, isGeneratedImage } from "./images";
import { heldLayers } from "./label-hold";
import { nativeImages } from "./native/images";
import { composePhoneStyle } from "./native/style";
import { RIVER_PLACE_DATA, RIVER_PLACE_IMAGE, RIVER_PLACE_LIST, RIVER_PLACE_MARKS, RIVER_PLACES } from "./river-places";
import { runtimeStyle } from "./runtime-style";
import { STYLE_META, themeNames } from "./style";
import { PMTILES } from "./tile-access";
import PLACES from "./river-places.json" with { type: "json" };

vi.mock("react-native", () => ({ Platform: { select: (o: Record<string, unknown>) => o.android ?? o.default } }));

const AT = { atlas: "a.pmtiles", basemap: "b.pmtiles", outside: "o.geojson" };
type L = { id: string; minzoom?: number; layout: Record<string, unknown>; paint: Record<string, unknown> };

describe("the named river places (T1796)", () => {
  it("531 places from three sources, each named and in British Columbia, no place twice", () => {
    const by = (s: string) => RIVER_PLACE_LIST.filter((p) => p.source === s).length;
    expect([by("bcfj"), by("osm"), by("bcgn"), RIVER_PLACE_DATA.features.length]).toEqual([183, 16, 332, 531]);
    const bad = RIVER_PLACE_LIST.filter((p) => !p.name.trim() || p.name !== p.name.trim() || !(p.lat > 48.2 && p.lat < 60.01 && p.lon > -139.1 && p.lon < -114));
    expect(bad).toEqual([]);
    expect(new Set(RIVER_PLACE_LIST.map((p) => `${p.name}|${p.lon}|${p.lat}`)).size).toBe(531);
    // where each came from: OpenStreetMap's elements, the Gazetteer's map sheets
    expect([PLACES.osm.every((r) => /^(node|way)\/\d+$/.test(String(r[3]))), PLACES.bcgn.every((r) => /^\d+[A-P]\/\d+$/.test(String(r[3])))]).toEqual([true, true]);
  });

  it("no name says what the rules are (a name is a reference, never an answer)", () => {
    expect(RIVER_PLACE_LIST.filter((p) => /no fishing|allowed|closed|tidal begins|fishing boundary/i.test(p.name))).toEqual([]);
  });

  it("marks from z11, names from z12, in the app's ink; hidden until their group is on", () => {
    for (const theme of themeNames()) {
      const s = runtimeStyle(AT as never, theme, {}, PMTILES) as unknown as { layers: L[] };
      const [marks, names] = [RIVER_PLACE_MARKS, RIVER_PLACES].map((id) => s.layers.find((x) => x.id === id)!) as [L, L];
      expect([theme, marks.minzoom, marks.layout["text-field"], marks.layout.visibility, marks.layout["icon-image"]])
        .toEqual([theme, RIVER_PLACE_Z, undefined, "none", RIVER_PLACE_IMAGE]);
      expect([theme, names.minzoom, names.layout["text-field"], names.layout.visibility, names.layout["icon-image"]])
        .toEqual([theme, 12, ["get", "name"], "none", undefined]);
    }
    expect([RIVER_PLACE_Z, STYLE_META.layerGroup[RIVER_PLACE_MARKS], STYLE_META.layerGroup[RIVER_PLACES]]).toEqual([11, "river_places", "river_places"]);
  });

  it("a mark hides no other mark or name: it takes no room from them and is drawn under them all, on both maps", () => {
    const web = runtimeStyle({ ...AT, gauges: "{}" } as never, "light", {}, PMTILES) as unknown as { layers: (L & { type: string })[] };
    const phone = composePhoneStyle({ at: AT, theme: "light", view: "plain", basemap: "map", gauges: "{}", groups: { river_places: true } } as never);
    for (const layers of [web.layers, (phone.style as unknown as typeof web).layers]) {
      const symbols = layers.filter((l) => l.type === "symbol"), marks = symbols[0]!;
      expect([marks.id, marks.layout["icon-allow-overlap"], marks.layout["icon-ignore-placement"]]).toEqual([RIVER_PLACE_MARKS, true, true]);
      for (const id of ["stream__arrows", "obstacle", "park__label", "gauge-label"]) expect(symbols.map((l) => l.id)).toContain(id);
      expect(layers.findIndex((l) => l.id === "gauge-dot")).toBeGreaterThan(layers.indexOf(marks));
    }
  });

  it("the default Layers choice draws it on the phone, with its credit; off, neither", () => {
    const vis = (groups: Record<string, boolean>) => {
      const { style, errors } = composePhoneStyle({ at: AT, theme: "light", view: "plain", basemap: "map", gauges: "{}", groups } as never);
      const layers = (style as unknown as { layers: L[] }).layers;
      expect(errors).toEqual([]);
      return [RIVER_PLACE_MARKS, RIVER_PLACES, "credit-places"].map((id) => layers.find((l) => l.id === id)!.layout.visibility);
    };
    const { groups } = layersVM("map", LAYER_DEFAULTS, { carries: { stocked: false }, online: true }).effective;
    expect([vis({ ...groups }), vis({ ...groups, river_places: false })]).toEqual([["visible", "visible", "visible"], ["none", "none", "none"]]);
  });

  it("the diamond: one image per theme, 18 px at 3x, and handed to the phone so it is drawn at that size", () => {
    expect(isGeneratedImage(RIVER_PLACE_IMAGE)).toBe(true);
    const g = generatedImages("light").find((x) => x.id === RIVER_PLACE_IMAGE)!;
    const alpha = (x: number, y: number) => g.data[(y * g.width + x) * 4 + 3];
    expect([g.width, g.height, g.pixelRatio, alpha(27, 27), alpha(0, 0), alpha(27, 3)]).toEqual([54, 54, 3, 255, 0, 255]);
    // the binding multiplies the scale by itself (`obstacleScale`)
    expect(nativeImages("light", false)[`${RIVER_PLACE_IMAGE}.light`]!.source.scale ** 2).toBeCloseTo(3);
  });

  it("waits out a zoom on a phone, like the other marks", () => {
    const s = runtimeStyle(AT as never, "light", {}, PMTILES) as never;
    expect(heldLayers(s)["river-places"].map((l) => l.id)).toEqual([RIVER_PLACE_MARKS, RIVER_PLACES]);
  });
});
