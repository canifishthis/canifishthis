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
import { bandFor, forecastPercentiles, offReading, oldFlowModels, rankWhen, withoutFlowOf, withoutRanks } from "./publish";
import { addDays, centreWall, dayOf, HOUR } from "./time";

/** the first day ahead: tomorrow, on the Centre's clock (`dayValues`) */
const forecastFrom = (now: number): string => addDays(dayOf(centreWall(now)), 1);

export const MODELS_FILE = "models.json";
/** the order the app lists them in, after the blend */
export const OFFERED: readonly string[] = [OWN_MODEL, ...Object.keys(MODELS)];

/** under `private/feeds/riffle/`: the last run's result (pipeline/gauges/riffle/run.py) */
export const RIFFLE_LATEST = "latest.json";
/** How far RIFFLE may speak for a stream with no gauge, and how far off it is there, in points of its record: 1, 2 and 3 days ahead by the app's own nearby-gauge
 *  rule (round 12 of its tests, 345 rivers, 2016-2024; the app's contract is `near` in packages/data feed/models.ts). The Centre's were not tested so: none. */
export const RIFFLE_NEAR = { days: 3, plusMinus: [12.3, 12.6, 13.1] } as const;
/** Four runs a day (T2181), so one this old means that several failed; the owner was told after two (`checkRiffle`). */
export const RIFFLE_MAX_AGE_H = 30;
/** A run starts from the last whole day D, which the job takes until 12:10 UTC on D + 2 (`last_whole_day`, run.py), so it is made at most this many hours after D began
 *  (UTC), with most of an hour to spare. A run made by hand for a day before that is not taken for a new one. */
const DAY_MAX_H = 24 + 24 + 12 + 1;
/** The weather run whose forecast is kept for the scores (T2181): one a day, and an early one. A later run of ours knows water that the Centre's did not. */
export const SCORED_CYCLE = "T06Z";

/** (T2183) A gauge below a dam or a weir, whose water people let go. `warns`: how well a release can be told there; at "no" RIFFLE has no flow for it. `by`: a big rise
 *  is likely by that day (the limit is the model's own, `dam.warning`). `low` and `top`: how low and how high each day could go, as far as the model tells it. */
export interface Dam { readonly kind: "dam" | "weir"; readonly warns: "well" | "roughly" | "no"; readonly by?: string; readonly low?: readonly (number | null)[]; readonly top?: readonly (number | null)[] }

export interface Riffle {
  readonly madeAt: string; readonly day: string; readonly days: readonly string[];
  /** the U.S. weather run it was made with, `2027-01-02T06Z` */
  readonly weather: string;
  /** m3/s */ readonly flow: Readonly<Record<string, readonly number[]>>;
  /** metres, as the gauge reads them: gauges that measure only their level have no flow */ readonly level: Readonly<Record<string, readonly number[]>>;
  /** gauges where the model itself is less certain */ readonly unsure: ReadonlySet<string>;
  /** (T2195) gauges that likely stand in ice: `flow` is the real one there, and what the gauge reads is too high */ readonly ice: ReadonlySet<string>;
  readonly dam: Readonly<Record<string, Dam>>;
  /** (T2187) by gauge, what 8 of 10 days come out between, in the unit of its `flow` or `level` (the file's `from` and `to`). None below a dam, which has its own or none */
  readonly range: Readonly<Record<string, { readonly from: readonly number[]; readonly to: readonly number[] }>>;
}

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`));

/** A station's `dam`, checked; `rise`, the chance behind the warning, stays in the private file: a low one must never read as "no rise", for many releases come unannounced. */
function damOf(d: any, days: readonly string[], fail: (why: string) => never): Dam {
  if (!d || typeof d !== "object" || !["dam", "weir"].includes(d.kind) || !["well", "roughly", "no"].includes(d.warns)) return fail("has no kind, or does not say how well it warns");
  if ((d.warning ?? undefined) !== undefined && typeof d.warning !== "boolean") return fail("has a warning that is not true or false");
  // null is Python's word for "none"
  const by = d.by ?? undefined, low = d.low ?? undefined, top = d.top ?? undefined;
  if (d.warning ? !days.includes(by) : by !== undefined) return fail("names no day of the run for its warning, or a day without one");
  if (d.warns === "no" && (d.warning || low !== undefined || top !== undefined)) return fail("warns or has a range where nothing can be told");
  if ((low === undefined) !== (top === undefined)) return fail("has half a range");
  if (low !== undefined) {
    const ok = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0;
    if (![low, top].every((x) => Array.isArray(x) && x.length === days.length)) return fail(`has a range that is not ${days.length} days`);
    if (!days.every((_, i) => (low[i] === null && top[i] === null) || (ok(low[i]) && ok(top[i]) && low[i] <= top[i]))) return fail("has a day whose range is not one");
  }
  return { kind: d.kind, warns: d.warns, ...(d.warning ? { by } : {}), ...(low !== undefined ? { low, top } : {}) };
}

/** RIFFLE's file, checked whole: one wrong number refuses it, for a forecast that is half right can't be told from a right one. Throws, naming what is wrong. */
export function riffleOf(doc: unknown): Riffle {
  const fail = (why: string): never => { throw new Error(`RIFFLE's ${RIFFLE_LATEST}: ${why}`); };
  const d = doc as Record<string, any> | null;
  if (!d || typeof d !== "object" || d.format !== FEED_FORMATS.riffleRun) return fail(`is not ${FEED_FORMATS.riffleRun}`);
  if (typeof d.madeAt !== "string" || !Number.isFinite(Date.parse(d.madeAt))) return fail("has no madeAt");
  if (!isDay(d.day)) return fail("has no day");
  if (typeof d.weather !== "string" || !/^\d{4}-\d{2}-\d{2}T(00|06|12|18)Z$/.test(d.weather) || !isDay(d.weather.slice(0, 10))) return fail("does not name its weather run");
  const days: unknown = d.days;
  if (!Array.isArray(days) || !days.length || days.some((x, i) => x !== addDays(d.day, i + 1))) return fail(`days do not follow ${d.day}`);
  if (!d.stations || typeof d.stations !== "object" || Array.isArray(d.stations) || !Object.keys(d.stations).length) return fail("has no stations");
  const flow: Record<string, readonly number[]> = {}, level: Record<string, readonly number[]> = {}, unsure = new Set<string>(), ice = new Set<string>(), dam: Record<string, Dam> = {}, range: Record<string, { from: readonly number[]; to: readonly number[] }> = {};
  const row = (st: string, what: string, v: unknown, least: number): readonly number[] =>
    Array.isArray(v) && v.length === days.length && v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= least) ? v as number[] : fail(`${st}'s ${what} is not ${days.length} numbers`);
  for (const [st, s] of Object.entries(d.stations as Record<string, any>)) {
    if ((s?.dam ?? undefined) !== undefined) dam[st] = damOf(s.dam, days as string[], (why) => fail(`${st}'s dam ${why}`));
    if (dam[st]?.warns === "no") {
      if (s.flow !== undefined || s.level !== undefined) return fail(`${st} has days below a dam that can't be told`);
      if (s.unsure !== undefined) return fail(`${st} has unsure without days`);
      continue;
    }
    if (dam[st]?.low && s.flow === undefined) return fail(`${st}'s dam has a range of flow for a gauge without one`);
    if (s?.level === undefined || s.flow !== undefined) flow[st] = row(st, "flow", s?.flow, 0);
    if (s?.level !== undefined) level[st] = row(st, "level", s.level, -Infinity);
    if (s.unsure !== undefined && typeof s.unsure !== "boolean") return fail(`${st}'s unsure is not true or false`);
    if (s.unsure) unsure.add(st);
    if (s.ice !== undefined && typeof s.ice !== "boolean") return fail(`${st}'s ice is not true or false`);
    if (s.ice) ice.add(st);
    const from = s.from ?? undefined, to = s.to ?? undefined;
    if ((from === undefined) !== (to === undefined)) return fail(`${st} has half a range`);
    if (from !== undefined) {
      if (dam[st]?.low) return fail(`${st} has two ranges, its own and its dam's`);
      const least = flow[st] ? 0 : -Infinity, mid = flow[st] ?? level[st]!, [a, b] = [row(st, "from", from, least), row(st, "to", to, least)];
      if (!mid.every((v, i) => a[i]! <= v && v <= b[i]!)) return fail(`${st}'s range leaves out its own forecast`);
      // the usual range says nothing of a release: where the dam's own could not be worked out there is none
      if (!dam[st]) range[st] = { from: a, to: b };
    }
  }
  return { madeAt: d.madeAt, day: d.day, days: days as string[], weather: d.weather, flow, level, unsure, ice, dam, range };
}

/** May this forecast still be shown, by when it was made and by the day it starts from? (An hour of a clock ahead is let through.) */
export function riffleCurrent(r: Pick<Riffle, "madeAt" | "day">, now: number): boolean {
  const made = Date.parse(r.madeAt), age = (now - made) / HOUR;
  return age >= -1 && age <= RIFFLE_MAX_AGE_H && (made - Date.parse(`${r.day}T00:00:00Z`)) / HOUR <= DAY_MAX_H;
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

/** RIFFLE's days at one gauge as a run in the shape of the Centre's (`forecast.ts`): the mean flow of each Centre day, its mean level where the gauge has no flow. No `disclaimer`: that is the Centre's. */
export function riffleRun(r: Riffle, station: string): Run | null {
  const mid = Object.hasOwn(r.flow, station) ? r.flow[station]! : null, level = Object.hasOwn(r.level, station) ? r.level[station]! : null;
  if (!mid && !level) return null;
  const none = r.days.map(() => null), dam = Object.hasOwn(r.dam, station) ? r.dam[station] : undefined, range = Object.hasOwn(r.range, station) ? r.range[station] : undefined, top = mid && Math.max(...mid);
  return { model: OWN_MODEL, issuedAt: r.madeAt, horizonDays: r.days.length, value: top, extreme: "max", min: mid && Math.min(...mid), ave: mid && mid.reduce((a, v) => a + v, 0) / mid.length, max: top, observed: null, unit: "m3/s",
           series: { at: r.days, mid: mid ?? none, lo: dam?.low ?? (mid && range?.from) ?? none, hi: dam?.top ?? (mid && range?.to) ?? none, level_mid: level ?? none, level_lo: (!mid && range?.from) || none, level_hi: (!mid && range?.to) || none, observed: none, level_observed: none, step: "1d" } };
}

/** The Centre's runs with ours beside them, for the archive the scores read (`appendRuns`, score.ts): the one run a day that is scored, and flow only. */
export function withOwnRuns(forecast: Summary | null, own: OwnForecast | undefined): Summary | null {
  const r = own?.riffle;
  if (!r || !r.weather.endsWith(SCORED_CYCLE)) return forecast;
  const out: Summary = { ...forecast };
  // (T2195) in ice RIFFLE tells the real flow, and the reading that it would be held against is the one that is too high
  for (const st of Object.keys(r.flow)) if (!r.ice.has(st)) out[st] = { ...out[st], [OWN_MODEL]: riffleRun(r, st)! };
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
  /** the same for its level, for a forecast of ours that has no flow */
  readonly level?: { readonly now: number | null; /** no level came for over `FLOW_SILENT_DAYS` */ readonly silent: boolean; readonly envelope: Record<string, any> | undefined };
  readonly rank: Rank | null;
  /** today's highest flow so far (`dayHigh`) */
  readonly high: number | null;
  readonly lastFlow: readonly [string, number] | null;
  readonly today: string;
}

/** The forecast parts of an index row, by one forecast. */
export type ModelRow = Partial<Record<"ahead" | "aheadDays" | "change", Record<string, any>>> & { changeUnknown?: true; floodLate?: true;
  /** (T2183) ours only: the gauge is below a dam, and a big rise is likely by that day */ dam?: Pick<Dam, "kind" | "warns">; warning?: { by: string };
  /** (T2195) ours only, never sent out: it knows of the ice at the gauge, so it may stand beside a reading that is not used for it (`shownRow`) */ ice?: true };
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

/** Our forecast at a gauge that measures only its level: each day's level in its record. The app reads the days only beside the day they count from. It shows no
 *  doubt about a level, so a doubtful one has no ranks at all: where the gauge has been silent for long, or the forecast's own number for today stands further from the
 *  reading than the whole usual width of this date's record (its middle 80 in 100). Its line stays on the chart, beside the reading. */
export function aloneLevel(run: Run, g: GaugeNow): Alone {
  const lv = g.level, today = dayOf(centreWall(g.now)), at = (run.series.at as string[]).indexOf(today), told: number | null = at < 0 ? null : run.series.level_mid[at];
  const band = lv?.envelope ? bandFor(lv.envelope, rankWhen(today)) : null, [low, high] = [band?.[0] ?? null, band?.[band.length - 1] ?? null];
  const off = lv && lv.now !== null && told !== null && low !== null && high !== null && Math.abs(told - lv.now) > high - low;
  const ahead = lv?.envelope && !lv.silent && !off ? forecastPercentiles({ [OWN_MODEL]: run }, { level: lv.envelope }, g.now, { level: lv.now }) : {};
  return { row: Object.keys(ahead).length ? { ahead, aheadDays: { from: forecastFrom(g.now), discharge: [], model: [] } } : {}, change: null };
}

/** What RIFFLE says of a gauge below a dam, beside its days (`told`); none where the release can't be told. */
export const withDam = ({ kind, warns, by }: Dam, today: string, told: Alone = { row: {}, change: null }): Alone => ({ ...told, row: { ...told.row, dam: { kind, warns }, ...(by && by >= today ? { warning: { by } } : {}) } });

/** The same words for the run in the gauge's own file: a reader of the chart alone never opens `models.json`, and must not see a wide range without them. */
export const damWords = (row: ModelRow | undefined): Pick<ModelRow, "dam" | "warning"> => ({ ...(row?.dam ? { dam: row.dam } : {}), ...(row?.warning ? { warning: row.warning } : {}) });

/** (T2195) RIFFLE at a gauge that it takes to stand in ice: the days by themselves, for the reading is too high and nothing may be put on it or counted from it. Where
 *  it stands far from that reading it says so as any forecast does (`far`), which the app puts in words. */
export function aloneInIce(run: Run, g: GaugeNow): Alone {
  const told = alone(OWN_MODEL, run, { ...g, flow: null, rankNow: null, high: null, lastFlow: g.flow !== null ? [g.today, g.flow] : g.lastFlow });
  const far = farModels(forecastStarts({ [OWN_MODEL]: run }, g.now), g.now, g.flow), doubted = far.length ? far : offStepModels(told.row.ahead?.["1"], g.rankNow);
  const marked = again(OWN_MODEL, told.row, told.change, doubted);
  return { ...told, ...marked, row: { ...marked.row, ice: true } };
}

/** The model is less certain of this gauge: the app says "The app is not sure of this forecast." beside each day and the change. */
export function doubtful(a: Alone): Alone {
  const sure = (c: Record<string, any>) => ({ ...c, apart: true });
  return { ...a, row: { ...a.row, ...(a.row.ahead ? { ahead: Object.fromEntries(Object.entries(a.row.ahead).map(([n, d]) => [n, sure(d)])) } : {}), ...(a.row.change ? { change: sure(a.row.change) } : {}) }, change: a.change && sure(a.change) };
}

/** A row and a change of an earlier run today, for the same run and the same flow: only the hour has moved, and with it how far the forecast stands from the river. */
export function again(model: string, row: ModelRow, change: Record<string, any> | null, far: readonly string[]): Alone {
  const doubted = far.filter((m) => m === model);
  return { row: { ...row, ...(row.ahead ? { ahead: markDaysFar(row.ahead, doubted) } : {}), ...(row.change ? { change: markFar(row.change, doubted)! } : {}) }, change: markFar(change, doubted) };
}

/** A row as it may be shown beside the gauge's entry in the index, null: not at all. Ice lifts the reading that RIFFLE starts from, so it has none there unless it knows of the ice (T2195); the Centre's
 *  are held to the joined forecast's rule (`iceGate`: only one that stands `far` from the reading, `ageGate`: not one that is put on a reading too old). */
export function shownRow(model: string, row: ModelRow, entry: Record<string, any>, now: number, far: readonly string[]): ModelRow | null {
  const { ice: knows, ...bare } = row;
  row = bare;
  // below a dam stays true in ice; a warning goes with its day
  if (entry.ice && model === OWN_MODEL && !knows) return row.dam ? { dam: row.dam } : null;
  if (row.warning && row.warning.by < dayOf(centreWall(now))) { const { warning: _w, ...rest } = row; row = rest; }
  if (row.aheadDays && !row.aheadDays.discharge.length) return row;   // a level alone (`aloneLevel`): nothing in it is put on the reading
  let out: ModelRow = entry.ice && !knows ? offReading(row, (m) => !far.includes(m)) : row;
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
    // (T2183) words about a dam alone are no forecast to choose
    if (Object.values(stations).some(({ dam: _d, warning: _w, ...days }) => Object.keys(days).length)) models[m] = { ...(m === OWN_MODEL ? { near: RIFFLE_NEAR } : {}), stations };
  }
  const names = Object.keys(models);
  return names.length ? { names, models } : null;
}
