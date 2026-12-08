/**
 * T1439 — THE CREEK THROUGH A TINY LAKE AT z12 (owner 2026-12-07, option 2).
 *
 * A lake the ladder first draws at z13 is in the z12 tile marked `lt`; its route, drawn as the creek up to z12 (a lake
 * link), is in the `stream` layer marked `le`. Pinned through MapLibre's own evaluator on the composed style: the link is
 * drawn below z13 and hidden from z13, where the lake and its thread take over; an ordinary stream line is drawn at both.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { featureFilter } from "@maplibre/maplibre-gl-style-spec";
import { runtimeStyle } from "@app/map";
import { PMTILES } from "../packages/map/src/tile-access";

// the composed style both maps draw (the markers are applied there, `markers.ts`), not the generated style.json
const style = runtimeStyle({ atlas: "https://example.invalid/atlas.pmtiles", basemap: "https://example.invalid/basemap.pmtiles" },
                          "light", {}, PMTILES) as unknown as
  { layers: { id: string; source?: string; "source-layer"?: string; filter?: unknown }[] };
const contract = JSON.parse(readFileSync(new URL("../../pipeline/deliver/tiles/tile-contract.json", import.meta.url), "utf8")) as
  { layers: Record<string, { attrs: string[] }> };

const streamLayers = style.layers.filter((l) => l.source === "atlas" && l["source-layer"] === "stream" && l.filter !== undefined);
const drawn = (id: string, zoom: number, props: Record<string, unknown>) =>
  featureFilter(style.layers.find((l) => l.id === id)!.filter as never, `layers.${id}.filter`)
    .filter({ zoom } as never, { type: 2, properties: props, geometry: [] } as never);

describe("a lake link marked le", () => {
  it("is a stream tile property", () => expect(contract.layers.stream!.attrs).toContain("le"));
  it("the style has stream layers to check", () => expect(streamLayers.map((l) => l.id)).toContain("stream"));
  for (const { id } of streamLayers) {
    it(`${id}: below z13 drawn as the same line without le would be; from z13 hidden`, () => {
      for (const ord of [1, 3, 6]) {
        for (const z of [10, 12, 12.9]) expect(drawn(id, z, { ord, le: 1 })).toBe(drawn(id, z, { ord }));
        for (const z of [13, 15]) expect(drawn(id, z, { ord, le: 1 })).toBe(false);
      }
    });
  }
  it("stream: the link is drawn at z12 and a plain stream from z12 on", () => {
    expect(drawn("stream", 12, { ord: 2, le: 1 })).toBe(true);
    expect([12, 13].map((z) => drawn("stream", z, { ord: 2 }))).toEqual([true, true]);
  });
});
