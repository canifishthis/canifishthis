/**
 * (T1593) Streams whose outline the clipping library refused after T1592 (46 of 12,147 BC streams, release r-cfb8e97ccdb7,
 * atlas deb54c0d7e11b146.d546f3356598): two of each failure, the lines frozen as the app reads them (W46 anchors).
 * "Unable to complete output ring" and "Unable to find segment ... in SweepLine tree" were both thrown by one union over
 * every capsule at once; two at a time joins them.
 */
import { describe, expect, it } from "vitest";
import { corridorShape, type LonLat } from "./corridors";
import fixtures from "./corridorJoin.fixtures.json";

describe("(T1593) a stream the single union could not join", () => {
  for (const [name, lines] of Object.entries(fixtures as unknown as Record<string, LonLat[][]>)) {
    it(`${name}: one outline, never an empty one`, () => {
      const got = corridorShape(lines);
      expect(got).not.toBeNull();
      expect(got!.shape.length).toBeGreaterThan(0);
      const [w, s, e, n] = got!.box;
      const xs = lines.flat().map((p) => p[0]), ys = lines.flat().map((p) => p[1]);
      // the band reaches past every line point on all four sides (400 m is over 0.003 degrees of latitude)
      expect([w < Math.min(...xs), s < Math.min(...ys), e > Math.max(...xs), n > Math.max(...ys)]).toEqual([true, true, true, true]);
    });
  }
});
