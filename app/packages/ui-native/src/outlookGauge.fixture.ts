/** (T2196) A gauge with 72 hours, a year and forecasts, for the tests of the two pages that show it. Times are counted from now, as a page reads the clock. */
import { now } from "@app/core";
import type { Forecast, Reading, Series, WaterSource } from "@app/data";

const H = 3_600_000, DAY = 24 * H;
const BAND = [10, 20, 45, 70, 100] as never;
export const DISCLAIMER = "The Centre's own words.";

export const runOf = (model: string, o: Partial<Forecast> = {}): Forecast => {
  const at = Array.from({ length: 8 }, (_, d) => new Date(now() + d * DAY + H).toISOString()), mid = at.map(() => 30);
  return { model, issuedAt: new Date(now() - 5 * H).toISOString(), horizonDays: 8, value: 30, extreme: "max", min: null, ave: null, max: 30, unit: "m3/s",
    series: { step: "1d", at, mid, lo: at.map(() => 25), hi: at.map(() => 50) } as never,
    disclaimer: model === "RIFFLE" ? null : DISCLAIMER, ...(model === "RIFFLE" ? { own: true as const } : {}), ...o };
};

const series = (span: string, runs: readonly Forecast[], model?: string): Series => {
  const year = span === "year", at = year ? Array.from({ length: 366 }, (_, k) => new Date(Date.UTC(2024, 0, 1 + k, 20)).toISOString())
    : Array.from({ length: 72 }, (_, k) => new Date(now() - (72 - k) * H).toISOString());
  return { step: year ? "1d" : "1h", from: at[0]!, parameter: "discharge", at, values: at.map(() => 30), band: at.map(() => BAND), now: { index: at.length - 1, value: 30 },
    forecast: runs.find((r) => r.model === model) ?? runs[0] ?? null, forecasts: runs, priorYears: year ? [{ year: 2025, values: at.map(() => 40) }] : [],
    ...(year ? { yearBand: at.map(() => BAND) } : {}) };
};

/** `reading` replaces parts of the live reading; `lost` is asked before each series read, and true fails it */
export const outlookGauge = (o: { runs?: readonly Forecast[]; reading?: Partial<Reading>; lost?: () => boolean; /** asked before each series read: true answers as a phone that kept only readings */ kept?: () => boolean } = {}): Pick<WaterSource, "gaugeNow" | "gaugeSeries" | "gaugeParameters"> => ({
  gaugeParameters: async () => ["discharge"],
  gaugeNow: async () => ({ fetchedAt: now(), value: { discharge: 30, level: null, percentile: 0.45, standing: "normal", at: new Date(now() - H).toISOString(), ...o.reading } as Reading }),
  gaugeSeries: async (_st, span, _q, model) => { if (o.lost?.()) throw new Error("no signal"); const only = o.kept?.() ?? false, s = series(span, only ? [] : o.runs ?? [], model);
    return { fetchedAt: now(), value: only ? { ...s, priorYears: [], readingsOnly: true as const } : s }; },
});
