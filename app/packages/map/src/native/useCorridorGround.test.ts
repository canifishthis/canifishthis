import { describe, expect, it } from "vitest";
import { corridorShape, type Corridor } from "@app/core/corridors";
import { groundKey } from "./useCorridorGround";

const { shape, box } = corridorShape([[[-123.0, 49.0], [-122.9, 49.0]]])!;
const c: Corridor = { id: "a", item: "i", name: "A", detail: "standard", noun: "river", part: "whole", km: 8, state: "kept",
                      bytes: null, of: null, progress: null, box, shape };

describe("(T1541) the ground is read once per set of outlines", () => {
  it("no satellite drawn or nothing drawn: nothing to read", () => {
    expect([groundKey("b", null), groundKey("b", { drawn: [c], plain: null }), groundKey("b", { drawn: [], plain: [] })])
      .toEqual([null, null, null]);
  });
  it("the same corridors (a download's progress moved): the same key; another corridor or basemap: another", () => {
    const k = groundKey("b", { drawn: [c], plain: [] });
    expect(groundKey("b", { drawn: [{ ...c, progress: 0.5, bytes: 9 }], plain: [] })).toBe(k);
    expect(groundKey("b", { drawn: [c, { ...c, id: "z" }], plain: [] })).not.toBe(k);
    expect(groundKey("b2", { drawn: [c], plain: [] })).not.toBe(k);
  });
});
