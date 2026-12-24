import { describe, expect, it } from "vitest";
import { estimateRank } from "./estimateRank";
import type { Estimate } from "./trust";

const est = (percentile: number, plusMinus: number, donors: number): Estimate => ({ percentile, plusMinus, trust: "good" as Estimate["trust"], spread: 0, donors });

describe("(T1517) the estimate's three short rows, whole strings", () => {
  it("a higher-than-usual day from four gauges", () => {
    expect(estimateRank(est(0.8, 16, 4))).toEqual([
      { label: "Rank", value: "More water than on 8 of 10 days" }, { label: "Sure", value: "A little" }, { label: "From", value: "4 gauges nearby" }]);
  });
  it("a close estimate", () => {
    expect(estimateRank(est(0.8, 10, 3))[1]).toEqual({ label: "Sure", value: "Fairly" });
  });
  it("(T1841) a forecast that starts far from today's reading is never sure", () => {
    expect(estimateRank(est(0.8, 10, 3), true)[1]).toEqual({ label: "Sure", value: "Not much" });
  });
  it("a rough, single-gauge estimate", () => {
    expect(estimateRank(est(0.2, 25, 1))).toEqual([
      { label: "Rank", value: "Less water than on 8 of 10 days" }, { label: "Sure", value: "Not much" }, { label: "From", value: "1 gauge nearby" }]);
  });
});
