/** (T1545) An open unnamed section (no length shipped: a 25 km box) is read in a small box first, and grows only when it must. */
import { describe, expect, it } from "vitest";
import { growingRead } from "./growingRead";

const BOX = [-123.35, 49.54, -122.85, 49.98] as [number, number, number, number];
const half = (b: number[]) => (b[2]! - b[0]!) / 2;

describe("growingRead", () => {
  it("a small section found in the first (tenth-size) box is read there: the big box is never asked", async () => {
    const asked: number[] = [];
    const lines = await growingRead({} as never, [9], BOX, (async (_a: unknown, _s: unknown, b: number[]) => {
      asked.push(half(b));
      return [[[-123.1, 49.76], [-123.099, 49.761]]];
    }) as never);
    expect([asked.length, lines.length]).toEqual([1, 1]);
    expect(asked[0]).toBeCloseTo(half(BOX) * 0.1, 6);
  });
  it("not found in the small box (the zoom lacks it): the next, then the whole box", async () => {
    const asked: number[] = [];
    await growingRead({} as never, [9], BOX, (async (_a: unknown, _s: unknown, b: number[]) => {
      asked.push(half(b));
      if (asked.length < 3) throw new Error("corridor: 1 of 1 sections were not in the atlas tiles read");
      return [[[-123.1, 49.76], [-123.0, 49.8]]];
    }) as never);
    expect(asked.length).toBe(3);
  });
  it("lines that run to the box's edge grow it; the whole box's answer is final", async () => {
    const asked: number[] = [];
    await growingRead({} as never, [9], BOX, (async (_a: unknown, _s: unknown, b: number[]) => {
      asked.push(half(b));
      return [[[b[0]!, b[1]!], [b[2]!, b[3]!]]];
    }) as never);
    expect(asked.length).toBe(3);
  });
});

import { frameAbove } from "./growingRead";
describe("frameAbove", () => {
  it("grows the box downward so it sits in the map left above the panel", () => {
    const b = frameAbove([0, 0, 1, 1], 1000, 2400);   // the panel covers 1000 of 2400 px: the box takes the top 1400
    expect(b).toEqual([0, -1000 / 1400, 1, 1]);
    expect(frameAbove([0, 0, 1, 1], 0, 2400)).toEqual([0, 0, 1, 1]);
  });
});
