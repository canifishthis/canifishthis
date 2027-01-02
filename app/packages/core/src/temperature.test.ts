import { describe, expect, it } from "vitest";
import { gaugeTempText } from "./units";
import { TEMP_BANDS } from "./gauge-policy.generated";
import { gaugeTempLine, NO_TEMPERATURE_KEY, TEMP_LEGEND, TEMP_STEPS, tempLegend, tempStepOf, tempStepToken } from "./temperature";

describe("the temperature legend (P12): the publisher's edges and three colder ones, worded once", () => {
  it("the shipped steps read as the Conditions legend reads them", () => {
    expect(TEMP_BANDS).toEqual([["cool", 18], ["warm", 20], ["critical", null]]);
    expect(TEMP_LEGEND.metric).toEqual([
      { band: "t1", label: "under 5 °C" }, { band: "t2", label: "5–10 °C" }, { band: "t3", label: "10–15 °C" },
      { band: "t4", label: "15–18 °C" }, { band: "t5", label: "18–20 °C" }, { band: "t6", label: "20 °C and over" }]);
  });

  it("(T1855) in the reader's units, to a tenth: 64.2 °F is under the 18 °C edge", () => {
    expect(TEMP_LEGEND.imperial.map((b) => b.label)).toEqual(["under 41 °F", "41–50 °F", "50–59 °F", "59–64.4 °F", "64.4–68 °F", "68 °F and over"]);
    const at = Date.parse("2026-12-24T11:00:00Z");
    expect([gaugeTempLine(4.1, at, "metric"), gaugeTempLine(4.1, at, "imperial")])
      .toEqual(["Water 4.1 °C, measured at 4:00 a.m. PT", "Water 39.4 °F, measured at 4:00 a.m. PT"]);
  });

  it("every branch: first, middle, open-ended, a fractional ceiling, a lone band", () => {
    expect(tempLegend([["cool", 12.5], ["warm", 16], ["hot", 21], ["critical", null]]).map((b) => b.label))
      .toEqual(["under 12.5 °C", "12.5–16 °C", "16–21 °C", "21 °C and over"]);
    expect(tempLegend([["cool", null]]).map((b) => b.label)).toEqual(["any temperature"]);
  });

  it("(T2151) six steps, the publisher's two edges last: an edge belongs to the step above it", () => {
    expect(TEMP_STEPS.map(([, top]) => top)).toEqual([5, 10, 15, 18, 20, null]);
    expect([-0.4, 4.9, 5, 9.9, 10, 14.9, 15, 17.9, 18, 19.9, 20, 31].map(tempStepOf))
      .toEqual(["t1", "t1", "t2", "t2", "t3", "t3", "t4", "t4", "t5", "t5", "t6", "t6"]);
    // by the tenth it is shown in: "5.0 °C" is never in the colour of "under 5"
    expect([4.94, 4.96, 19.96].map((c) => [gaugeTempText(c, "metric"), tempStepOf(c)])).toEqual([["4.9 °C", "t1"], ["5.0 °C", "t2"], ["20.0 °C", "t6"]]);
    expect(TEMP_STEPS.map(([s]) => tempStepToken(s))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `color.temp.t${n}`));
  });

  // the owner's words, with his pick of the colours (2026-12-29)
  it("(T2151) the key's grey row", () => {
    expect(NO_TEMPERATURE_KEY).toBe("No water temperature here");
  });
});
