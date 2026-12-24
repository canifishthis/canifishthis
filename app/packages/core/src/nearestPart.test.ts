import { describe, expect, it } from "vitest";
import { nearestPart, type PartShape } from "./searchGeometry";

const at = (lat: number, lon: number) => ({ lat, lon });
/** A straight part along one parallel, its box round it. */
const reach = (lat: number, w: number, e: number): PartShape =>
  ({ box: [w, lat - 0.001, e, lat + 0.001], line: [at(lat, w), at(lat, (w + e) / 2), at(lat, e)] });

describe("(T1810) the part of a water nearest a town", () => {
  const river = [reach(49, -124, -123.8), reach(49, -123.8, -123.6), reach(49, -123.6, -123.4)];
  it("the part whose box is within the water's own distance, whichever its place in river order", () => {
    expect(nearestPart(at(49.01, -123.5), 1.11, river)).toBe(2);
    expect(nearestPart(at(49.01, -123.7), 1.11, river)).toBe(1);
    expect(nearestPart(at(49.01, -123.9), 1.11, river)).toBe(0);
  });
  it("a part that is not within that distance is never picked, however near its straight line looks", () => {
    // the line of the second passes the town; its box says it is 4 km away
    const parts: PartShape[] = [reach(49, -124, -123.8), { box: [-123.7, 49.05, -123.6, 49.1], line: [at(49.01, -123.9)] }];
    expect(nearestPart(at(49.01, -123.9), 1.11, parts)).toBe(0);
  });
  it("two boxes that both hold the town: the one whose line passes nearer; at their shared end, the lower", () => {
    const bent: PartShape[] = [{ box: [-124, 49, -123, 50], line: [at(49, -124), at(49, -123)] },
                               { box: [-124, 49, -123, 50], line: [at(49, -123), at(50, -123)] }];
    expect(nearestPart(at(49.5, -123.1), 7.3, bent)).toBe(1);
    expect(nearestPart(at(49.1, -123.8), 11.2, bent)).toBe(0);
    expect(nearestPart(at(49, -123), 0, bent)).toBe(0);
  });
  it("the town stands by a part the book has no rules for: the nearest of the parts it has", () => {
    expect(nearestPart(at(49, -124.5), 0.1, river)).toBe(0);
    expect(nearestPart(at(49, -123), 0.1, river)).toBe(2);
  });
  it("a part with no box is still asked; no part: null", () => {
    expect(nearestPart(at(49.01, -123.5), 1.11, [river[0]!, { ...river[2]!, box: null }])).toBe(1);
    expect(nearestPart(at(49, -123), 1, [])).toBeNull();
  });
});
