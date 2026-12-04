/** (T1296, owner 2026-11-30: "B: whole ramp"; T1397 one unit) The shallow lakes' own steps in the Info map's key: the words, whole. */
import { describe, expect, it } from "vitest";
import { DEPTH_FINE_STEPS_M, depthBandKey, depthBandTicks, depthFineKeyAloud, depthFineNote } from "./mapKey";
import { DEPTH_FINE_BELOW_M } from "./depthFine.generated";

describe("(T1296) the shallow lakes' key", () => {
  it("the line over the steps, whole (plain words: on that lake a colour means another depth), in either unit", () => {
    expect(depthFineNote("metres")).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths:");
    expect(depthFineNote("feet")).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 10 ft or less. On that lake, the colours mean these depths:");
  });

  it("7 steps of 0.5 m, the last open: in metres or in feet, never both", () => {
    expect([...DEPTH_FINE_STEPS_M]).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3]);
    expect(depthBandKey(DEPTH_FINE_STEPS_M, "metres").map((e) => e.range)).toEqual([
      "0–0.5 m", "0.5–1 m", "1–1.5 m", "1.5–2 m", "2–2.5 m", "2.5–3 m", "3+ m"]);
    expect(depthBandKey(DEPTH_FINE_STEPS_M, "feet").map((e) => e.range)).toEqual([
      "0–2 ft", "2–3 ft", "3–5 ft", "5–7 ft", "7–8 ft", "8–10 ft", "10+ ft"]);
    expect(depthBandTicks(DEPTH_FINE_STEPS_M, "metres")).toEqual({ ticks: ["0", "0.5", "1", "1.5", "2", "2.5", "3+"], mark: "m" });
    expect(depthBandTicks(DEPTH_FINE_STEPS_M, "feet")).toEqual({ ticks: ["0", "2", "3", "5", "7", "8", "10+"], mark: "ft" });
    expect(depthFineKeyAloud()).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 3 m or less. On that lake, the colours mean these depths: " +
      "0 to 0.5 metres; 0.5 to 1 metres; 1 to 1.5 metres; 1.5 to 2 metres; 2 to 2.5 metres; 2.5 to 3 metres; deeper than 3 metres.");
    expect(depthFineKeyAloud("feet")).toBe(
      "A very shallow lake is on this map. Its deepest depth line is 10 ft or less. On that lake, the colours mean these depths: " +
      "0 to 2 feet; 2 to 3 feet; 3 to 5 feet; 5 to 7 feet; 7 to 8 feet; 8 to 10 feet; deeper than 10 feet.");
  });

  it("the threshold the tiles mark a lake by is Python's, emitted (3.1 m: a 10 ft chart, 3.048 m, is in)", () => {
    expect(DEPTH_FINE_BELOW_M).toBe(3.1);
  });
});
