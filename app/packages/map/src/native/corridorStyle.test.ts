import { describe, expect, it } from "vitest";
import { CORRIDOR_CLUSTER_MAX_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_MIN_ZOOM, corridorDot, corridorShape, plainGround, type Corridor }
  from "@app/core/corridors";
import { runtimeStyle } from "../runtime-style";
import { resolveTheme } from "../style";
import { PMTILES } from "../tile-access";
import { snapBox } from "@app/core/corridor-ground";
import type { CorridorGround } from "./corridorGround";
import { CORRIDOR_DOT_SOURCE, CORRIDOR_GROUND_PREFIX, CORRIDOR_GROUND_SOURCE, CORRIDOR_LAYERS, KEPT_CASE_WIDTH, KEPT_WIDTH,
         CORRIDOR_PLAIN_SOURCE, CORRIDOR_SOURCE, copyFilter, withCorridors } from "./corridorStyle";
import nativeSrc from "./usePhoneStyle.ts?raw";

const style = () => runtimeStyle({ atlas: "a", basemap: "b", outside: "o" } as never, "light", {}, PMTILES) as
  unknown as { sources: Record<string, { data?: unknown }>; layers: { id: string; paint?: Record<string, unknown>; minzoom?: number }[] };
const { shape, box } = corridorShape([[[-123.0, 49.0], [-122.9, 49.0]]])!;
const kept: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", noun: "river", part: "whole", km: 8,
                         state: "kept", bytes: null, of: null, progress: null, box, shape };
const coming: Corridor = { ...kept, id: "b", state: "downloading" };
/** (T1541) the Map layer's ground round them, as `corridorGround` reads it (one area; no features needed here) */
const area = snapBox(box);
const ground: CorridorGround = { areas: [area], plain: [[[[area[0], area[1]], [area[2], area[1]], [area[2], area[3]], [area[0], area[1]]]]],
                                 features: [], z: 13, over: [], failed: 0, firstFailure: null };
const SAT = `${CORRIDOR_LAYERS.imagery}-0`;
const noReport = () => { throw new Error("reported"); };

describe("(T1411, option B) the corridors in a phone's style", () => {
  it("nothing to draw: the very same style", () => {
    const s = style();
    expect(withCorridors(s, null, "light")).toBe(s);
    expect(withCorridors(s, { drawn: [], plain: null }, "light")).toBe(s);
  });

  it("(T1541, owner \"Needs the green woods\") the saved satellite bounded to its area, the paper over it, then the Map layer's ground copied over that, all under the basemap's roads", () => {
    const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept, coming]) }, "light", noReport, ground) as
      ReturnType<typeof style> & { sources: Record<string, Record<string, unknown>> };
    const ids = s.layers.map((l) => l.id);
    const at = (id: string) => ids.indexOf(id);
    const sat = at(SAT), road = ids.findIndex((i) => i.startsWith("roads_tunnels"));
    expect(ids[sat + 1]).toBe(CORRIDOR_LAYERS.plain);
    // every basemap ground layer from `earth` to the first road again, in its order, on the ground's features
    const base = ids.slice(at("earth") + 1, ids.indexOf(SAT)).filter((i) => !i.startsWith("roads_"));
    expect(ids.slice(sat + 2, road)).toEqual(base.map((i) => `${CORRIDOR_GROUND_PREFIX}${i}`));
    expect(base).toEqual(expect.arrayContaining(["landcover", "landuse_park", "water", "water_river"]));
    expect(at("imagery")).toBeGreaterThan(sat);                 // the Satellite layer's own raster: untouched, after the basemap
    const l = s.layers[sat]! as { type?: string; source?: string; minzoom?: number };
    const own = s.sources[(s.layers[at("imagery")] as { source?: string }).source!]!;
    expect([l.type, l.minzoom, s.sources[l.source!]]).toEqual(["raster", 11, { ...own, bounds: [area[0] + 1e-6, area[1] + 1e-6, area[2] - 1e-6, area[3] - 1e-6], minzoom: 11 }]);
    // a copy: the basemap layer's own paint, its filter with the source layer added, the ground's source
    const park = s.layers.find((x) => x.id === "landuse_park")! as Record<string, unknown>;
    const copy = s.layers[at(`${CORRIDOR_GROUND_PREFIX}landuse_park`)]! as Record<string, unknown>;
    expect([copy.source, copy.paint, copy.filter, "source-layer" in copy, copy.minzoom])
      .toEqual([CORRIDOR_GROUND_SOURCE, { ...(park.paint as object), "fill-antialias": false }, ["all", ["==", "_l", "landuse"], park.filter], false, 11]);
    // (review) no fill copy antialiased: no hairline where two tiles' pieces meet
    expect(s.layers.filter((x) => x.id.startsWith(CORRIDOR_GROUND_PREFIX) && (x as { type?: string }).type === "fill")
      .every((x) => x.paint!["fill-antialias"] === false)).toBe(true);
    expect([s.sources[CORRIDOR_GROUND_SOURCE]!.type, (s.sources[CORRIDOR_PLAIN_SOURCE]!.data as { geometry: unknown }).geometry])
      .toEqual(["geojson", { type: "MultiPolygon", coordinates: ground.plain }]);
    expect(ids.slice(at(CORRIDOR_LAYERS.pending), at(CORRIDOR_LAYERS.pending) + 4))
      .toEqual([CORRIDOR_LAYERS.pending, CORRIDOR_LAYERS.outlineCase, CORRIDOR_LAYERS.outline, "wetland"]);
  });

  it("(T1541) while the ground is still read: the rings, but no satellite and no paper (never the satellite over the whole map)", () => {
    const s = withCorridors(style(), { drawn: [kept], plain: plainGround([kept]) }, "light", noReport, null);
    expect([s.layers.some((l) => l.id.startsWith(CORRIDOR_LAYERS.imagery) || l.id === CORRIDOR_LAYERS.plain),
            s.layers.some((l) => l.id === CORRIDOR_LAYERS.outline)]).toEqual([false, true]);
  });

  it("(T1594) a satellite read by a TileJSON url keeps that url (the saved region's own source: a `tiles` template found no saved tile offline), bounded to its area; Esri's tiles stay", () => {
    for (const imagery of [{ type: "raster", url: "mapbox://mapbox.satellite", tileSize: 256 },
                           { type: "raster", tiles: ["https://server.arcgisonline.com/t/{z}/{y}/{x}"], tileSize: 256 }]) {
      const base = style();
      const given = { ...base, sources: { ...base.sources, imagery } };
      const s = withCorridors(given, { drawn: [kept], plain: plainGround([kept]) }, "light", noReport, ground) as typeof given;
      const src = s.sources[SAT] as unknown as Record<string, unknown>;
      expect(src).toMatchObject({ ...imagery, minzoom: 11 });
      expect(src.bounds).toEqual([area[0] + 1e-6, area[1] + 1e-6, area[2] - 1e-6, area[3] - 1e-6]);
    }
  });

  it("(T1541) a copy's filter: legacy stays legacy, an expression stays an expression, none is the source layer alone", () => {
    expect(copyFilter(["in", "kind", "wood"], "landuse")).toEqual(["all", ["==", "_l", "landuse"], ["in", "kind", "wood"]]);
    expect(copyFilter(["==", ["get", "kind"], "wood"], "landuse")).toEqual(["all", ["==", ["get", "_l"], "landuse"], ["==", ["get", "kind"], "wood"]]);
    expect(copyFilter(undefined, "landcover")).toEqual(["==", "_l", "landcover"]);
  });

  it("the theme's tokens, never a literal: the drawn map's paper, the accent, the faint grey; plain from the first saved zoom", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const t = resolveTheme(theme);
      const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept]) }, theme, noReport, ground);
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
    const s = withCorridors(bare, { drawn: [kept], plain: plainGround([kept]) }, "light", (e) => told.push(e), ground);
    expect([told.length, s.layers.some((l) => l.id.startsWith(CORRIDOR_LAYERS.imagery) || l.id === CORRIDOR_LAYERS.plain)]).toEqual([1, false]);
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
      .toMatch(/withCorridors\(labStyle\(look\.style, lab, cv\), corridors, theme, report, ground\)/);
    expect(nativeSrc).toMatch(/const ground = useCorridorGround\(at, corridors, report\)/);
  });

  // (T1501, owner 2026-12-09: "when zoomed out show a dot (with grouping for neighbouring items if multiple near by when really
  // zoomed out) then when you zoom in you get outline if satellite isn't visible yet then when zoom in enough to see satellite")
  it("(T1501) by zoom: a dot each (grouped with a count far out), the rings from the dot zoom, the plain ground from the first saved zoom", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const t = resolveTheme(theme);
      const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept]) }, theme, noReport, ground);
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
