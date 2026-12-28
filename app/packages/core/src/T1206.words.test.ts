import { describe, expect, it } from "vitest";
import { chartLabel, CONDITIONS_WORDS, noChartSentence } from "./conditions";

describe("(T1206) the gauge chart's three spans, whole strings", () => {
  it("names the week span on its chip, aloud and on the chart", () => {
    expect(CONDITIONS_WORDS.spanShort).toEqual({ "72h": "72 h", week: "1 week", year: "Year" });
    expect(CONDITIONS_WORDS.spanWeekForecast).toEqual({ spoken: "Last 7 days and the forecast" });
    expect(chartLabel("week")).toBe("the last 7 days");
    expect(noChartSentence("week")).toBe("The app has no recent readings from this gauge.");
  });
  it("says where the week's line turns to one average a day", () => {
    expect(CONDITIONS_WORDS.weekDaily("15 Dec")).toBe("Before 15 Dec the line shows one average a day.");
    expect(CONDITIONS_WORDS.weekAllDaily).toBe("The line shows one average a day.");
  });
});
