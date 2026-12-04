/** (T1397, owner 2026-12-04 "A: a More setting") Depth in metres or feet, never both: the saved value, the words, the conversion. */
import { describe, expect, it } from "vitest";
import { DEFAULT_DEPTH_UNIT, DEPTH_UNIT_WORDS, depthText, depthUnitMark, parseDepthUnit } from "./depthUnits";

describe("(T1397) the depth unit choice", () => {
  it("an absent saved value reads as metres; so does anything unknown; only \"feet\" is feet", () => {
    expect(DEFAULT_DEPTH_UNIT).toBe("metres");
    expect([parseDepthUnit(null), parseDepthUnit(undefined), parseDepthUnit(""), parseDepthUnit("fathoms"), parseDepthUnit("metres")])
      .toEqual(["metres", "metres", "metres", "metres", "metres"]);
    expect([parseDepthUnit("feet"), parseDepthUnit(" feet\n")]).toEqual(["feet", "feet"]);
  });
  it("the More row's words, whole (plain words for an English-second-language reader)", () => {
    expect(DEPTH_UNIT_WORDS).toEqual({ label: "Depth units", hint: "Show every depth in metres or in feet.",
                                       choices: { metres: "Metres", feet: "Feet" } });
    expect([depthUnitMark("metres"), depthUnitMark("feet")]).toEqual(["m", "ft"]);
  });
  it("a depth is written in the one unit: whole metres from 10 m, one decimal under; whole feet, grouped", () => {
    expect([4.5, 27, 91.44, 101, 0.96].map((m) => depthText(m, "metres"))).toEqual(["4.5 m", "27 m", "91 m", "101 m", "1 m"]);
    expect([4.5, 27, 91.44, 101, 400].map((m) => depthText(m, "feet"))).toEqual(["15 ft", "89 ft", "300 ft", "331 ft", "1,312 ft"]);
  });
});
