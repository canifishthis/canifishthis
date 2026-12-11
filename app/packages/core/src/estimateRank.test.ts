import { describe, expect, it } from "vitest";
import { estimateRank } from "./estimateRank";
import type { Estimate } from "./trust";

const est = (percentile: number, plusMinus: number, donors: number): Estimate => ({ percentile, plusMinus, trust: "good" as Estimate["trust"], spread: 0, donors });
const day = new Date(2026, 11, 10);

describe("(T1517 round 2) the short estimate rank wordings, whole strings", () => {
  it("d: the rank, then Sure and From rows", () => {
    const r = estimateRank("d", est(0.8, 10, 4), day, 0, null);
    expect(r.lead).toBe("Higher than 8 in 10 days");
    expect(r.rows).toEqual([{ label: "Sure", value: "Fairly" }, { label: "From", value: "4 gauges nearby" }]);
  });
  it("d: a rough, single-gauge estimate", () => {
    const r = estimateRank("d", est(0.2, 25, 1), day, 0, null);
    expect(r.lead).toBe("Lower than 8 in 10 days");
    expect(r.rows).toEqual([{ label: "Sure", value: "Not much" }, { label: "From", value: "1 gauge nearby" }]);
  });
  it("f: all three as rows, no lead line", () => {
    const r = estimateRank("f", est(0.8, 16, 3), day, 0, 468);
    expect(r.lead).toBe("");
    expect(r.rows).toEqual([{ label: "Rank", value: "Higher than 8 in 10 days" }, { label: "Sure", value: "A little" }, { label: "From", value: "3 gauges nearby" }]);
  });
  it("e: the app's own rank words, no drainage row", () => {
    const r = estimateRank("e", est(0.8, 10, 4), day, 0, 468);
    expect(r.rows.map((x) => x.label)).toEqual(["How sure", "Comes from"]);
    expect(r.lead.endsWith(".")).toBe(false);
  });
});
