/**
 * (T1189) The foot pickers' words, whole, and the Info picker's rule: a segment appears from its data being present.
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_PICKER, INFO_PICKER, infoSegments } from "./footPickers";
import { SALMON_WORDS } from "./salmon";

describe("the foot pickers", () => {
  it("Conditions: Flow | Level | Temp; Info's words; the Rules picker: Trout & char | Salmon (owner 2026-11-28)", () => {
    expect(CONDITIONS_PICKER.options.map((o) => [o.key, o.chip])).toEqual([["discharge", "Flow"], ["level", "Level"], ["temperature", "Temp"]]);
    expect(Object.entries(INFO_PICKER.segments).map(([k, v]) => [k, v.chip])).toEqual([["runs", "Runs"], ["stocked", "Stocked"], ["depth", "Depth"]]);
    expect([SALMON_WORDS.toggle.rail.standard, SALMON_WORDS.toggle.rail.salmon]).toEqual(["Trout & char", "Salmon"]);
  });

  it("a segment is drawn only when its data is present: one, two or three, always in the one order", () => {
    const has = (runs: boolean, stocked: boolean, depth: boolean) => infoSegments({ runs, stocked, depth });
    expect([has(true, false, false), has(true, false, true), has(true, true, false), has(true, true, true), has(false, true, true), has(false, false, false)])
      .toEqual([["runs"], ["runs", "depth"], ["runs", "stocked"], ["runs", "stocked", "depth"], ["stocked", "depth"], []]);
  });

  it("(lane ii) Depth appears with Runs only from the release carrying depth tint data; Stocked stays absent (no stocking in any release)", () => {
    // the Info foot asks `infoSegments({ runs, stocked: false, depth: releaseHasDepthTint(..) })`
    const info = (depth: boolean) => infoSegments({ runs: true, stocked: false, depth });
    expect([info(false), info(true)]).toEqual([["runs"], ["runs", "depth"]]);
  });
});
