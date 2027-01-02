/** (T2196) The words of the river and gauge pages, whole, as jasij approved them on 2027-01-02 ("Yes, use them all"; "Yes, use that line"). */
import { describe, expect, it } from "vitest";
import { OUTLOOK_WORDS as W } from "./outlookWords";

describe("the words of the river and gauge pages", () => {
  it("the approved ones", () => {
    expect([W.rising(true, "much-above", "Wed"), W.rising(false, "below", "Sun"), W.upTo("150 m³/s"), W.downTo("7 m³/s"), W.noGauge, W.estimate, W.bestGauge, W.moreFromGauge, W.basedOn, W.lastDays,
            W.belowDam, W.bigRise("Wed"), W.damControls, W.notHere("COFFEE")]).toEqual([
      "Rising fast: very high Wed", "Dropping fast: low Sun", "could reach 150 m³/s", "down to 7 m³/s", "No gauge here", "An estimate, so there are no numbers", "Best gauge to check", "More from this gauge",
      "What this is based on", "Last 3 days", "Below a dam. Flow can jump without warning.", "Big rise likely by Wed", "The dam controls the flow", "COFFEE has no forecast here."]);
  });
  // proposed for the pages built ahead: not approved yet
  it("what stays true on any day", () => {
    expect([W.gauge, W.controlled, W.byMonth]).toEqual(["River gauge", "Flow at this gauge is controlled upstream.", "Normal flow at this gauge, by month"]);
  });
  it("a day's range, a time of year, and how far a gauge is", () => {
    expect([W.span("normal", "above"), W.span("normal", "normal"), W.range("8", "8"), W.range("8", "12"), W.normalFor("2027-01-10"), W.normalFor("2027-01-11"), W.normalFor("2027-01-21"), W.couldBe(["below", "above"]),
            W.away("about 9.5 km", "up"), W.away("about 9.5 km", null)]).toEqual([
      "Normal to high", "Normal", "8", "8–12", "Normal for early January", "Normal for mid January", "Normal for late January", "could be low or high", "About 9.5 km upstream", "About 9.5 km away"]);
  });
  // MUTATION PIN: "not known" said aloud as "water null", or an empty place between two commas
  it("a day aloud: only what is known, and a rise by its word", () => {
    expect([W.dayAloud("Wed", "High", "150 m³/s", "dirty"), W.dayAloud("Wed", "High", null, null, true), W.dayAloud("Wed", "High", "could be normal", "clear", true)]).toEqual([
      "Wed: High, 150 m³/s, water dirty", "Wed: High, rising", "Wed: High, rising, could be normal, water clear"]);
  });
  // MUTATION PIN: the normal range shown beside a picked day, left out of what a screen reader hears
  it("a day of the past year aloud, with what is normal then", () => {
    expect([W.yearAloud("Jul 15", "High", "150 m³/s", "60 to 90 m³/s"), W.yearAloud("Jul 15", null, "150 m³/s", null)]).toEqual(["Jul 15: High, 150 m³/s. Normal for that week: 60 to 90 m³/s", "Jul 15: 150 m³/s"]);
  });
});
