/** (T2195) The layers that stand over the rivers on the Conditions map are valid by the style's own rules, in every theme, and the layer the drops go under is there. */
import { expect, it } from "vitest";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { runtimeStyle, STYLE_META } from "@app/map";
import { DROP_BEFORE, dropLayers, signLayers, warmthLayers } from "../packages/map/src/conditions-marks";
import { PMTILES } from "../packages/map/src/tile-access";

const AT = { atlas: "https://example.invalid/atlas.pmtiles", basemap: "https://example.invalid/basemap.pmtiles", outside: "https://example.invalid/outside.geojson", gauges: '{"type":"FeatureCollection","features":[]}' };

for (const theme of Object.keys(STYLE_META.themes)) it(`the arrows, labels and drops are valid in the ${theme} theme`, () => {
  const layers = [...signLayers(theme), ...warmthLayers(theme), ...dropLayers()];
  const sources = Object.fromEntries(layers.map((l) => [l.source, { type: "geojson", data: { type: "FeatureCollection", features: [] } }]));
  expect(validateStyleMin({ version: 8, glyphs: "https://example.invalid/{fontstack}/{range}.pbf", sources, layers } as never).map((e) => e.message)).toEqual([]);
  expect((runtimeStyle(AT, theme, {}, PMTILES).layers as { id: string }[]).some((l) => l.id === DROP_BEFORE)).toBe(true);
});
