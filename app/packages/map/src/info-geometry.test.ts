/**
 * (T1332 R3) A section's line out of its tile pieces, pointed upstream, cut at fractions of its length and a point placed
 * on it (`info-geometry.ts`). Lines on a 0.001° grid near 49° N: along a parallel a step is ~73 m, so lengths are ratios.
 */
import { describe, expect, it } from "vitest";
import { joinPieces, orientStem, pointAlong, reversed, sliceParts } from "./info-geometry";

type Pt = [number, number];
/** A west → east line at 49° N, x0 .. x1 thousandths of a degree east of -124. */
const run = (x0: number, x1: number, y = 49): Pt[] => {
  const out: Pt[] = [];
  const step = x1 >= x0 ? 1 : -1;
  for (let x = x0; step > 0 ? x <= x1 : x >= x1; x += step) out.push([-124 + x / 1000, y]);
  return out;
};
const close = (p: Pt | null, q: Pt) => {
  expect(p).not.toBeNull();
  expect(p![0]).toBeCloseTo(q[0], 7);
  expect(p![1]).toBeCloseTo(q[1], 7);
};

describe("joining a section's tile pieces", () => {
  it("one piece is the line", () => {
    expect(joinPieces([run(0, 4)])).toEqual([run(0, 4)]);
  });

  it("pieces handed in tile order, not river order, are chained end to start, the shared edge vertex kept once", () => {
    // the tiles hand the middle piece first, then the upstream one, then the mouth's (Englishman 56959 came so)
    const got = joinPieces([run(3, 6), run(6, 9), run(0, 3)]);
    expect(got).toEqual([run(0, 9)]);
  });

  it("an edge crossing computed in two tiles' grids (a hair apart) still joins", () => {
    const a = run(0, 3), b = run(3, 6);
    b[0] = [b[0]![0] + 4e-6, b[0]![1] - 3e-6];
    expect(joinPieces([b, a])).toHaveLength(1);
    expect(joinPieces([b, a])[0]).toHaveLength(7);
  });

  it("a gap (a tile that did not come) leaves the parts apart, in line from the one nothing flows into", () => {
    expect(joinPieces([run(7, 9), run(0, 3), run(3, 5)])).toEqual([run(0, 5), run(7, 9)]);
  });

  it("a degenerate piece (one vertex) is dropped", () => {
    expect(joinPieces([[[-124, 49]], run(0, 2)])).toEqual([run(0, 2)]);
  });
});

describe("pointing the stem upstream", () => {
  const A = [run(0, 3)], B = [run(3, 6)], C = [run(6, 9)];

  it("lines already mouth → source are left as they are", () => {
    expect(orientStem([A, B, C], [true, true])).toEqual([A, B, C]);
  });

  it("a section digitised the other way is reversed by its neighbours", () => {
    expect(orientStem([A, reversed(B), C], [true, true])).toEqual([A, B, C]);
  });

  it("the mouth's section, reversed, is turned by the section above it", () => {
    expect(orientStem([reversed(A), B], [true])).toEqual([A, B]);
  });

  it("a stream's only section keeps the tiles' order; a section with no line stays null", () => {
    expect(orientStem([reversed(A)], [])).toEqual([reversed(A)]);
    expect(orientStem([A, null, C], [true, true])).toEqual([A, null, C]);
  });

  it("across a lake (not adjacent) a section is held to no neighbour", () => {
    const far = [run(20, 23)];
    expect(orientStem([A, reversed(far)], [false])).toEqual([A, reversed(far)]);
  });
});

describe("cutting a line at fractions of its length", () => {
  const L = [run(0, 10)];

  it("the whole and a middle span", () => {
    expect(sliceParts(L, 0, 1)).toEqual(L);
    const mid = sliceParts(L, 0.25, 0.75);
    expect(mid).toHaveLength(1);
    close(mid[0]![0]!, [-124 + 0.0025, 49]);
    close(mid[0]![mid[0]!.length - 1]!, [-124 + 0.0075, 49]);
  });

  it("a cut inside one segment interpolates both ends", () => {
    const got = sliceParts(L, 0.12, 0.17);
    expect(got).toHaveLength(1);
    expect(got[0]).toHaveLength(2);
    close(got[0]![0]!, [-124 + 0.0012, 49]);
    close(got[0]![1]!, [-124 + 0.0017, 49]);
  });

  it("nothing between equal fractions, and a fraction past the end is the end", () => {
    expect(sliceParts(L, 0.5, 0.5)).toEqual([]);
    expect(sliceParts(L, 0.9, 3)[0]![sliceParts(L, 0.9, 3)[0]!.length - 1]).toEqual(L[0]![10]);
  });

  it("a gap is measured but never drawn: a span over it comes back in two parts", () => {
    const gapped = [run(0, 4), run(6, 10)];       // 4 + 2 (gap) + 4 steps: 10 in all
    const got = sliceParts(gapped, 0.2, 0.8);
    expect(got).toHaveLength(2);
    close(got[0]![0]!, [-124 + 0.002, 49]);
    close(got[0]![got[0]!.length - 1]!, [-124 + 0.004, 49]);
    close(got[1]![0]!, [-124 + 0.006, 49]);
    close(got[1]![got[1]!.length - 1]!, [-124 + 0.008, 49]);
  });

  it("reassembled pieces in tile order are cut exactly as the whole line (the R3 piece on Englishman's 56961)", () => {
    const pieces = joinPieces([run(4, 10), run(0, 4)]);
    expect(sliceParts(pieces, 0, 0.3)).toEqual(sliceParts(L, 0, 0.3));
    expect(sliceParts(pieces, 0.3, 0.9)).toEqual(sliceParts(L, 0.3, 0.9));
  });
});

describe("a point at a fraction", () => {
  const L = [run(0, 10)];
  it("the ends and the middle", () => {
    close(pointAlong(L, 0), [-124, 49]);
    close(pointAlong(L, 1), [-124 + 0.01, 49]);
    close(pointAlong(L, 0.5), [-124 + 0.005, 49]);
    close(pointAlong(L, 0.33), [-124 + 0.0033, 49]);
  });
  it("on a line pointed upstream by orientStem: from its downstream end", () => {
    const up = orientStem([[run(10, 20)], reversed([run(20, 30)])], [true])[1]!;
    close(pointAlong(up, 0.1), [-124 + 0.021, 49]);
  });
  it("no line: null", () => {
    expect(pointAlong([], 0.5)).toBeNull();
  });
});
