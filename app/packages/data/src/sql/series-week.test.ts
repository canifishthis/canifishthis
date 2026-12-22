/**
 * (T1206) THE WEEK SPAN: the feed's daily means for the days before its 30-minute readings, then those readings — never
 * both for one day — and `fineFrom` saying where the readings start.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { seriesOf } from "./shared";
import type { Observations } from "../feed/http";

const obs = (over: Partial<Observations> = {}): Observations => ({
  fetchedAt: 1, from: "2026-12-16T00:00:00-08:00", parameter: "discharge",
  at: ["2026-12-16T00:00:00-08:00", "2026-12-16T00:30:00-08:00", "2026-12-18T09:00:00-08:00"],
  discharge: [10, 11, 12], level: [1, 1.1, 1.2],
  daily: [["2026-12-10", 0.5, 5], ["2026-12-11", 0.6, 6], ["2026-12-12", null, null], ["2026-12-15", 0.9, 9],
          ["2026-12-16", 1, 10.5], ["2026-12-18", 1.2, 12]],
  forecasts: {}, priorYears: {}, change: null, ...over } as unknown as Observations);

describe("the week series", () => {
  // with no readings the week ends at the clock's now, so the clock stands at the feed's (T1652: it failed from late December 2026)
  beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-18T12:00:00-08:00") }); });
  afterAll(() => { vi.useRealTimers(); });
  it("is the daily means of the 7 days back, before the readings, then the readings", () => {
    const s = seriesOf([], obs(), "week", "discharge")!.value;
    expect(s.at).toEqual(["2026-12-11T20:00:00Z", "2026-12-12T20:00:00Z", "2026-12-15T20:00:00Z",
                          "2026-12-16T00:00:00-08:00", "2026-12-16T00:30:00-08:00", "2026-12-18T09:00:00-08:00"]);
    expect(s.values).toEqual([6, null, 9, 10, 11, 12]);
    expect(s.fineFrom).toBe(3);
    expect(s.now).toEqual({ index: 5, value: 12 });
  });
  it("reads level out of the same days", () => {
    expect(seriesOf([], obs(), "week", "level")!.value.values).toEqual([0.6, null, 0.9, 1, 1.1, 1.2]);
  });
  it("has no fineFrom when there are no daily means to put before the readings", () => {
    expect(seriesOf([], obs({ daily: [] }), "week", "discharge")!.value.fineFrom).toBeUndefined();
  });
  it("marks every point coarse when the feed has daily means and no 30-minute readings", () => {
    const s = seriesOf([], obs({ at: [], discharge: [], level: [] }), "week", "discharge")!.value;
    expect(s.fineFrom).toBe(s.at.length);
  });
  it("leaves out a day whose midday is more than 7 days before the last reading", () => {
    const late = obs({ at: ["2026-12-16T00:00:00-08:00", "2026-12-18T15:00:00-08:00"], discharge: [10, 12], level: [1, 1.2] });
    expect(seriesOf([], late, "week", "discharge")!.value.at[0]).toBe("2026-12-12T20:00:00Z");
  });
  it("is null with no observations", () => {
    expect(seriesOf([], null, "week", "discharge")).toBeNull();
  });
});
