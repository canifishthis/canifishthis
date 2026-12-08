/**
 * T1439 — THE TILE MARKERS REACH EVERY ATLAS LAYER, on both maps (the T1439 review).
 *
 * The z12 tile (T1438) holds every feature; `lt` marks what the ladder first draws at z13 (hidden below it) and `le` what
 * is drawn only up to z12 (hidden from it). The first cut put the clauses on the generated layers only, and every layer
 * `runtimeStyle` builds (selection rings, gear marks, the closed cue, no-access dots, the veil, ...) drew on hidden creeks
 * and tiny lakes. So this walks the COMPOSED styles, web (`runtimeStyle`) and phone (`nativeStyle`): every layer drawing
 * a source-layer the tile contract marks, through MapLibre's own filter evaluator. A layer's own filter may refuse a
 * feature for its own reasons; the marker must only ever take one away, at the zooms it names.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { featureFilter } from "@maplibre/maplibre-gl-style-spec";
import { STYLE_META, runtimeStyle } from "@app/map";
import { PMTILES } from "../packages/map/src/tile-access";
import { nativeStyle } from "../packages/map/src/native/style";
import { CLOSED_CUE_LAYER, GEAR_LAYERS, NOACCESS_LAYER, SELECTION_RINGS, VEIL_LAYER } from "../packages/map/src/paint";

const contract = JSON.parse(readFileSync(new URL("../../pipeline/deliver/tiles/tile-contract.json", import.meta.url), "utf8")) as
  { layers: Record<string, { attrs: string[]; geometry: string }> };
const marked = (m: string) => Object.entries(contract.layers).filter(([, l]) => l.attrs.includes(m)).map(([sl]) => sl);

const AT = { atlas: "https://example.invalid/atlas.pmtiles", basemap: "https://example.invalid/basemap.pmtiles",
             outside: "https://example.invalid/outside.geojson", gauges: '{"type":"FeatureCollection","features":[]}' };
type Layer = { id: string; type: string; source?: string; "source-layer"?: string; filter?: unknown };
const STYLES: Record<string, Layer[]> = {
  web: runtimeStyle(AT, "light", {}, PMTILES).layers as Layer[],
  phone: nativeStyle({ at: AT, theme: "light", view: "plain", modes: {}, basemap: "map", gauges: AT.gauges }).style
    .layers as unknown as Layer[],
};

/** Property sets a layer's own filter may want: a named feature of each kind and switch the atlas layers filter on. */
const VARIANTS: Record<string, unknown>[] = [
  {}, { kind: "closed" }, { kind: "permit" }, { kind: "provincial" }, { kind: "national" }, { kind: "private" },
  { water: "stream" }, { water: "lake" }, { fine: true }, { fine: false }, { index: true }, { index: false },
];
const CANDIDATES = [{}, ...VARIANTS.map((v) => ({ name: "X", ord: 3, depth_m: 5, area_m2: 1e7, ...v }))];
const GEOM: Record<string, number> = { point: 1, line: 2, polygon: 3 };
function drawn(l: Layer, geometry: number, zoom: number, props: Record<string, unknown>): boolean {
  if (l.filter === undefined) return true;
  return featureFilter(l.filter as never, `layers.${l.id}.filter`)
    .filter({ zoom } as never, { type: geometry, properties: props, geometry: [] } as never);
}

for (const [engine, layers] of Object.entries(STYLES))
  describe(`${engine}: every atlas layer takes the tile markers`, () => {
    const atlas = layers.filter((l) => l.source === "atlas" && l["source-layer"] !== undefined);
    const lt = atlas.filter((l) => marked("lt").includes(l["source-layer"]!));
    const le = atlas.filter((l) => marked("le").includes(l["source-layer"]!));

    it("the runtime-built layers are among those checked (the review's misses)", () => {
      const ids = new Set(lt.map((l) => l.id));
      expect([SELECTION_RINGS.lake, SELECTION_RINGS.wetland, NOACCESS_LAYER, CLOSED_CUE_LAYER, VEIL_LAYER,
              ...Object.values(GEAR_LAYERS).flatMap((m) => Object.values(m) as string[])].filter((id) => !ids.has(id))).toEqual([]);
      expect([lt.length > 40, le.length > 10]).toEqual([true, true]);
    });

    it("lt: hidden below z13 whatever else it carries; from z13 drawn exactly as the same feature without it", () => {
      const wrong: string[] = [];
      const neverShown: string[] = [];
      for (const l of lt) {
        const g = GEOM[contract.layers[l["source-layer"]!]!.geometry] ?? 2;
        let shown = false;
        for (const p of CANDIDATES) {
          for (const z of [4, 10, 12, 12.9]) if (drawn(l, g, z, { ...p, lt: 1 })) wrong.push(`${l.id} z${z} ${JSON.stringify(p)}`);
          for (const z of [13, 16]) if (drawn(l, g, z, { ...p, lt: 1 }) !== drawn(l, g, z, p)) wrong.push(`${l.id} z${z} ${JSON.stringify(p)}`);
          shown ||= drawn(l, g, 13, { ...p, lt: 1 });
        }
        if (!shown) neverShown.push(l.id);
      }
      expect(wrong).toEqual([]);
      // not vacuous: each layer draws some lt feature at z13
      expect(neverShown).toEqual([]);
    });

    it("le: hidden from z13; below it drawn exactly as the same feature without it", () => {
      const wrong: string[] = [];
      for (const l of le) {
        const g = GEOM[contract.layers[l["source-layer"]!]!.geometry] ?? 2;
        for (const p of CANDIDATES) {
          for (const z of [13, 16]) if (drawn(l, g, z, { ...p, le: 1 })) wrong.push(`${l.id} z${z} ${JSON.stringify(p)}`);
          for (const z of [10, 12, 12.9]) if (drawn(l, g, z, { ...p, le: 1 }) !== drawn(l, g, z, p)) wrong.push(`${l.id} z${z} ${JSON.stringify(p)}`);
        }
      }
      expect(wrong).toEqual([]);
    });

    it("every atlas layer still draws an unmarked feature (an archive without markers, z13-top, keeps drawing)", () => {
      expect(STYLE_META.markers.stream).toEqual(["lt", "le"]);
      const wrong = atlas.flatMap((l) => {
        const g = GEOM[contract.layers[l["source-layer"]!]?.geometry ?? "line"] ?? 2;
        return CANDIDATES.some((p) => [4, 12, 13, 16].some((z) => drawn(l, g, z, p))) ? [] : [l.id];
      });
      expect(wrong).toEqual([]);
    });
  });
