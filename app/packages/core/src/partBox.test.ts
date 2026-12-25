import { describe, expect, it } from "vitest";
import { releaseBox } from "./partBox";

/** the furthest side apart, in metres */
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.max(...a.map((v, i) => Math.abs(v - b[i]!) * (i % 2 ? 110_540 : 111_320 * Math.cos((b[1]! * Math.PI) / 180))));

describe("(T2009) the box the release makes of a part's lines", () => {
  // what pyproj says of the same points: their box in EPSG:3005, `transform_bounds` back to degrees (the builder's own two calls)
  it.each([
    ["the south, slanting", [[-121.36, 49.37], [-121.2, 49.45], [-121, 49.63]], [-121.36, 49.355311, -121, 49.64477]],
    ["the coast, west of the middle line", [[-129.6, 54.2], [-128.4, 54.6]], [-129.632558, 54.2, -128.378468, 54.6]],
    ["on the middle line", [[-126, 55], [-125.9, 55.2]], [-126, 54.99996, -125.9, 55.20004]],
  ] as const)("%s: pyproj's to 20 m", (_name, line, box) => {
    expect(apart(releaseBox(line), box)).toBeLessThan(20);
  });

  it("a rim is taken off on every side of the flat box", () => {
    const [w, s, e, n] = releaseBox([[-126.1, 55], [-125.9, 55.1]], 400);
    const [w0, s0, e0, n0] = releaseBox([[-126.1, 55], [-125.9, 55.1]]);
    expect([(w - w0) * 63_850, (s - s0) * 110_540, (e0 - e) * 63_850, (n0 - n) * 110_540].map((m) => Math.round(m / 20) * 20)).toEqual([400, 400, 400, 400]);
  });
});
