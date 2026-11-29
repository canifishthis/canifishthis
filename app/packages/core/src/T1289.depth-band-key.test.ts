/** (T1289) The depth colours' key words, whole: every step in metres and feet, shallow to deep. */
import { describe, expect, it } from "vitest";
import { DEPTH_BAND_STEPS_M, depthBandKey, depthBandTicks } from "./mapKey";

describe("(T1289) the depth colours' key", () => {
  it("13 fixed steps in metres, each with its feet", () => {
    expect([...DEPTH_BAND_STEPS_M]).toEqual([0, 5, 10, 20, 30, 45, 60, 75, 90, 105, 120, 135, 150]);
    expect(depthBandKey().map((e) => `${e.m} | ${e.ft}`)).toEqual([
      "0–5 m | 0–16 ft", "5–10 m | 16–33 ft", "10–20 m | 33–66 ft", "20–30 m | 66–98 ft", "30–45 m | 98–148 ft",
      "45–60 m | 148–197 ft", "60–75 m | 197–246 ft", "75–90 m | 246–295 ft", "90–105 m | 295–344 ft",
      "105–120 m | 344–394 ft", "120–135 m | 394–443 ft", "135–150 m | 443–492 ft", "150+ m | 492+ ft"]);
    expect(depthBandTicks()).toEqual({
      m: ["0", "5", "10", "20", "30", "45", "60", "75", "90", "105", "120", "135", "150+"],
      ft: ["0", "16", "33", "66", "98", "148", "197", "246", "295", "344", "394", "443", "492+"] });
  });
});
