/**
 * ONE NAME PER FEATURE, NOT ONE PER TILE PIECE (T1394 "Tidal water" many times; T1396 "Stave Lake" and "Say Nuth Khaw Yum
 * Park" two or three times).
 *
 * A point label on a polygon is placed once per polygon part per tile, so a water, park or sea area cut by a tile edge is
 * named once for each piece, one tile (512 px) apart, and MapLibre only stops labels that overlap. The generated style
 * spaces them (`label.padding`, `label.wide` in layers.source.json; the rule is in tools/build-style.mjs), so this holds the
 * style: every polygon name is spaced a tile apart below the zoom its tile is overzoomed, and a lake is named by exactly
 * one of the plain and the wide layer at any zoom and size.
 */
import { describe, expect, it } from "vitest";
import { featureFilter } from "@maplibre/maplibre-gl-style-spec";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type L = { id: string; type: string; "source-layer"?: string; minzoom?: number; maxzoom?: number; filter?: unknown;
           layout?: Record<string, unknown> };
const style = JSON.parse(readFileSync(fileURLToPath(new URL("../packages/map/style/style.json", import.meta.url)), "utf8")) as
  { layers: L[] };
const layer = (id: string) => style.layers.find((l) => l.id === id)!;

/** The polygon names placed last: nothing else is placed after them, so a wide space costs only each other. */
const SPREAD_ALL = ["tidal_water__label", "park__label", "park_closed__label", "eco_reserve__label",
                    "no_access__label", "no_access_permit__label", "indigenous_land__label"];
/** `text-padding` at a zoom: a step on zoom, or a plain number. */
const padAt = (l: L, zoom: number): number => {
  const p = l.layout?.["text-padding"];
  if (typeof p === "number") return p;
  const [, , first, ...rest] = p as unknown[];
  let v = first as number;
  for (let i = 0; i < rest.length; i += 2) if (zoom >= (rest[i] as number)) v = rest[i + 1] as number;
  return v;
};
/** A name's width is about 130 px; the pieces' anchors lie about one 512 px tile apart. */
const NAME = 130, TILE = 512;

describe("a polygon's name is not drawn once per tile piece", () => {
  for (const id of SPREAD_ALL)
    it(`${id} keeps its pieces a tile apart while the tile is whole, and is plain once it is overzoomed`, () => {
      for (const z of [7, 9, 11, 13]) expect(2 * padAt(layer(id), z) + NAME, `${id} at z${z}`).toBeGreaterThanOrEqual(TILE - 8);
      expect(padAt(layer(id), 14)).toBeLessThanOrEqual(6);
    });

  it("every point name on a polygon layer is spaced (the unit numbers are not: small, and each unit is its own place)", () => {
    const polygonNames = style.layers.filter((l) => l.type === "symbol" && l.id.endsWith("__label")
      && l.layout?.["symbol-placement"] === "point"
      && ["tidal_water", "park", "eco_reserve", "no_access", "indigenous_land"].includes(l["source-layer"] ?? ""));
    expect(polygonNames.length).toBe(SPREAD_ALL.length);
    for (const l of polygonNames) expect(SPREAD_ALL, l.id).toContain(l.id);
  });
});

describe("a lake is named by one layer, the wide one when it can cross a tile", () => {
  const plain = layer("lake__label"), wide = layer("lake__label_wide");
  const accepts = (l: L, zoom: number, area: number) =>
    featureFilter(l.filter as never, "layers[0].filter").filter({ zoom }, { type: 3, properties: { name: "Stave Lake", area_m2: area } } as never);
  it("never names a lake twice, and never leaves one unnamed, at any zoom and size", () => {
    for (const z of [8, 9, 10, 11, 12, 13, 14, 15, 16])
      for (const area of [1e4, 1e5, 3e5, 1e6, 5e6, 2e7, 5.6e7, 1e8, 4e8, 1e10]) {
        const named = [plain, wide].filter((l) => (l.minzoom ?? 0) <= z && z < (l.maxzoom ?? 99) && accepts(l, z, area));
        const ladder = [[8, 5e6], [9, 1e6], [10, 1e5]].find(([zz]) => zz === z)?.[1];
        const shown = z >= 11 || (ladder !== undefined && area >= ladder);
        expect(named.length, `z${z} area ${area}`).toBe(shown ? 1 : 0);
      }
  });
  it("Stave Lake (56 km2) is the wide layer from z10 to z13 and the plain one before and after", () => {
    const which = (z: number) => [plain, wide].filter((l) => (l.minzoom ?? 0) <= z && z < (l.maxzoom ?? 99) && accepts(l, z, 5.6e7)).map((l) => l.id);
    expect(which(9)).toEqual(["lake__label"]);   // under 73 km2 at z9: inside one tile
    expect([10, 11, 12, 13].map(which)).toEqual(Array(4).fill(["lake__label_wide"]));
    expect(which(14)).toEqual(["lake__label"]);
    expect(padAt(wide, 11) * 2 + NAME).toBeGreaterThanOrEqual(TILE - 8);
    expect(padAt(plain, 11)).toBe(3);
  });
});
