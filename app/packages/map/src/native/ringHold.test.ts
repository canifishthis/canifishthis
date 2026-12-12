import { describe, expect, it } from "vitest";
import { RING_HOLD, ringHolds } from "./ringHold";
import { RING_RADIUS } from "./corridorStretch";

describe("(T1500) a corridor ring's grab square", () => {
  it("is at least 48 dp and larger than the ring drawn", () => {
    expect(RING_HOLD).toBeGreaterThanOrEqual(48);
    expect(RING_HOLD).toBeGreaterThan(2 * RING_RADIUS + 8);
  });

  it("is centred on the ring when the rings are apart", () => {
    expect(ringHolds([[100, 100], [300, 120]])).toEqual([
      { left: 72, top: 72, width: 56, height: 56 }, { left: 272, top: 92, width: 56, height: 56 }]);
  });

  it("has none for a ring not placed", () => {
    expect(ringHolds([null, [10, 10]])).toEqual([null, { left: -18, top: -18, width: 56, height: 56 }]);
  });

  const inside = (h: { left: number; top: number; width: number; height: number }, x: number, y: number) =>
    x >= h.left && x < h.left + h.width && y >= h.top && y < h.top + h.height;

  it.each([
    ["side by side", [100, 100], [120, 104]],
    ["right to left", [120, 100], [100, 96]],
    ["stacked", [100, 100], [104, 130]],
    ["stacked upward", [100, 130], [96, 100]],
    ["on top of each other", [100, 100], [100, 100]],
  ] as const)("close together (%s): two squares that never overlap, each touch to the nearer ring", (_n, a, b) => {
    const [ha, hb] = ringHolds([a, b]) as NonNullable<ReturnType<typeof ringHolds>[number]>[];
    for (let x = 60; x < 170; x += 2) for (let y = 60; y < 170; y += 2) {
      const ia = inside(ha!, x, y), ib = inside(hb!, x, y);
      expect(ia && ib).toBe(false);
      const da = Math.hypot(x - a[0], y - a[1]), db = Math.hypot(x - b[0], y - b[1]);
      if (ia && Math.abs(da - db) > 12) expect(da).toBeLessThan(db);
      if (ib && Math.abs(da - db) > 12) expect(db).toBeLessThan(da);
    }
    expect(ha!.width * ha!.height).toBeGreaterThan(0);
    expect(hb!.width * hb!.height).toBeGreaterThan(0);
  });
});
