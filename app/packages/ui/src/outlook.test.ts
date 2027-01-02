/** (T2196) The list of forecasts at one gauge says what its table says: one value, one day's limits. */
import { describe, expect, it } from "vitest";
import type { Band } from "@app/core";
import type { Forecast } from "@app/data";
import { atMidday, indexOfDay, rowDoubt, runDays } from "./outlook";
import { buildNextDays, outlookOf } from "./standingChart";

const NOW = Date.parse("2027-01-01T20:00:00Z");
// the low end of normal climbs through the first days, so a level flow that is normal today is low from the 3rd on
const year: (Band | null)[] = Array.from({ length: 365 }, (_, k) => [10, 30 + k, 45, 70, 100] as unknown as Band);
const near = { at: ["2027-01-01T19:30:00Z"], values: [31.9], band: [year[0]!] };
const run = (mid: (number | null)[]) => ({ model: "RIFFLE", series: { step: "1d", at: mid.map((_, i) => `2027-01-0${i + 2}T12:00:00-08:00`), mid, lo: [], hi: [] } }) as unknown as Forecast;

describe("a forecast's seven days at a gauge", () => {
  it("each has the table's own word, by that day's normal range", () => {
    const r = run([32, 31.9, 31.9, 72, 120, 50, 20]), days = runDays(near, r, year, NOW);
    expect(days.map((d) => d.band)).toEqual(["normal", "below", "below", "above", "much-above", "normal", "below"]);
    const table = outlookOf({ ...near, forecast: r.series, bandOn: (d) => year[indexOfDay(d)] ?? null }).rows.filter((x) => x.forecast);
    expect(table.map((x) => x.standing)).toEqual(days.slice(0, table.length).map((d) => d.band));
    expect(table.length).toBeGreaterThan(4);
  });
  it("no run or no reading: no word, never a guess", () => {
    expect(runDays(near, null, year, NOW).every((d) => d.band === null)).toBe(true);
    expect(runDays(null, run([32]), year, NOW).every((d) => d.band === null)).toBe(true);
  });
});

describe("(T2207) a forecast of whole days", () => {
  const bare = { model: "RIFFLE", series: { step: "1d", at: ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"], mid: [32, 31.9, 31.9, 72, 120, 50, 20], lo: [], hi: [] } } as unknown as Forecast;
  const bandOn = (d: string) => year[indexOfDay(d)] ?? null;
  // MUTATION PIN: the bare dates as they come, which are 4 pm of the day before in B.C.
  it("stands on its own days in the table, the list and the chart", () => {
    const r = atMidday(bare);
    expect(outlookOf({ ...near, forecast: r.series, bandOn }).rows.map((x) => [x.day, x.value])).toEqual([["2027-01-01", 31.9], ["2027-01-02", 32], ["2027-01-03", 31.9], ["2027-01-04", 31.9], ["2027-01-05", 72], ["2027-01-06", 120], ["2027-01-07", 50]]);
    expect(runDays(near, r, year, NOW).map((d) => d.band)).toEqual(["normal", "below", "below", "above", "much-above", "normal", "below"]);
    const c = buildNextDays({ ...near, forecast: r.series, bandOn, width: 390, height: 290, nowLabel: "Now" })!;
    expect(c.days.map((d) => d.day).slice(1)).toEqual(["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]);
    expect(c.peak!.x).toBeCloseTo(c.days.find((d) => d.day === "2027-01-06")!.x, 5);
  });
  it("an hourly one is left as it is", () => {
    const hourly = { model: "CLEVER", series: { step: "1h", at: ["2027-01-02T08:00:00Z"], mid: [3] } } as unknown as Forecast;
    expect(atMidday(hourly).series!.at).toEqual(["2027-01-02T08:00:00Z"]);
    expect(atMidday({ model: "CLEVER", series: null } as unknown as Forecast).series).toBeNull();
  });
});

describe("(T2207) how far a gauge's days may be trusted", () => {
  const row = (ahead: object) => ({ percentile: 0.5, ahead }) as never;
  it("by the feed's marks on the days the chart shows, and no later one", () => {
    expect(rowDoubt(row({ 1: { discharge: 0.5, far: true } }))).toBe("The app is not sure of this forecast. It starts far from today's reading.");
    expect(rowDoubt(row({ 2: { discharge: 0.5, apart: true } }))).toBe("The app is not sure of this forecast.");
    expect([rowDoubt(row({ 1: { discharge: 0.5 }, 10: { discharge: 0.5, far: true } })), rowDoubt(null)]).toEqual([null, null]);
  });
});
