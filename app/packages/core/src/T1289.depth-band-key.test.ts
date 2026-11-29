/** (T1289) The depth colours' key words, whole: every step in metres and feet, shallow to deep. */
import { describe, expect, it } from "vitest";
import { DEPTH_BAND_STEPS_M, depthBandKey, depthBandTicks } from "./mapKey";

describe("(T1289) the depth colours' key", () => {
  it("13 fixed steps in metres, finer in the shallows (owner: \"finer steps in the shallow non linear scale\"), each with its feet", () => {
    expect([...DEPTH_BAND_STEPS_M]).toEqual([0, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200]);
    expect(depthBandKey().map((e) => `${e.m} | ${e.ft}`)).toEqual([
      "0–2 m | 0–7 ft", "2–5 m | 7–16 ft", "5–10 m | 16–33 ft", "10–15 m | 33–49 ft", "15–20 m | 49–66 ft",
      "20–30 m | 66–98 ft", "30–45 m | 98–148 ft", "45–60 m | 148–197 ft", "60–90 m | 197–295 ft",
      "90–120 m | 295–394 ft", "120–150 m | 394–492 ft", "150–200 m | 492–656 ft", "200+ m | 656+ ft"]);
    expect(depthBandTicks()).toEqual({
      m: ["0", "2", "5", "10", "15", "20", "30", "45", "60", "90", "120", "150", "200+"],
      ft: ["0", "7", "16", "33", "49", "66", "98", "148", "197", "295", "394", "492", "656+"] });
  });
});
