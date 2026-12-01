/** (T1296, owner 2026-11-30: "B: whole ramp") The shallow lakes' own steps in the Info map's key: the words, whole. */
import { describe, expect, it } from "vitest";
import { DEPTH_FINE_NOTE, DEPTH_FINE_STEPS_M, depthBandKey, depthBandTicks, depthFineKeyAloud } from "./mapKey";
import { DEPTH_FINE_BELOW_M } from "./depthFine.generated";

describe("(T1296) the shallow lakes' key", () => {
  it("the line over the steps, whole (plain words: on that lake a colour means another depth)", () => {
    expect(DEPTH_FINE_NOTE).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths:");
  });

  it("7 steps of 0.5 m, each with its feet, the last open", () => {
    expect([...DEPTH_FINE_STEPS_M]).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3]);
    expect(depthBandKey(DEPTH_FINE_STEPS_M).map((e) => `${e.m} | ${e.ft}`)).toEqual([
      "0–0.5 m | 0–2 ft", "0.5–1 m | 2–3 ft", "1–1.5 m | 3–5 ft", "1.5–2 m | 5–7 ft", "2–2.5 m | 7–8 ft", "2.5–3 m | 8–10 ft",
      "3+ m | 10+ ft"]);
    expect(depthBandTicks(DEPTH_FINE_STEPS_M)).toEqual({ m: ["0", "0.5", "1", "1.5", "2", "2.5", "3+"],
                                                         ft: ["0", "2", "3", "5", "7", "8", "10+"] });
    expect(depthFineKeyAloud()).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths: " +
      "0 to 0.5 m, 0 to 2 ft; 0.5 to 1 m, 2 to 3 ft; 1 to 1.5 m, 3 to 5 ft; 1.5 to 2 m, 5 to 7 ft; 2 to 2.5 m, 7 to 8 ft; " +
      "2.5 to 3 m, 8 to 10 ft; deeper than 3 m, 10 ft.");
  });

  it("the threshold the tiles mark a lake by is Python's, emitted (3.1 m: a 10 ft chart, 3.048 m, is in)", () => {
    expect(DEPTH_FINE_BELOW_M).toBe(3.1);
  });
});
