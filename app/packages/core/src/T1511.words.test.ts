import { describe, expect, it } from "vitest";
import { CONDITIONS_WORDS, noChartSentence } from "./conditions";

describe("(T1511) the gauge chart's plain words, whole strings", () => {
  it("the range shades say their years", () => {
    expect(CONDITIONS_WORDS.key.middleHalf).toBe("half of years");
    expect(CONDITIONS_WORDS.key.band).toBe("9 in 10 years");
  });
  it("the 72 h chip tells that the chart also draws the forecast", () => {
    expect(CONDITIONS_WORDS.span72Forecast).toEqual({ short: "72 h + forecast", spoken: "Last 72 hours and the forecast" });
    expect(CONDITIONS_WORDS.spanShort["72h"]).toBe("72 h");
  });
  it("the loading and empty sentences use the same plain name", () => {
    expect(CONDITIONS_WORDS.envelopeLoading).toBe("Loading the range of past years for this time of year");
    expect(noChartSentence("year")).toBe("The app cannot show the whole year for this gauge. This gauge has no range of past years for the Flow or Level you chose.");
  });
});
