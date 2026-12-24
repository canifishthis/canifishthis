// T1866: two forecasts that speak against each other are marked, so the app does not say "fairly sure".
import { describe, expect, it } from "vitest";
import { daysApart, stationChange } from "../src/gauges/change";
import { forecastPercentiles } from "../src/gauges/publish";
import bands from "./fixtures/t1278-elk-08HD018.json";

const NOW = Date.parse("2026-12-23T20:00:00Z");   // 12:00 on the Centre's clock
const DAYS = ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"];
const run = (model: string, mid: number[]) => ({ model, issuedAt: "2026-12-23T08:00:00-08:00", series: { step: "1d", at: DAYS.slice(0, mid.length), mid } });
const fed = (runs: Record<string, number[]>) => Object.fromEntries(Object.entries(runs).map(([m, f]) => [m, run(m, f)])) as any;
const change = (runs: Record<string, number[]>) => stationChange(fed(runs), NOW, 10, null);

describe("T1866: forecasts that speak against each other", () => {
  it("one day's two flood forecasts are apart from four times on; one alone, or a trickle, never", () => {
    expect([{ CLEVER: 40, COFFEE: 10 }, { CLEVER: 10, COFFEE: 40 }, { CLEVER: 39, COFFEE: 10 }, { CLEVER: 40 }, { CLEVER: 40, ELF: 10 }, { CLEVER: 0.009, COFFEE: 0.001 }]
      .map(daysApart)).toEqual([true, true, false, false, false, false]);
  });
  it("Change is marked, in the station file and in the index, where one run rises a lot and the other falls a lot", () => {
    const [, station, index] = change({ CLEVER: [10, 10, 9, 4, 4], COFFEE: [10, 25, 20, 12, 10] });
    expect([station!.apart, index!.apart]).toEqual([true, true]);
  });
  it("Change is marked where one falls to almost nothing and the other hardly moves, though the change is told by a later day that one run alone reaches", () => {
    // the Koksilah, 2026-12-24
    const [, , index] = change({ CLEVER: [10, 9, 2, 0.5, 0.4], COFFEE: [10, 9.5, 9, 9] });
    expect([index!.day, index!.apart]).toEqual(["2026-12-27", true]);
  });
  it("Change is not marked where the runs agree on the way, nor where one goes further in days that the other does not reach", () => {
    expect([change({ CLEVER: [10, 25, 20, 12, 10], COFFEE: [10, 30, 30, 20, 15] }), change({ CLEVER: [10, 11, 10, 3, 3], COFFEE: [10, 25] }), change({ CLEVER: [10, 60, 10, 10, 10] })]
      .map((c) => [c[1]!.apart, c[2]!.apart])).toEqual([[undefined, undefined], [undefined, undefined], [undefined, undefined]]);
  });
  it("a day ahead is marked by its own two forecasts, in flow only", () => {
    const ahead = (envelopes: Record<string, unknown>) =>
      forecastPercentiles(fed({ CLEVER: [10, 50, 12, 10, 10], COFFEE: [10, 10, 10, 10, 10] }), envelopes, NOW, { discharge: 10, level: null });
    const both = ahead({ discharge: bands.discharge });
    expect(Object.fromEntries(Object.entries(both).map(([n, d]) => [n, d.apart ?? false]))).toEqual({ 1: true, 2: false, 3: false, 4: false });
    expect(Object.values(ahead({ level: bands.discharge })).some((d) => "apart" in d)).toBe(false);
  });
});
