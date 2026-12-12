import pc, { type MultiPolygon, type Polygon } from "polygon-clipping";
import { describe, expect, it } from "vitest";
import { corridorShape } from "@app/core/corridors";
import { decodeTileProps } from "../mvt";
import { encodeTile } from "../mvt.fixture";
import { tilesCovering } from "../trace-geometry";
import { areaTiles, corridorGround, GROUND_GRID_Z, GROUND_MAX_TILES, groundReadZoom, snapBox, tileBox } from "./corridorGround";

// a short creek (as Mashiter Creek above Squamish): its outline, the band each side of it
const { shape, box } = corridorShape([[[-123.105, 49.76], [-123.095, 49.762]]])!;
const outline = shape.map((p) => p.map((r) => r.map(([x, y]) => [x, y]))) as MultiPolygon;
const E = 4096;
const SQUARE: [number, number][] = [[0, 0], [E, 0], [E, E], [0, E], [0, 0]];
/** every tile: one wood (with a name), a river across its middle, a road */
const tile = () => encodeTile({
  landuse: [{ id: 1, type: 3, parts: [SQUARE], props: { kind: "wood", name: "Some Wood" } }],
  water: [{ id: 2, type: 2, parts: [[[0, E / 2], [E, E / 2]]], props: { kind: "river" } }],
  roads: [{ id: 3, type: 2, parts: [[[0, 0], [E, E]]], props: { kind: "major_road" } }],
});
const source = () => {
  const asked: string[] = [];
  return { asked, src: { tile: async (z: number, x: number, y: number) => { asked.push(`${z}/${x}/${y}`); return tile(); } } };
};
const area = (m: MultiPolygon) => m.reduce((a, poly) => a + poly.reduce((b, ring, i) => {
  let s = 0;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) s += (ring[j]![0] - ring[k]![0]) * (ring[j]![1] + ring[k]![1]);
  return b + (i === 0 ? 1 : -1) * Math.abs(s / 2);
}, 0), 0);
const polys = (fs: readonly { geometry: { type: string; coordinates: unknown } }[]) =>
  fs.filter((f) => f.geometry.type === "MultiPolygon").flatMap((f) => f.geometry.coordinates as Polygon[]);

describe("(T1541, owner \"Needs the green woods\") the Map layer's ground round a saved corridor", () => {
  it("the decoder reads each feature's properties (strings, the fixture's section id, an sint64), names kept or not as asked", () => {
    const [land] = decodeTileProps(tile(), new Set(["landuse"]), (k) => k !== "name");
    expect([land!.name, land!.features[0]!.props, land!.features[0]!.type]).toEqual(["landuse", { section_id: -1, kind: "wood" }, 3]);
  });

  it("the area: the corridor's box snapped out to the z11 tile grid (the satellite's tiles at the first zoom it is drawn)", () => {
    const a = snapBox(box);
    const t = tilesCovering([...box] as [number, number, number, number], GROUND_GRID_Z);
    expect(a).toEqual([tileBox(11, t[0]![1], t[0]![2])[0], tileBox(11, t.at(-1)![1], t.at(-1)![2])[1],
                       tileBox(11, t.at(-1)![1], t.at(-1)![2])[2], tileBox(11, t[0]![1], t[0]![2])[3]]);
    expect(a[0] <= box[0] && a[1] <= box[1] && a[2] >= box[2] && a[3] >= box[3]).toBe(true);
    // the tiles in it at a deeper zoom: exactly the z11 tiles' children
    expect(areaTiles([a], 13).length).toBe(t.length * 16);
  });

  it("reads the area's tiles at z13, and draws the woods everywhere in it but inside the outline", async () => {
    const { asked, src } = source();
    const g = await corridorGround(src, [{ box, shape }]);
    expect([g.z, g.areas, asked.length]).toEqual([13, [snapBox(box)], areaTiles(g.areas, 13).length]);
    const woods = polys(g.features.filter((f) => f.properties.kind === "wood"));
    const a = g.areas[0]!;
    const boxArea = (a[2] - a[0]) * (a[3] - a[1]);
    // nothing of the wood inside the outline; all the rest of the area is wood (tile pieces abut, never overlap)
    expect(area(pc.intersection(woods as MultiPolygon, outline))).toBeLessThan(1e-9);
    expect(Math.abs(woods.reduce((s, p) => s + area([p]), 0) - (boxArea - area(outline))) / boxArea).toBeLessThan(1e-3);
    // the paper: the area less the outline
    expect(Math.abs(area(g.plain as unknown as MultiPolygon) - (boxArea - area(outline))) / boxArea).toBeLessThan(1e-6);
  });

  it("each feature keeps its own properties and its source layer (`_l`), never its name; the roads are not read", async () => {
    const g = await corridorGround(source().src, [{ box, shape }]);
    expect(new Set(g.features.map((f) => JSON.stringify(f.properties))))
      .toEqual(new Set([JSON.stringify({ section_id: -1, kind: "wood", _l: "landuse" }), JSON.stringify({ section_id: -1, kind: "river", _l: "water" })]));
  });

  it("a line (a river of the basemap's) is cut where it runs inside the outline", async () => {
    const g = await corridorGround(source().src, [{ box, shape }]);
    const pts = g.features.filter((f) => f.geometry.type === "MultiLineString").flatMap((f) => (f.geometry.coordinates as [number, number][][]).flat());
    expect(pts.length).toBeGreaterThan(0);
    expect(pts.filter((p) => area(pc.intersection(outline, [[[p[0] - 1e-7, p[1] - 1e-7], [p[0] + 1e-7, p[1] - 1e-7], [p[0] + 1e-7, p[1] + 1e-7], [p[0] - 1e-7, p[1] - 1e-7]]])) > 0)).toEqual([]);
  });

  it("never past the archive's own top zoom (the shipped basemap stops at z12)", async () => {
    const { asked, src } = source();
    const g = await corridorGround({ ...src, maxZoom: async () => 12 }, [{ box, shape }]);
    expect([g.z, asked.every((t) => t.startsWith("12/")), g.features.length > 0]).toEqual([12, true, true]);
  });

  it("a long river's area is read a zoom or two less, never more than the most tiles", () => {
    const wide: [number, number, number, number] = [-123.6, 49.3, -122.4, 50.2];
    const z = groundReadZoom([snapBox(wide)]);
    expect(z).toBeLessThan(13);
    expect(areaTiles([snapBox(wide)], z).length).toBeLessThanOrEqual(GROUND_MAX_TILES);
  });

  it("no tile in the archive there: that tile adds nothing (the real basemap shows under the paper nowhere: the paper is local)", async () => {
    const g = await corridorGround({ tile: async () => null }, [{ box, shape }]);
    expect([g.features.length, g.plain.length > 0]).toEqual([0, true]);
  });
});
