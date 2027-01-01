// T2175: EACH FORECAST BY ITSELF, for the app's "Forecast from" (T2169): `models.json` beside the index, and our own forecast RIFFLE (T2174)
// beside the Forecast Centre's. The index keeps the joined forecast (the "B.C. blend") exactly as it was: nothing here touches it, and with the
// switch off (`GaugeDeps.riffle` absent: RIFFLE_SHOW is not "on") nothing here runs.
//
// WHAT IS WRITTEN, and the one rule each keeps:
//   models.json   `{ models: { RIFFLE: { near, stations }, CLEVER: { stations }, … } }`, a row per gauge in the index's own shape, flow only. It is
//                 written BEFORE the index that names it, so an app never asks for a file that is not there.
//   index.json    `models`: the names, in the order the app lists them. The app offers what stands here and nothing else: a forecast that is
//                 too old, broken or has no row is not named, and a reader who had picked it sees the blend, under the blend's name.
//   <station>     `changeBy`: the expected change by one forecast alone. `ownForecasts`: RIFFLE's line for the chart. NEVER UNDER `forecasts`:
//                 an app before 1.1.0 draws every run it finds there, under the Province's credit.
import { FEED_FORMATS } from "../../../../packages/core/src/feedFormats.generated";
import { readingCurrent } from "../../../../packages/core/src/freshness";
import { readStored, type Store } from "../io";
import { changeUnknown, farModels, floodLate, forecastDays, forecastStarts, markDaysFar, markFar, offStepModels, OWN_MODEL, silentPeaks, stationChange, type Rank } from "./change";
import { MODELS, type Run, type Runs, type Summary } from "./forecast";
import { forecastPercentiles, offReading, oldFlowModels, withoutFlowOf, withoutRanks } from "./publish";
import { addDays, HOUR } from "./time";

export const MODELS_FILE = "models.json";
/** the order the app lists them in, after the blend */
export const OFFERED: readonly string[] = [OWN_MODEL, ...Object.keys(MODELS)];

/** under `private/feeds/riffle/`: the last run's result (pipeline/gauges/riffle/run.py) */
export const RIFFLE_LATEST = "latest.json";
/** How far RIFFLE may speak for a stream with no gauge, and how far off it is there, in points of its record: 1, 2 and 3 days ahead by the app's own nearby-gauge
 *  rule (round 12 of its tests, 345 rivers, 2016-2024; the app's contract is `near` in packages/data feed/models.ts). The Centre's were not tested so: none. */
export const RIFFLE_NEAR = { days: 3, plusMinus: [12.3, 12.6, 13.1] } as const;
/** A run comes every 24 hours; the worker starts a missing one again and has told the owner by 28. */
export const RIFFLE_MAX_AGE_H = 30;
/** A run of day D is started on D + 1, from 12:12 to 18:12 UTC (wrangler.toml): this many hours after D began (UTC) the last of them is as old as `RIFFLE_MAX_AGE_H`
 *  allows. So a run made by hand today for a day long past is not taken for a new one. */
const DAY_MAX_H = 24 + 18 + RIFFLE_MAX_AGE_H;

export interface Riffle { readonly madeAt: string; readonly day: string; readonly days: readonly string[]; readonly flow: Readonly<Record<string, readonly number[]>> }

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`));

/** RIFFLE's file, checked whole: one wrong number refuses it, for a forecast that is half right can't be told from a right one. Throws, naming what is wrong. */
export function riffleOf(doc: unknown): Riffle {
  const fail = (why: string): never => { throw new Error(`RIFFLE's ${RIFFLE_LATEST}: ${why}`); };
  const d = doc as Record<string, any> | null;
  if (!d || typeof d !== "object" || d.format !== FEED_FORMATS.riffleRun) return fail(`is not ${FEED_FORMATS.riffleRun}`);
  if (typeof d.madeAt !== "string" || !Number.isFinite(Date.parse(d.madeAt))) return fail("has no madeAt");
  if (!isDay(d.day)) return fail("has no day");
  const days: unknown = d.days;
  if (!Array.isArray(days) || !days.length || days.some((x, i) => x !== addDays(d.day, i + 1))) return fail(`days do not follow ${d.day}`);
  if (!d.stations || typeof d.stations !== "object" || Array.isArray(d.stations) || !Object.keys(d.stations).length) return fail("has no stations");
  const flow: Record<string, readonly number[]> = {};
  for (const [st, s] of Object.entries(d.stations as Record<string, any>)) {
    if (!Array.isArray(s?.flow) || s.flow.length !== days.length || s.flow.some((v: unknown) => typeof v !== "number" || !Number.isFinite(v) || v < 0)) return fail(`${st}'s flow is not ${days.length} numbers`);
    flow[st] = s.flow;
  }
  return { madeAt: d.madeAt, day: d.day, days: days as string[], flow };
}

/** May this forecast still be shown, by when it was made and by the day it starts from? (An hour of a clock ahead is let through.) */
export function riffleCurrent(r: Pick<Riffle, "madeAt" | "day">, now: number): boolean {
  const age = (now - Date.parse(r.madeAt)) / HOUR;
  return age >= -1 && age <= RIFFLE_MAX_AGE_H && (now - Date.parse(`${r.day}T00:00:00Z`)) / HOUR <= DAY_MAX_H;
}

export type OwnForecast = { readonly riffle: Riffle } | { readonly riffle: null; readonly why: string };
/** Our own forecast for this gauge run. It never stops the gauges: where it can't be used `why` says so, and it is logged. */
export async function readRiffle(store: Pick<Store, "get">, now: number, log: (s: string) => void): Promise<OwnForecast> {
  const refused = (why: string): OwnForecast => { log(`  ⚠️  RIFFLE left out: ${why}`); return { riffle: null, why }; };
  let riffle: Riffle;
  try {
    const doc = await readStored(store, RIFFLE_LATEST);
    if (doc === null) return refused("no run has been kept yet");
    riffle = riffleOf(doc);
  } catch (e) { log(`  RIFFLE: ${String(e)}`); return refused(e instanceof Error ? e.message : String(e)); }
  return riffleCurrent(riffle, now) ? { riffle } : refused(`the last run is of ${riffle.day}, made ${riffle.madeAt}: too old to show`);
}

/** RIFFLE's days at one gauge as a run in the shape of the Centre's (`forecast.ts`): the mean flow of each Centre day. No `disclaimer`: that is the Centre's. */
export function riffleRun(r: Riffle, station: string): Run | null {
  const mid = Object.hasOwn(r.flow, station) ? r.flow[station]! : null;
  if (!mid) return null;
  const none = mid.map(() => null), top = Math.max(...mid);
  return { model: OWN_MODEL, issuedAt: r.madeAt, horizonDays: mid.length, value: top, extreme: "max", min: Math.min(...mid), ave: mid.reduce((a, v) => a + v, 0) / mid.length, max: top, observed: null, unit: "m3/s",
           series: { at: r.days, mid, lo: none, hi: none, level_mid: none, level_lo: none, level_hi: none, observed: none, level_observed: none, step: "1d" } };
}

/** The Centre's runs with ours beside them, for the archive the scores read (`appendRuns`, score.ts). */
export function withOwnRuns(forecast: Summary | null, own: OwnForecast | undefined): Summary | null {
  const r = own?.riffle;
  if (!r) return forecast;
  const out: Summary = { ...forecast };
  for (const st of Object.keys(r.flow)) out[st] = { ...out[st], [OWN_MODEL]: riffleRun(r, st)! };
  return out;
}

/** A gauge as the forecasts are worked out for it: what `publish` uses for the joined one. */
export interface GaugeNow {
  readonly now: number;
  /** the flow read now; null: none, or too old to use */
  readonly flow: number | null;
  /** the rank of that flow */
  readonly rankNow: number | null;
  readonly envelope: Record<string, any> | undefined;
  readonly rank: Rank | null;
  /** today's highest flow so far (`dayHigh`) */
  readonly high: number | null;
  readonly lastFlow: readonly [string, number] | null;
  readonly today: string;
}

/** The forecast parts of an index row, by one forecast. */
export type ModelRow = Partial<Record<"ahead" | "aheadDays" | "change", Record<string, any>>> & { changeUnknown?: true; floodLate?: true };
export interface Alone { readonly row: ModelRow; /** the change a gauge's own page reads (`changeBy`) */ readonly change: Record<string, any> | null; /** the run's own change, as the chart's list of runs has it (`forecasts[model].change`) */ readonly own?: Record<string, any> }

/** One forecast at one gauge, worked out as the joined one is, with every doubt about it (`far`, old flow, a peak still to come). */
export function alone(model: string, run: Run, g: GaugeNow): Alone {
  const runs: Runs = { [model]: run };
  const [per, source, summary] = stationChange(runs, g.now, g.flow, g.rank, g.high);
  const silent = silentPeaks(runs, g.now, g.flow, g.rank, g.high), starts = forecastStarts(runs, g.now);
  const old = oldFlowModels(starts, g.flow, g.lastFlow, g.today).includes(model), isIt = (m: string) => m === model;
  const ranked = g.envelope ? forecastPercentiles(runs, { discharge: g.envelope }, g.now, { discharge: g.flow }, silent) : {};
  const far = farModels(starts, g.now, g.flow), doubted = far.length ? far : offStepModels(ranked["1"], g.rankNow).filter((m) => m in starts.flow);
  const ahead = withoutFlowOf(markDaysFar(ranked, doubted), old ? [model] : []);
  const days = forecastDays(runs, g.now, g.flow, g.rank, silent), change = markFar(summary, doubted);
  const told = { ...(days ? { aheadDays: days } : {}), ...(change ? { change } : {}) };
  const row: ModelRow = { ...(Object.keys(ahead).length ? { ahead } : {}), ...(old ? offReading(told, isIt) : told),
                          ...(!change && floodLate(runs, g.now) ? { floodLate: true as const } : !change && changeUnknown(runs, g.now) ? { changeUnknown: true as const } : {}) };
  const whole = markFar(source, doubted);
  return { row, change: whole && old ? withoutRanks(whole) : whole, ...(per[model] ? { own: per[model] } : {}) };
}

/** A row and a change of an earlier run today, for the same run and the same flow: only the hour has moved, and with it how far the forecast stands from the river. */
export function again(model: string, row: ModelRow, change: Record<string, any> | null, far: readonly string[]): Alone {
  const doubted = far.filter((m) => m === model);
  return { row: { ...row, ...(row.ahead ? { ahead: markDaysFar(row.ahead, doubted) } : {}), ...(row.change ? { change: markFar(row.change, doubted)! } : {}) }, change: markFar(change, doubted) };
}

/** A row as it may be shown beside the gauge's entry in the index, null: not at all. Ice lifts the reading that RIFFLE starts from, so it has none there; the Centre's
 *  are held to the joined forecast's rule (`iceGate`: only one that stands `far` from the reading, `ageGate`: not one that is put on a reading too old). */
export function shownRow(model: string, row: ModelRow, entry: Record<string, any>, now: number, far: readonly string[]): ModelRow | null {
  if (entry.ice && model === OWN_MODEL) return null;
  let out: ModelRow = entry.ice ? offReading(row, (m) => !far.includes(m)) : row;
  if (!readingCurrent(entry.dischargeAt ?? entry.observedAt, now)) out = offReading(out);
  if (out.ahead && !Object.keys(out.ahead).length) { const { ahead: _a, ...rest } = out; out = rest; }
  return Object.keys(out).length ? out : null;
}

/** The rows of every gauge as the cache keeps them, and what they were worked out from: rows of another day of the Centre's count their days
 *  from another morning, so a gauge that has not answered since then has none (`rowsNow`). `day`: that day, never the UTC one, which turns at 4 in the afternoon. */
export interface KeptRows { readonly day: string; readonly madeAt?: string; readonly rows: Record<string, ModelRow> }
export function rowsNow(kept: KeptRows | undefined, day: string, own: OwnForecast): [string, ModelRow][] {
  return kept && kept.day === day ? Object.entries(kept.rows).filter(([m]) => m !== OWN_MODEL || (own.riffle !== null && own.riffle.madeAt === kept.madeAt)) : [];
}

/** `models.json`'s own part and the names for the index, from every gauge's rows; null: no forecast has one. */
export function offer(rows: Readonly<Record<string, Readonly<Record<string, ModelRow>>>>): { names: string[]; models: Record<string, unknown> } | null {
  const models: Record<string, unknown> = {};
  for (const m of OFFERED) {
    const stations = Object.fromEntries(Object.entries(rows).flatMap(([st, by]) => (by[m] ? [[st, by[m]]] : [])));
    if (Object.keys(stations).length) models[m] = { ...(m === OWN_MODEL ? { near: RIFFLE_NEAR } : {}), stations };
  }
  const names = Object.keys(models);
  return names.length ? { names, models } : null;
}
