import { describe, expect, it } from "vitest";
import { areaTiles, groundCut, snapBox } from "@app/core/corridor-ground";
import { corridorShape } from "@app/core/corridors";
import { decodeTileProps } from "../mvt";
import { encodeTile } from "../mvt.fixture";
import { corridorGround } from "./corridorGround";
import { groundProblems } from "./useCorridorGround";

// a short creek (as Mashiter Creek above Squamish): its outline, the band each side of it
const { shape, box } = corridorShape([[[-123.105, 49.76], [-123.095, 49.762]]])!;
const E = 4096;
const SQUARE: [number, number][] = [[0, 0], [E, 0], [E, E], [0, E], [0, 0]];
/** every tile: one wood (with a name), a river across its middle, a road */
const tile = () => encodeTile({
  landuse: [{ id: 1, type: 3, parts: [SQUARE], props: { kind: "wood", name: "Some Wood" } }],
  water: [{ id: 2, type: 2, parts: [[[0, E / 2], [E, E / 2]]], props: { kind: "river" } }],
  roads: [{ id: 3, type: 2, parts: [[[0, 0], [E, E]]], props: { kind: "major_road" } }],
});
const source = (top?: number) => {
  const asked: string[] = [];
  return { asked, src: { tile: async (z: number, x: number, y: number) => { asked.push(`${z}/${x}/${y}`); return tile(); },
                         ...(top ? { maxZoom: async () => top } : {}) } };
};
/** shoelace areas, holes taken off */
const area = (m: readonly (readonly (readonly (readonly [number, number])[])[])[]) => m.reduce((a, poly) => a + poly.reduce((b, ring, i) => {
  let s = 0;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) s += (ring[j]![0] - ring[k]![0]) * (ring[j]![1] + ring[k]![1]);
  return b + (i === 0 ? 1 : -1) * Math.abs(s / 2);
}, 0), 0);

describe("(T1541, owner \"Needs the green woods\") the Map layer's ground round a saved corridor, read from the basemap", () => {
  it("the decoder reads each feature's properties (strings; the fixture's section id, an sint64), names kept or not as asked", () => {
    const [land] = decodeTileProps(tile(), new Set(["landuse"]), (k) => k !== "name");
    expect([land!.name, land!.features[0]!.props, land!.features[0]!.type]).toEqual(["landuse", { section_id: -1, kind: "wood" }, 3]);
  });

  it("reads the area's tiles at the archive's top zoom (the shipped basemap's z12), the woods everywhere but inside the outline", async () => {
    const { asked, src } = source(12);
    const g = await corridorGround(src, [{ box, shape }]);
    expect([g.z, g.areas, asked.length]).toEqual([12, [snapBox(box)], areaTiles(g.areas, 12).length]);
    const woods = g.features.filter((f) => f.properties.kind === "wood").flatMap((f) => f.geometry.coordinates as [number, number][][][]);
    // the woods fill the paper: the area less the outline (tile pieces abut, never overlap; the tile corners are rounded
    // to 1e-6 degrees, so equal to a part in 10 000)
    const paper = area(groundCut([{ box, shape }]).plain);
    expect(Math.abs(area(woods) - paper) / paper).toBeLessThan(1e-4);
  });

  it("no archive zoom given: z13", async () => {
    expect((await corridorGround(source().src, [{ box, shape }])).z).toBe(13);
  });

  it("each feature keeps its own properties and its source layer (`_l`), never its name; the roads are not read", async () => {
    const g = await corridorGround(source(12).src, [{ box, shape }]);
    expect(new Set(g.features.map((f) => JSON.stringify(f.properties))))
      .toEqual(new Set([JSON.stringify({ section_id: -1, kind: "wood", _l: "landuse" }), JSON.stringify({ section_id: -1, kind: "river", _l: "water" })]));
    expect(g.features.some((f) => f.geometry.type === "MultiLineString")).toBe(true);
  });

  it("(review) an MVT polygon with a hole (a lake in a wood): the hole kept, away from the outline", async () => {
    const hole: [number, number][] = [[1024, 1024], [1024, 3072], [3072, 3072], [3072, 1024], [1024, 1024]];   // the other way round
    const src = { tile: async () => encodeTile({ landuse: [{ id: 1, type: 3, parts: [SQUARE, hole], props: { kind: "wood" } }] }),
                  maxZoom: async () => 12 };
    const g = await corridorGround(src, [{ box, shape }]);
    const holed = g.features.map((f) => f.geometry.coordinates as [number, number][][][]).filter((c) => c.length === 1 && c[0]!.length === 2);
    expect(holed.length).toBeGreaterThan(0);
    const [outer, inner] = holed[0]![0]!;
    expect(Math.abs(area([[inner!]]) / area([[outer!]]) - 0.25)).toBeLessThan(1e-3);
  });

  it("(review) what could not be drawn is said once, in words; nothing, nothing said", () => {
    expect(groundProblems({ over: [], failed: 0, firstFailure: null })).toBeNull();
    expect(groundProblems({ over: [1], failed: 2, firstFailure: "corridor ground: a basemap shape could not be cut: boom" }))
      .toBe("corridor ground: 1 corridor(s) over the ground's tile budget, drawn with the paper alone; 2 basemap shape(s) not cut, left out (corridor ground: a basemap shape could not be cut: boom)");
  });

  it("no tile in the archive there: that tile adds nothing; the paper is still drawn", async () => {
    const g = await corridorGround({ tile: async () => null }, [{ box, shape }]);
    expect([g.features.length, g.plain.length > 0, g.over, g.failed]).toEqual([0, true, [], 0]);
  });
});
