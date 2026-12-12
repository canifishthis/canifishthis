import { describe, expect, it } from "vitest";
import { CORRIDOR_CLUSTER_MAX_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_MIN_ZOOM, corridorDot, corridorShape, plainGround, type Corridor }
  from "@app/core/corridors";
import { runtimeStyle } from "../runtime-style";
import { resolveTheme } from "../style";
import { PMTILES } from "../tile-access";
import { CORRIDOR_DOT_SOURCE, CORRIDOR_LAYERS, KEPT_CASE_WIDTH, KEPT_WIDTH, CORRIDOR_PLAIN_SOURCE, CORRIDOR_SOURCE, withCorridors } from "./corridorStyle";
import nativeSrc from "./usePhoneStyle.ts?raw";

const style = () => runtimeStyle({ atlas: "a", basemap: "b", outside: "o" } as never, "light", {}, PMTILES) as
  unknown as { sources: Record<string, { data?: unknown }>; layers: { id: string; paint?: Record<string, unknown>; minzoom?: number }[] };
const { shape, box } = corridorShape([[[-123.0, 49.0], [-122.9, 49.0]]])!;
const kept: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", noun: "river", part: "whole", km: 8,
                         state: "kept", bytes: null, of: null, progress: null, box, shape };
const coming: Corridor = { ...kept, id: "b", state: "downloading" };

describe("(T1411, option B) the corridors in a phone's style", () => {
  it("nothing to draw: the very same style", () => {
    const s = style();
    expect(withCorridors(s, null, "light")).toBe(s);
    expect(withCorridors(s, { drawn: [], plain: null }, "light")).toBe(s);
  });

  it("(T1541, owner A) the saved satellite IN the drawn map: over its ground fills, the paper over it outside, both under its roads; the rings right under the first water", () => {
    const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept, coming]) }, "light");
    const ids = s.layers.map((l) => l.id);
    const at = (id: string) => ids.indexOf(id);
    const sat = at(CORRIDOR_LAYERS.imagery);
    expect([ids[sat + 1], ids[sat + 2]!.startsWith("roads_tunnels")]).toEqual([CORRIDOR_LAYERS.plain, true]);
    for (const ground of ["earth", "landuse_park", "water"]) expect(at(ground)).toBeLessThan(sat);
    expect(at("imagery")).toBeGreaterThan(sat);                 // the Satellite layer's own raster: untouched, after the basemap
    const l = s.layers[sat]! as { type?: string; source?: string; minzoom?: number };
    expect([l.type, l.source, l.minzoom]).toEqual(["raster", (s.layers[at("imagery")] as { source?: string }).source, 11]);
    expect(ids.slice(at(CORRIDOR_LAYERS.pending), at(CORRIDOR_LAYERS.pending) + 4))
      .toEqual([CORRIDOR_LAYERS.pending, CORRIDOR_LAYERS.outlineCase, CORRIDOR_LAYERS.outline, "wetland"]);
  });

  it("the theme's tokens, never a literal: the drawn map's paper, the accent, the faint grey; plain from the first saved zoom", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const t = resolveTheme(theme);
      const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept]) }, theme);
      const l = (id: string) => s.layers.find((x) => x.id === id)!;
      expect([l(CORRIDOR_LAYERS.plain).paint!["fill-color"], l(CORRIDOR_LAYERS.outline).paint!["line-color"],
              l(CORRIDOR_LAYERS.pending).paint!["line-color"], l(CORRIDOR_LAYERS.plain).minzoom])
        .toEqual([t["color.ui.basemap.ground"], t["color.ui.accent"], t["color.ui.faint"], 11]);
      // (owner 2026-12-06 "bolder") the kept ring thick on a wider case of the card colour, the pending one as before
      expect([l(CORRIDOR_LAYERS.outlineCase).paint!["line-color"], l(CORRIDOR_LAYERS.outlineCase).paint!["line-width"],
              l(CORRIDOR_LAYERS.outline).paint!["line-width"]]).toEqual([t["color.ui.card"], KEPT_CASE_WIDTH, KEPT_WIDTH]);
    }
  });

  it("(T1541, W46) a style with no basemap road to place the satellite by: reported, and no satellite or paper drawn", () => {
    const bare = style(); bare.layers = bare.layers.filter((l) => !l.id.startsWith("roads_tunnels"));
    const told: unknown[] = [];
    const s = withCorridors(bare, { drawn: [kept], plain: plainGround([kept]) }, "light", (e) => told.push(e));
    expect([told.length, s.layers.some((l) => l.id === CORRIDOR_LAYERS.imagery || l.id === CORRIDOR_LAYERS.plain)]).toEqual([1, false]);
  });

  it("the outlines' data, and no plain ground unless it is drawn now", () => {
    const s = withCorridors(style(), { drawn: [kept, coming], plain: null }, "light");
    expect((s.sources[CORRIDOR_SOURCE]!.data as { features: { properties: unknown }[] }).features.map((f) => f.properties))
      .toEqual([{ pending: false }, { pending: true }]);
    expect([CORRIDOR_PLAIN_SOURCE in s.sources, s.layers.some((l) => l.id === CORRIDOR_LAYERS.plain)]).toEqual([false, false]);
  });

  it("(review) a style with no satellite or water layer to place them by: reported, drawn without them (never thrown)", () => {
    const told: unknown[] = [];
    const s = style();
    const noWater = { ...s, layers: s.layers.filter((l) => !["wetland", "lake", "stream"].includes((l as { "source-layer"?: string })["source-layer"] ?? "")
                                                         && (l as { source?: string }).source !== "water-copy") };
    const noRaster = { ...s, layers: s.layers.filter((l) => (l as { type?: string }).type !== "raster") };
    const draw = { drawn: [kept], plain: plainGround([kept]) };
    expect([withCorridors(noWater, draw, "light", (e) => told.push(e)) === noWater,
            withCorridors(noRaster, draw, "light", (e) => told.push(e)) === noRaster]).toEqual([true, true]);
    expect(told.map((e) => String(e).slice(0, 52))).toEqual([
      "Error: corridors: the phone's style has no water lay", "Error: corridors: the phone's style has no satellite"]);
  });

  it("(review) the phone map hands the corridors to its style: native/usePhoneStyle.ts composes `withCorridors`", () => {
    expect(nativeSrc)
      .toMatch(/withCorridors\(labStyle\(look\.style, lab, cv\), corridors, theme\)/);
  });

  // (T1501, owner 2026-12-09: "when zoomed out show a dot (with grouping for neighbouring items if multiple near by when really
  // zoomed out) then when you zoom in you get outline if satellite isn't visible yet then when zoom in enough to see satellite")
  it("(T1501) by zoom: a dot each (grouped with a count far out), the rings from the dot zoom, the plain ground from the first saved zoom", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const t = resolveTheme(theme);
      const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept]) }, theme);
      const l = (id: string) => s.layers.find((x) => x.id === id)! as { minzoom?: number; maxzoom?: number; paint?: Record<string, unknown> };
      const src = s.sources[CORRIDOR_DOT_SOURCE] as { cluster?: boolean; clusterMaxZoom?: number; data: { features: { properties: unknown; geometry: { coordinates: unknown } }[] } };
      expect([src.cluster, src.clusterMaxZoom, src.data.features.map((f) => f.properties), src.data.features[0]!.geometry.coordinates])
        .toEqual([true, CORRIDOR_CLUSTER_MAX_ZOOM, [{ pending: false }, { pending: true }], corridorDot(kept)]);
      expect([l(CORRIDOR_LAYERS.dot).maxzoom, l(CORRIDOR_LAYERS.group).maxzoom, l(CORRIDOR_LAYERS.count).maxzoom,
              l(CORRIDOR_LAYERS.outline).minzoom, l(CORRIDOR_LAYERS.outlineCase).minzoom, l(CORRIDOR_LAYERS.pending).minzoom,
              l(CORRIDOR_LAYERS.plain).minzoom])
        .toEqual([CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_MIN_ZOOM]);
      // tokens by name: the accent (grey while downloading) on the card colour; a group's count in the card colour
      expect([l(CORRIDOR_LAYERS.dot).paint!["circle-color"], l(CORRIDOR_LAYERS.group).paint!["circle-color"],
              l(CORRIDOR_LAYERS.dot).paint!["circle-stroke-color"], l(CORRIDOR_LAYERS.count).paint!["text-color"]])
        .toEqual([["case", ["get", "pending"], t["color.ui.faint"], t["color.ui.accent"]], t["color.ui.accent"], t["color.ui.card"], t["color.ui.card"]]);
      // the dots last: over every river line
      expect(s.layers.slice(-3).map((x) => x.id)).toEqual([CORRIDOR_LAYERS.dot, CORRIDOR_LAYERS.group, CORRIDOR_LAYERS.count]);
    }
  });
});
