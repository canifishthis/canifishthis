/** (T1476) The spot day pane's whole sentences (rule 33) and the factor rows a later fish prediction feeds. */
import { describe, expect, it } from "vitest";
import { factorRow, factorTrend, SPOT_DAY_WORDS, SPOT_PANE_WORDS } from "./spotDayPane";

describe("the day pane", () => {
  it("its words", () => {
    const W = SPOT_PANE_WORDS;
    expect([W.visits(1), W.visits(3), W.visit("4★", "Sun 6 Dec"), W.similar(41), W.compared("4★", "Sun 6 Dec"), W.weak, W.basedOn, W.closest]).toEqual([
      "1 rated visit", "3 rated visits", "4★ on Sun 6 Dec", "41% similar", "Compared with your 4★ visit on Sun 6 Dec",
      "Weak guess: this day is not much like any of your visits.", "Based on", "Closest visit"]);
    expect([SPOT_DAY_WORDS.tapWhy, SPOT_DAY_WORDS.best, SPOT_DAY_WORDS.rowLabel("Fri 11 Dec", "Good", "4.2", true),
            SPOT_DAY_WORDS.rowLabel("Sat 12 Dec", null, "-", false), SPOT_DAY_WORDS.rowLabel("Sat 12 Dec", "OK", "3.2★", false, true)]).toEqual([
      "Tap a day to see why.", "Best", "Fri 11 Dec, Good, 4.2, best day", "Sat 12 Dec, no score, -", "Sat 12 Dec, OK, 3.2★, Closed to some anglers"]);
  });

  it("a factor line is a row (label, value) with an arrow; any prediction's factors go the same way", () => {
    expect(factorRow("Rain in the 3 days before: 68.3 mm wetter")).toEqual({ label: "Rain in the 3 days before", value: "68.3 mm wetter" });
    expect(factorRow("No other change")).toEqual({ label: "No other change", value: "" });
    expect(["More water for the time of year than on your visit", "41.4 mm wetter", "4 hPa lower", "1° cooler", "Less cloud than on your visit", "the same", ""].map(factorTrend))
      .toEqual(["up", "up", "down", "down", "down", "same", "same"]);
  });
});
