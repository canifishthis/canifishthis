// T1866: a small creek's forecast does not stand as the forecast of the big river it flows into.
import { describe, expect, it } from "vitest";
import { forecastFits, type Contribution } from "./trust";

const gauge = (areaKm2: number, more: Partial<Contribution> = {}): Contribution =>
  ({ percentile: 0.9, role: "up", areaKm2, years: 30, sameRiver: false, ...more }) as Contribution;

describe("T1866: may these gauges' forecasts stand as this water's?", () => {
  it("from a fifth of its land, all of them counted together", () => {
    expect([[gauge(199)], [gauge(200)], [gauge(100), gauge(100)], [gauge(5000)]].map((c) => forecastFits(1000, c))).toEqual([false, true, true, true]);
  });
  it("always where one stands on the river itself, however small its land, or leads as the river's own", () => {
    expect([forecastFits(1000, [gauge(10, { sameRiver: true })]), forecastFits(1000, [gauge(10), gauge(20, { lead: 1 })])]).toEqual([true, true]);
  });
  it("has nothing to refuse without a gauge or without the water's own land", () => {
    expect([forecastFits(1000, []), forecastFits(null, [gauge(1)])]).toEqual([true, true]);
  });
});
