import pc, { type MultiPolygon } from "polygon-clipping";
import { describe, expect, it } from "vitest";
import { areaTiles, GROUND_GRID_Z, GROUND_MAX_TILES, groundCut, groundPlan, groundReadZoom, snapBox, tileBox, tilesIn, type Pair } from "./corridorGround";
import { corridorShape } from "./corridors";

// a short creek (as Mashiter Creek above Squamish): its outline, the band each side of it
const { shape, box } = corridorShape([[[-123.105, 49.76], [-123.095, 49.762]]])!;
const outline = shape.map((p) => p.map((r) => r.map(([x, y]) => [x, y]))) as MultiPolygon;
const area = (m: MultiPolygon) => m.reduce((a, poly) => a + poly.reduce((b, ring, i) => {
  let s = 0;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) s += (ring[j]![0] - ring[k]![0]) * (ring[j]![1] + ring[k]![1]);
  return b + (i === 0 ? 1 : -1) * Math.abs(s / 2);
}, 0), 0);

describe("(T1541, owner \"Needs the green woods\") the geometry of the Map layer's ground round a saved corridor", () => {
  it("the area: the corridor's box snapped out to the z11 tile grid (the first zoom satellite is drawn)", () => {
    const a = snapBox(box), t = tilesIn(box, GROUND_GRID_Z);
    const nw = tileBox(11, t[0]![1], t[0]![2]), se = tileBox(11, t.at(-1)![1], t.at(-1)![2]);
    expect(a).toEqual([nw[0], se[1], se[2], nw[3]]);
    expect(a[0] <= box[0] && a[1] <= box[1] && a[2] >= box[2] && a[3] >= box[3]).toBe(true);
    // the tiles in it at a deeper zoom: exactly the z11 tiles' children
    expect([areaTiles([a], 12).length, areaTiles([a], 13).length]).toEqual([t.length * 4, t.length * 16]);
  });

  it("the paper: the area less the outline", () => {
    const g = groundCut([{ box, shape }]);
    const a = g.areas[0]!;
    expect(Math.abs(area(g.plain as unknown as MultiPolygon) - ((a[2] - a[0]) * (a[3] - a[1]) - area(outline)))).toBeLessThan(1e-9);
  });

  it("a basemap shape across the outline: the outline cut out; one away from it: the very same shape", () => {
    const g = groundCut([{ box, shape }]);
    const a = g.areas[0]!;
    const all: Pair[][][] = [[[[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]], [a[0], a[1]]]]];
    const cut = g.polygons(all);
    expect(area(pc.intersection(cut as MultiPolygon, outline))).toBeLessThan(1e-12);
    expect(Math.abs(area(cut as MultiPolygon) - area(g.plain as unknown as MultiPolygon))).toBeLessThan(1e-9);
    const far: Pair[][][] = [[[[a[0], a[1]], [a[0] + 1e-3, a[1]], [a[0] + 1e-3, a[1] + 1e-3], [a[0], a[1]]]]];
    expect(g.polygons(far)).toBe(far);
  });

  it("a basemap line across the outline: the stretch inside it taken out", () => {
    const g = groundCut([{ box, shape }]);
    const line: Pair[] = Array.from({ length: 121 }, (_, i) => [-123.13 + i * 0.0005, 49.761] as Pair);
    const pieces = g.line(line);
    expect(pieces.length).toBe(2);
    // (review) one segment across the band, both its ends outside: cut where it crosses, not dropped or kept whole
    const across = g.line([[-123.1, 49.75], [-123.1, 49.775]]);
    expect(across.map((p) => p.length)).toEqual([2, 2]);
    expect([across[0]![0], across[1]![1]]).toEqual([[-123.1, 49.75], [-123.1, 49.775]]);
    expect(across[0]![1]![1]).toBeGreaterThan(49.75);
    expect(across[1]![0]![1]).toBeLessThan(49.775);
    for (const p of across.flat()) expect(area(pc.intersection(outline, [[[p[0] - 1e-9, p[1] - 1e-9], [p[0] + 1e-9, p[1] - 1e-9],
      [p[0] + 1e-9, p[1] + 1e-9], [p[0] - 1e-9, p[1] - 1e-9]]]))).toBeLessThan(1e-17);
    // no stretch of what is left inside the outline (each segment's middle; its ends may lie on the outline itself)
    const mids = pieces.flatMap((p) => p.slice(1).map((q, i) => [(p[i]![0] + q[0]) / 2, (p[i]![1] + q[1]) / 2] as Pair));
    expect(mids.some((p) => area(pc.intersection(outline, [[[p[0] - 1e-7, p[1] - 1e-7], [p[0] + 1e-7, p[1] - 1e-7],
      [p[0] + 1e-7, p[1] + 1e-7], [p[0] - 1e-7, p[1] - 1e-7]]])) > 0)).toBe(false);
  });

  it("per tile: the outline's part in that tile cuts as the whole outline does; a tile it does not reach cuts nothing", () => {
    const g = groundCut([{ box, shape }]);
    const [, x, y] = tilesIn([box[0], (box[1] + box[3]) / 2, box[0], (box[1] + box[3]) / 2], 13)[0]!;
    const t = tileBox(13, x, y);
    const all: Pair[][][] = [[[[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]], [t[0], t[1]]]]];
    expect(Math.abs(area(g.inTile(t).polygons(all) as MultiPolygon) - area(g.polygons(all) as MultiPolygon))).toBeLessThan(1e-12);
    const far = tileBox(13, x + 50, y);
    const farAll: Pair[][][] = [[[[far[0], far[1]], [far[2], far[1]], [far[2], far[3]], [far[0], far[1]]]]];
    expect(g.inTile(far).polygons(farAll)).toBe(farAll);
  });

  it("never past the archive's top zoom; a long river's area a zoom or two less, within the most tiles", () => {
    expect(groundReadZoom(snapBox(box), 12)).toBe(12);
    const wide = snapBox([-123.6, 49.3, -122.4, 50.2]);
    const z = groundReadZoom(wide)!;
    expect([z < 13, areaTiles([wide], z).length <= GROUND_MAX_TILES]).toEqual([true, true]);
  });

  it("(review) per corridor: one over the budget even at z11 is read not at all (the paper alone, said by index); the rest at the least zoom of theirs", () => {
    const huge = snapBox([-130, 49, -118, 56]);                  // far more than the budget of z11 tiles
    expect(groundReadZoom(huge)).toBeNull();
    const small = snapBox(box), wide = snapBox([-123.6, 49.3, -122.4, 50.2]);
    const plan = groundPlan([small, huge, wide], 12);
    expect([plan.over, plan.z]).toEqual([[1], groundReadZoom(wide, 12)]);
    expect(plan.tiles.length).toBe(areaTiles([small, wide], plan.z).length);
    expect(groundPlan([huge]).tiles).toEqual([]);
  });

  it("(review) a shape the clipping library refuses: dropped (the paper shows), told, and the rest still cut", () => {
    const told: string[] = [];
    const g = groundCut([{ box, shape }], (e) => told.push(e.message), () => { throw new Error("boom"); });
    const a = g.areas[0]!;
    const near: Pair[][][] = [[[[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]], [a[0], a[1]]]]];
    const far: Pair[][][] = [[[[a[0], a[1]], [a[0] + 1e-4, a[1]], [a[0] + 1e-4, a[1] + 1e-4], [a[0], a[1]]]]];
    expect([g.polygons(near), g.polygons(far), told]).toEqual([[], far, ["corridor ground: a basemap shape could not be cut: boom"]]);
    expect(() => groundCut([{ box, shape }])).not.toThrow();
  });
});
