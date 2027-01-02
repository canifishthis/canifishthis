/**
 * (T2196) ONE GAUGE'S OUTLOOK, for the river page and the gauge page alike: its next days (chart, table, what is coming) and its past years, in
 * one quantity. Asks the source for two series it already serves, the 72 hours and the year, whose normal range by day places the forecast.
 */
import { useMemo } from "react";
import { bcClockWords, bcDayWords, bcToday, OUTLOOK_WORDS, changeAhead, FORECAST_ROW_DAYS, FORECAST_ROW_WORDS, forecastDoubt, forecastDrawn, localDate, now as clockNow, OWN_MODEL, reported, standing, type Band, type ClarityStep, type ForecastFromDay, type Horizon } from "@app/core";
import { marked, type Forecast, type Parameter, Series, StationId, WaterSource } from "@app/data";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, type Async } from "./async";
import { daysAtMidday } from "./chart";
import { rowAhead } from "./conditionsMap";
import { useFeedVersion } from "./feedVersion";
import { useSeries } from "./hooks";
import { useForecastAtGauge, useModelInUse, type ForecastFrom } from "./forecastModel";
import type { PanelFeed } from "./panel";
import { DAYS_AHEAD, outlookOf, type NextDaysInput, type Outlook, type Rise } from "./standingChart";

/** A year with fewer days than this says little yet, so the chart opens on the one before. */
const YEAR_OPENS = 60;

export interface OutlookYear { readonly year: number; readonly values: readonly (number | null)[] }
export interface GaugeOutlook {
  /** asks again after a failure */
  readonly again: () => void;
  readonly state: "loading" | "failed" | "ready";
  /** only readings kept on the phone could be had: what this gauge's forecasts and past years are is not known, so nothing is said to be absent */
  readonly partial: boolean;
  /** what the days chart is built from, less its size; null: no reading or no normal range */
  readonly days: Omit<NextDaysInput, "width" | "height" | "nowLabel"> | null;
  readonly outlook: Outlook;
  /** the run drawn; null: no forecast here */
  readonly run: Forecast | null;
  /** the control that picks the forecast; null: nothing to pick here */
  readonly from: ForecastFrom | null;
  /** the forecast picked, where this gauge has none of it and `run` stands in */
  readonly missing: string | null;
  readonly band: readonly (Band | null)[];
  /** oldest first; `opens` is the index the chart opens on */
  readonly years: readonly OutlookYear[];
  readonly opens: number;
}

/** What stands above a gauge that holds its water back, and how well a big release can be told: the feed's `dam` and `warning` (PR 1591). */
export interface DamAbove { readonly kind: "dam" | "weir"; readonly warns: "well" | "roughly" | "no"; /** a big rise is likely by this day ("YYYY-MM-DD"); null says nothing, never "no rise" */ readonly by: string | null }
export function useDam(feed: Partial<Pick<PanelFeed, "index" | "choices">> | null | undefined, station: StationId | null): DamAbove | null | undefined {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    const idx = await feed?.index?.(), here = idx?.stations[station!];
    // the dam is a fact of the gauge, whichever forecast is picked; the feed tells it with our own forecast's rows
    const row = here?.dam || !idx?.models?.includes(OWN_MODEL) ? here : (await feed?.choices?.().catch(reported(null)))?.by(OWN_MODEL)?.stations[station!];
    return row?.dam ? { ...row.dam, by: row.warning?.by ?? null } : null;
  }, `dam:${station ?? ""}#${v}`, !!feed?.index && station !== null, `dam:${station ?? ""}`);
  if (!feed?.index || station === null) return null;
  return got.state === "ready" ? got.value ?? null : got.state === "failed" ? null : undefined;
}

/** When a reading was taken, in the head of the river and the gauge page: "Measured today, 1:45 pm". Null for a copy kept on the phone, whose own line says that too. */
export function measuredLine(at: string | null | undefined, kept: boolean): string | null {
  const t = Date.parse(at ?? "");
  return kept || !Number.isFinite(t) ? null : OUTLOOK_WORDS.measuredAt(`${localDate(t) === localDate(clockNow()) ? OUTLOOK_WORDS.today : bcDayWords(t)}, ${bcClockWords(t)}`);
}

type FeedRow = NonNullable<Awaited<ReturnType<PanelFeed["index"]>>>["stations"][string];
/** The feed's row at a gauge: a gauge the picked forecast does not run for reads the blend, as its chart does. */
async function rowAt(feed: Partial<Pick<PanelFeed, "index" | "choices">> | null | undefined, station: StationId): Promise<FeedRow | null> {
  const idx = await feed?.index?.(), here = idx?.stations[station];
  return (idx?.model === undefined || here?.forecast ? here : (await feed?.choices?.().catch(reported(null)))?.by(null)?.stations[station] ?? here) ?? null;
}

/** (T2207, T1841) The one line on how far the days on the chart may be trusted, by the feed's marks on them; null: none. The feed marks flow alone. */
export function rowDoubt(row: FeedRow | null): string | null {
  const any = (mark: "far" | "apart") => Array.from({ length: DAYS_AHEAD }, (_, k) => k + 1).some((d) => marked(mark, row, "discharge", d as Horizon));
  return forecastDoubt({ far: any("far"), apart: any("apart") });
}
export function useDoubt(feed: Partial<Pick<PanelFeed, "index" | "choices">> | null | undefined, station: StationId | null, quantity: Parameter | undefined): string | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => rowDoubt(await rowAt(feed, station!)), `doubt:${station ?? ""}#${v}`, !!feed?.index && station !== null && quantity !== "level", `doubt:${station ?? ""}`);
  return got.state === "ready" && quantity !== "level" ? got.value ?? null : null;   // turned to Level, the last answer for flow is still held
}

/** A BIG CHANGE COMING at this gauge, from the feed's own row and the one shared rule (`changeAhead`), so the page says what the map's arrow says. Nothing where how high
 * it will be is not known; a warning below a dam is the dam's own line (`useDam`). */
export function useBig(feed: Partial<Pick<PanelFeed, "index" | "choices">> | null | undefined, station: StationId | null, quantity: Parameter | undefined): Rise | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    const row = await rowAt(feed, station!);
    const big = row ? changeAhead({ ...rowAhead(row, bcToday()), warnedBy: null }) : null;
    if (!big || big.percentile === null) return null;
    return { up: big.dir === "up", to: standing(big.percentile), day: new Date(Date.parse(`${localDate(clockNow())}T12:00:00Z`) + big.day * 86_400_000).toISOString().slice(0, 10) };
  }, `big:${station ?? ""}#${v}`, !!feed?.index && station !== null && quantity !== "level", `big:${station ?? ""}`);
  return got.state === "ready" ? got.value ?? null : null;
}

/** The day's place in a year's list, from January 1. */
export function indexOfDay(day: string): number {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000);
}

/** The years a chart can show: the complete ones the series brings, then the one under way. */
export function yearsOf(s: Pick<Series, "at" | "values" | "priorYears"> | null): { years: OutlookYear[]; opens: number } {
  if (!s) return { years: [], opens: 0 };
  const held = (v: readonly (number | null)[]) => v.reduce<number>((n, x) => n + (x === null ? 0 : 1), 0);
  const years = s.priorYears.map((p) => ({ year: p.year, values: p.values })).filter((p) => held(p.values) > 1);
  const first = s.at[0];
  if (first && held(s.values) > 1) years.push({ year: Number(first.slice(0, 4)), values: s.values });
  years.sort((a, b) => a.year - b.year);
  const full = years.map((y, k) => (held(y.values) >= YEAR_OPENS ? k : -1)).filter((k) => k >= 0);
  return { years, opens: full.length ? full[full.length - 1]! : Math.max(0, years.length - 1) };
}

const NO_RUNS: readonly Forecast[] = [];
/** (T2207) A run of whole days as the chart and the table read it: each at its own midday. Its bare dates are midnight in Greenwich, which is the day before in B.C. */
export const atMidday = (f: Forecast): Forecast => (f.series ? { ...f, series: daysAtMidday(f.series, "72h") } : f);
/** A run's seven days from tomorrow, each with the word the table gives it when that run is the one drawn. */
export function runDays(n: Pick<Series, "at" | "values" | "band"> | null, run: Forecast | null, band: readonly (Band | null)[], nowMs: number = clockNow()): ForecastFromDay[] {
  const rows = n && run?.series ? outlookOf({ at: n.at, values: n.values, band: n.band, forecast: run.series, bandOn: (day) => band[indexOfDay(day)] ?? null }, Infinity).rows : [];
  const noon = Date.parse(`${localDate(nowMs)}T12:00:00Z`);
  return Array.from({ length: FORECAST_ROW_DAYS }, (_, i) => {
    const day = new Date(noon + (i + 1) * 86_400_000).toISOString().slice(0, 10);
    return { percentile: null, unsure: false, band: rows.find((r) => r.forecast && r.day === day)?.standing ?? null };
  });
}
export function useGaugeOutlook(source: Pick<WaterSource, "gaugeSeries">, station: StationId | null, quantity: Parameter | undefined,
                                clarityOn?: (day: string) => ClarityStep | null, enabled = true, dam: DamAbove | null | undefined = null, feed?: Partial<PanelFeed> | null): GaugeOutlook {
  const use = useModelInUse(feed?.index) ?? undefined;
  const ask = useAskAgain();
  const near: Async<Series | null> = useSeries(source, station, "72h", quantity, use, enabled, ask.n);
  const year: Async<Series | null> = useSeries(source, station, "year", quantity, undefined, enabled, ask.n);
  // `dam` undefined: not read yet, and until it is a forecast may be one that must not be shown
  const now = near.state === "failed" || year.state === "failed" ? "failed" : near.state === "ready" && year.state === "ready" && dam !== undefined ? "ready" : "loading";
  const only = (a: Async<Series | null>) => a.state === "ready" && !!a.value?.readingsOnly;
  const partial = now === "ready" && (only(near) || only(year));
  const lost = useRetried(ask, partial ? "failed" : now, String(station));   // asked again by itself, as a failed read is
  const state = partial ? "ready" : lost ? "failed" : now;
  const held = near.state === "ready" ? near.value : null;
  const runs = useMemo(() => held?.forecasts.map(atMidday) ?? NO_RUNS, [held]), chosen = useMemo(() => (held?.forecast ? atMidday(held.forecast) : null), [held]);
  // the year is always asked with no pick, so its run is the one a gauge draws before anybody picks
  // a gauge with only the forecasts a reader has to ask for (`forecastDrawn`) draws none, and its list says so in its first row
  const untouched = forecastDrawn(null, runs), first = year.state !== "ready" || !year.value?.forecast ? null : untouched ? year.value.forecast.model : FORECAST_ROW_WORDS.noForecast;
  const daysOf = useMemo(() => {
    const n = near.state === "ready" ? near.value : null, band = year.state === "ready" ? year.value?.yearBand ?? [] : [];
    return (model: string) => runDays(n, runs.find((r) => r.model === model) ?? null, band);
  }, [near, year, runs]);
  const { from, missing } = useForecastAtGauge(source, feed, station, runs, first, daysOf);
  return useMemo(() => {
    const n = near.state === "ready" ? near.value : null, y = year.state === "ready" ? year.value : null;
    const band = y?.yearBand ?? [];
    // a dam nobody can read ahead gets no forecast at all; one that can be read gets our own forecast's range and no line
    const pick = dam ? (dam.warns === "no" ? null : runs.find((r) => r.model === OWN_MODEL)) : forecastDrawn(null, runs, use ?? null) ? chosen : null;
    const run = pick?.series ? pick : null, s = run?.series ?? null;
    const reach = (s?.at ?? []).flatMap((at, k) => { const low = s!.lo[k], high = s!.hi[k]; return typeof low === "number" && typeof high === "number" && high > low ? [{ at, low, high }] : []; });
    const range = reach.length > 1 && run?.model === OWN_MODEL ? { at: reach.map((h) => h.at), low: reach.map((h) => h.low), high: reach.map((h) => h.high) } : null;
    const days = n ? { at: n.at, values: n.values, band: n.band, readingsFrom: n.fineFrom, forecast: dam ? null : s, range,
                       bandOn: (day: string) => band[indexOfDay(day)] ?? null, clarityOn } : null;
    return { again: ask.again, state, partial, days, outlook: days ? outlookOf(days) : { rows: [] }, run, from: quantity === "level" || dam || partial ? null : from, missing: run && !dam && !partial ? missing : null, band, ...yearsOf(y) };
  }, [near, year, runs, chosen, use, state, partial, ask.again, clarityOn, dam, from, missing, quantity]);
}
