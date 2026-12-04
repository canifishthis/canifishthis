/** (T1289, T1397 one unit) The depth colours' key words, whole: every step shallow to deep, in metres or in feet, never both. */
import { describe, expect, it } from "vitest";
import { DEPTH_BAND_STEPS_M, depthBandKey, depthBandKeyAloud, depthBandTicks } from "./mapKey";

describe("(T1289) the depth colours' key", () => {
  it("13 fixed steps in metres, finer in the shallows (owner: \"finer steps in the shallow non linear scale\")", () => {
    expect([...DEPTH_BAND_STEPS_M]).toEqual([0, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200]);
    expect(depthBandKey().map((e) => e.range)).toEqual([
      "0–2 m", "2–5 m", "5–10 m", "10–15 m", "15–20 m", "20–30 m", "30–45 m", "45–60 m", "60–90 m", "90–120 m", "120–150 m",
      "150–200 m", "200+ m"]);
    expect(depthBandTicks()).toEqual({ ticks: ["0", "2", "5", "10", "15", "20", "30", "45", "60", "90", "120", "150", "200+"], mark: "m" });
  });

  it("(T1397) the same steps in feet: one unit in the ticks, the ranges and the words said aloud", () => {
    expect(depthBandKey(DEPTH_BAND_STEPS_M, "feet").map((e) => e.range)).toEqual([
      "0–7 ft", "7–16 ft", "16–33 ft", "33–49 ft", "49–66 ft", "66–98 ft", "98–148 ft", "148–197 ft", "197–295 ft",
      "295–394 ft", "394–492 ft", "492–656 ft", "656+ ft"]);
    expect(depthBandTicks(DEPTH_BAND_STEPS_M, "feet")).toEqual({
      ticks: ["0", "7", "16", "33", "49", "66", "98", "148", "197", "295", "394", "492", "656+"], mark: "ft" });
    expect(depthBandKeyAloud("feet")).toBe(
      "Depth colours, pale to dark: 0 to 7 feet; 7 to 16 feet; 16 to 33 feet; 33 to 49 feet; 49 to 66 feet; 66 to 98 feet; " +
      "98 to 148 feet; 148 to 197 feet; 197 to 295 feet; 295 to 394 feet; 394 to 492 feet; 492 to 656 feet; deeper than 656 feet. Hatched: not charted");
    expect(depthBandKeyAloud()).toBe(
      "Depth colours, pale to dark: 0 to 2 metres; 2 to 5 metres; 5 to 10 metres; 10 to 15 metres; 15 to 20 metres; 20 to 30 metres; " +
      "30 to 45 metres; 45 to 60 metres; 60 to 90 metres; 90 to 120 metres; 120 to 150 metres; 150 to 200 metres; deeper than 200 metres. Hatched: not charted");
  });
});
