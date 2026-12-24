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
  it("(T1684) the 72 h chart opens on the average of the day its readings have lost, and says where they start", () => {
    const day = { at: ["2026-12-16T00:00:00-08:00", "2026-12-18T02:20:00-08:00"], discharge: [10, 12], level: [1, 1.2] };
    const s = seriesOf([], obs(day), "72h", "discharge")!.value;
    expect([s.at, s.values, s.fineFrom, s.now]).toEqual([["2026-12-15T20:00:00Z", ...day.at], [9, 10, 12], 1, { index: 2, value: 12 }]);
    // no average for that day: the readings alone, not an empty start
    const none = seriesOf([], obs({ ...day, daily: [["2026-12-15", null, null]] as never }), "72h", "discharge")!.value;
    expect([none.at, none.fineFrom]).toEqual([day.at, undefined]);
    // an outage after that day is a hole in the chart, and "Now" is a reading or nothing: never a day's average
    const later = { at: ["2026-12-18T00:00:00-08:00", "2026-12-18T02:20:00-08:00"], discharge: [null, null], level: [1, 1.2],
                    daily: [["2026-12-15", 1, null], ["2026-12-16", 1, 9], ["2026-12-17", 1, null]] as never };
    const out = seriesOf([], obs(later), "72h", "discharge")!.value;
    expect([out.at[0], out.values, out.fineFrom, out.now]).toEqual(["2026-12-16T20:00:00Z", [9, null, null, null], 2, null]);
  });
  it("is null with no observations", () => {
    expect(seriesOf([], null, "week", "discharge")).toBeNull();
  });
});
