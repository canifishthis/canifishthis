// T1862: a big rise that comes before a big fall is the change the index tells, however deep the fall is.
import { describe, expect, it } from "vitest";
import { stationChange } from "../src/gauges/change";

const NOW = Date.parse("2026-12-23T20:00:00Z");   // 12:00 on the Centre's clock
const DAYS = ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"];
/** a daily run of these flows, for a gauge that reads 10 */
const told = (...mid: number[]) => {
  const summary = stationChange({ CLEVER: { model: "CLEVER", issuedAt: "2026-12-23T08:00:00-08:00", series: { step: "1d", at: DAYS, mid } } } as any, NOW, 10, null)[2]!;
  const { ratio, day, dir, shape, thenFalls } = summary;
  return { ratio, day, dir, shape, thenFalls };
};

describe("T1862: a big rise before a big fall", () => {
  it("is told by the rise and its day, and that a fall comes after it", () => {
    expect(told(10, 40, 12, 2, 1)).toEqual({ ratio: 4, day: "2026-12-24", dir: "both", shape: "spike", thenFalls: true });
  });
  it("says so too where the rise is the larger of the two", () => {
    expect(told(10, 80, 12, 5, 4)).toEqual({ ratio: 8, day: "2026-12-24", dir: "both", shape: "spike", thenFalls: true });
  });
  it("leaves the rest as it was: the fall first, a rise under twice the flow, a fall alone, a rise alone", () => {
    expect([[10, 1, 2, 10, 25], [10, 18, 12, 2, 1], [10, 9, 5, 2, 1], [10, 20, 40, 35, 30]].map((run) => told(...run))).toEqual([
      { ratio: 0.1, day: "2026-12-24", dir: "both", shape: "spike" }, { ratio: 0.1, day: "2026-12-27", dir: "fall", shape: "open" },
      { ratio: 0.1, day: "2026-12-27", dir: "fall", shape: "open" }, { ratio: 4, day: "2026-12-25", dir: "rise", shape: "step" }]);
  });
});
