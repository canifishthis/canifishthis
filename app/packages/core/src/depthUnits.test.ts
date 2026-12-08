/** (T1397, owner 2026-12-04 "A: a More setting") Depth in metres or feet, never both: the words, the conversion. */
import { describe, expect, it } from "vitest";
import { DEFAULT_DEPTH_UNIT, depthText, depthUnitMark } from "./depthUnits";

describe("(T1397) the depth unit", () => {
  it("metres by default; the key's marks", () => {
    expect(DEFAULT_DEPTH_UNIT).toBe("metres");
    expect([depthUnitMark("metres"), depthUnitMark("feet")]).toEqual(["m", "ft"]);
  });
  it("a depth is written in the one unit: whole metres from 10 m, one decimal under; whole feet, grouped", () => {
    expect([4.5, 27, 91.44, 101, 0.96].map((m) => depthText(m, "metres"))).toEqual(["4.5 m", "27 m", "91 m", "101 m", "1 m"]);
    expect([4.5, 27, 91.44, 101, 400].map((m) => depthText(m, "feet"))).toEqual(["15 ft", "89 ft", "300 ft", "331 ft", "1,312 ft"]);
  });
});
