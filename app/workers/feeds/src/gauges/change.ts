// The expected change (T52/T144), the one combination of a
// forecast day (T177) and every ranked forecast day (T171). Clocks: `now` is epoch ms; a Centre wall clock is ms "as
// if UTC" (time.ts); a day is "YYYY-MM-DD".
import { erf, pyRound, pySum } from "./py";
import { addDays, centreWall, DAY_MS, dayMs, dayOf, HOUR, hours, instant } from "./time";
import type { Run, Runs } from "./forecast";
import { STEADY_RATIO } from "../../../../packages/core/src/change";
import { standing } from "../../../../packages/core/src/flow";

// (T557 item 2) The policy constants are pipeline/gauges/feed/policy.py's, generated (pipeline.tools.emit.gauge_policy), never typed here.
import {
  AHEAD_DAYS, BIG_POINTS, CHANGE_DAYS, CHANGE_SCALE, CODE_FLOOR, DAY_COVER, FALL_RATIO, FAR_FLOOR, FAR_START_RATIO, FLOOD_MODELS, FLOOD_WEIGHTS, LOW_WATER_MODEL, PEAK_GAP, PEAK_MODELS, RISE_RATIO, SPIKE_BACK, STALE_GRACE_HOURS,
} from "./policy.generated";
export {
  AHEAD_DAYS, BIG_POINTS, CHANGE_DAYS, CHANGE_SCALE, CODE_FLOOR, DAY_COVER, FALL_RATIO, FAR_FLOOR, FAR_START_RATIO, FLOOD_MODELS, FLOOD_WEIGHTS, LOW_WATER_MODEL, PEAK_GAP, PEAK_MODELS, RISE_RATIO, SPIKE_BACK, STALE_GRACE_HOURS,
};

/** `rank(flow, day)`: that day's percentile for a flow, or null. */
/**
 * (T2175) Our own forecast (T2174, gauges/models.ts). IT IS NEVER JOINED WITH THE CENTRE'S: it is worked out alone, in a set of runs that holds
 * nothing else, and only there do `combineDay` and `changeSource` read it.
 */
export const OWN_MODEL = "RIFFLE";

export type Rank = (v: number, day: string) => number | null;
/** A forecast day: its lowest, its highest and (T2113) its last value. */
type Day = [string, number, number, number];

/** forecast.step_day (lives here to keep forecast.ts free of a cycle): the Centre day a DAILY step answers for. */
export function stepDay(series: Record<string, any> | null | undefined, at: unknown): string | null {
  const day = typeof at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(at.trim());
  if (!(day || (series || {}).step === "1d")) return null;
  const t = instant(at);
  return t === null ? null : dayOf(centreWall(t.ms));
}

export function coded(ratio: number): number {
  const z = Math.log2(Math.max(ratio, 1e-9)) / CHANGE_SCALE;
  const p = 0.5 * (1.0 + erf(z / Math.sqrt(2.0)));
  return Math.min(1.0 - CODE_FLOOR, Math.max(CODE_FLOOR, p));
}

/** change._local: a stamp as a naive Centre wall clock (ms). */
function local(at: unknown): number | null {
  const t = instant(at);
  return t === null ? null : centreWall(t.ms);
}

export function issuedAgeH(issuedAt: unknown, now: number): number | null {
  const t = issuedAt ? local(issuedAt) : null;
  if (t === null) return null;
  return hours(centreWall(now), t);
}

/** change._easter: Easter Sunday, Gregorian (the anonymous algorithm). */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25);
  return `${y}-${String(month).padStart(2, "0")}-${String((h + l - 7 * m + 33 * month + 19) % 32).padStart(2, "0")}`;
}
const pad = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** 0 = Monday … 6 = Sunday, as Python's `weekday()`. */
const weekday = (day: string) => (Math.floor(dayMs(day)! / DAY_MS) + 3) % 7;
const nthMonday = (y: number, month: number, n: number) => {
  const first = pad(y, month, 1);
  return addDays(first, (7 - weekday(first)) % 7 + 7 * (n - 1));
};
const holidayCache = new Map<number, Set<string>>();
/** change.bc_holidays (T347): the BC public service's days off in year `y`, a weekend fixed date observed next. */
export function bcHolidays(y: number): Set<string> {
  let out = holidayCache.get(y);
  if (out) return out;
  const may24 = pad(y, 5, 24);
  out = new Set([addDays(easter(y), -2), addDays(easter(y), 1), nthMonday(y, 2, 3), nthMonday(y, 8, 1), nthMonday(y, 9, 1),
                 nthMonday(y, 10, 2), addDays(may24, -weekday(may24))]);
  for (const [m, d] of [[1, 1], [7, 1], [9, 30], [11, 11], [12, 25], [12, 26]] as const) {
    let day = pad(y, m, d);
    while (weekday(day) >= 5 || out.has(day)) day = addDays(day, 1);
    out.add(day);
  }
  holidayCache.set(y, out);
  return out;
}

/** change.next_issue_day: the first working day after `day`. */
export function nextIssueDay(day: string): string {
  let n = addDays(day, 1);
  while (weekday(n) >= 5 || bcHolidays(+n.slice(0, 4)).has(n)) n = addDays(n, 1);
  return n;
}

/** change.due_by (T347): the issue instant + the whole days to the next working day (Centre calendar) + the grace. */
export function dueBy(issuedAt: unknown): number | null {
  const t = issuedAt ? instant(issuedAt) : null;
  if (t === null) return null;
  const d = dayOf(centreWall(t.ms));
  return t.ms + (dayMs(nextIssueDay(d))! - dayMs(d)!) + STALE_GRACE_HOURS * HOUR;
}

/** change.stale: a run past `dueBy`; no issue time, not stale. */
export function stale(run: Run | null | undefined, now: number): boolean {
  const due = dueBy((run || {}).issuedAt);
  return due !== null && now > due;
}

function zip<A, B>(a: A[] | undefined | null, b: B[] | undefined | null): Array<[A, B]> {
  const x = a || [];
  const y = b || [];
  const n = Math.min(x.length, y.length);
  const out: Array<[A, B]> = [];
  for (let i = 0; i < n; i++) out.push([x[i]!, y[i]!]);
  return out;
}

/** change.daily_extremes: `start` a Centre wall clock, `last` a day. */
export function dailyExtremes(series: Record<string, any>, start: number, last: string): Day[] {
  const days = new Map<string, number[]>();
  const startDay = dayOf(start);
  for (const [at, v] of zip<unknown, number | null>(series.at, series.mid)) {
    if (v === null || v === undefined) continue;
    const t = local(at);
    if (t === null || dayOf(t) > last) continue;
    if (t < start && !(dayOf(t) === startDay && stepDay(series, at) !== null)) continue;
    const d = dayOf(t);
    let a = days.get(d);
    if (!a) days.set(d, (a = []));
    a.push(v);
  }
  return [...days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, vs]) => [d, minOf(vs), maxOf(vs), vs[vs.length - 1]!]);
}

function minOf(vs: number[]): number {
  let m = vs[0]!;
  for (const v of vs) if (v < m) m = v;
  return m;
}
function maxOf(vs: number[]): number {
  let m = vs[0]!;
  for (const v of vs) if (v > m) m = v;
  return m;
}

/** change.base_of: `nowLocal` a Centre wall clock. */
export function baseOf(series: Record<string, any>, nowLocal: number, key = "mid"): number | null {
  return basesOf(series, [nowLocal], key)[0]!;
}

/** `baseOf` at several clocks, each stamp read once. */
function basesOf(series: Record<string, any>, clocks: readonly number[], key = "mid"): Array<number | null> {
  const daily = new Map<string, number>();
  const steps: Array<[number, number]> = [];
  for (const [at, v] of zip<unknown, number | null>(series.at, series[key])) {
    if (v === null || v === undefined) continue;
    const t = local(at);
    if (t === null) continue;
    if (stepDay(series, at) === null) steps.push([t, v]);
    else if (!daily.has(dayOf(t))) daily.set(dayOf(t), v);
  }
  return clocks.map((clock) => {
    const named = daily.get(dayOf(clock));
    if (named !== undefined) return named;
    let best: [number, number] | null = null;
    for (const [t, v] of steps) {
      const off = Math.abs(hours(t, clock));
      if (off <= 3.0 && (best === null || off < best[0])) best = [off, v];
    }
    return best === null ? null : best[1];
  });
}

function back(days: Day[], after: number, rise: boolean, base: number, extreme: number, until: string | null = null): string | null {
  if (rise ? extreme <= base : extreme >= base) return null;
  const line = base + SPIKE_BACK * (extreme - base);
  for (const [d, lo, hi] of days.slice(after + 1)) {
    if (until !== null && d > until) return null;
    if (rise ? hi <= line : lo >= line) return d;
  }
  return null;
}

function measure(days: Day[], base: number, scale: number | null, rank: Rank | null, p0: number | null, stops: string[] = []): Record<string, any> {
  let ip = 0;
  for (let i = 1; i < days.length; i++) if (days[i]![2] > days[ip]![2]) ip = i;
  let it = 0;
  for (let i = 1; i < days.length; i++) if (days[i]![1] < days[it]![1]) it = i;

  const end = (i: number, rise: boolean): Record<string, any> => {
    const [d, lo, hi, last] = days[i]!;
    const v = rise ? hi : lo;
    const p = rank !== null && scale !== null ? rank(v * scale, d) : null;
    let until: string | null = null;
    for (const s of stops) if (s >= d && (until === null || s < until)) until = s;
    const bk = back(days, i, rise, base, v, until);
    const moved = rise ? v > base : v < base;
    return {
      day: d, ratio: pyRound(v / base, 4), value: pyRound(v, 4),
      ...(p !== null ? { percentile: pyRound(p, 4) } : {}),
      ...(p !== null && p0 !== null ? { points: pyRound(p - p0, 4) + 0.0 } : {}),
      back: bk,
      ...(until !== null && bk === null && moved ? { until } : {}),
      // (T2113) the forecast's last day ends well off this end: the river has turned, so it is not "still falling" (or rising) there
      ...(i === days.length - 1 && moved && (rise ? last * STEADY_RATIO <= v : last >= v * STEADY_RATIO) ? { turned: true } : {}),
    };
  };
  const peak = end(ip, true);
  const trough = end(it, false);
  const bigRise = peak.ratio >= RISE_RATIO || (peak.points ?? 0.0) >= BIG_POINTS;
  const bigFall = trough.ratio <= FALL_RATIO || (trough.points ?? 0.0) <= -BIG_POINTS;
  const dir = bigRise && bigFall ? "both" : bigRise ? "rise" : bigFall ? "fall" : "steady";
  return {
    base: pyRound(base, 4), days: days.map(([d, lo, hi]) => [d, pyRound(lo, 4), pyRound(hi, 4)]),
    peak, trough, dir,
  };
}

function todayRank(now: number, observed: number | null, rank: Rank | null): number | null {
  if (rank === null || !observed || observed <= 0) return null;
  return rank(observed, dayOf(centreWall(now)));
}

export function runDays(run: Run, now: number): [number, Day[]] | null {
  const series = run.series || {};
  if (!Object.keys(series).length || stale(run, now)) return null;
  const nowLocal = centreWall(now);
  const base = baseOf(series, nowLocal);
  if (base === null || base <= 0) return null;
  const start = Math.floor(nowLocal / HOUR) * HOUR; // replace(minute=0, second=0, microsecond=0)
  const days = dailyExtremes(series, start, addDays(dayOf(nowLocal), CHANGE_DAYS));
  return days.length ? [base, days] : null;
}

function ofRun(run: Run, got: [number, Day[]], observed: number | null, rank: Rank | null, p0: number | null): Record<string, any> {
  const [base, days] = got;
  const scale = observed && observed > 0 ? observed / base : null;
  return { model: run.model ?? null, issuedAt: run.issuedAt ?? null, ...measure(days, base, scale, rank, p0) };
}

export function changeSource(runs: Map<string, [number, Day[]]>): { models: string[]; lowWater: boolean; days: Day[]; reach: Record<string, string> } | null {
  const flood = FLOOD_MODELS.filter((m) => runs.has(m)) as string[];
  const use = flood.length ? flood : runs.has(LOW_WATER_MODEL) ? [LOW_WATER_MODEL] : runs.size === 1 && runs.has(OWN_MODEL) ? [OWN_MODEL] : [];
  if (!use.length) return null;
  const byDay = new Map<string, Map<string, [number, number, number]>>();
  for (const m of use) {
    const [base, days] = runs.get(m)!;
    for (const [d, lo, hi, last] of days) {
      let e = byDay.get(d);
      if (!e) byDay.set(d, (e = new Map()));
      e.set(m, [lo / base, hi / base, last / base]);
    }
  }
  const joined = (d: string, k: 0 | 1 | 2): number => {
    const vals: Record<string, number> = {};
    for (const [m, v] of byDay.get(d)!) vals[m] = v[k];
    return combineDay(vals)![1];
  };
  const reach: Record<string, string> = {};
  for (const m of use) {
    const ds = runs.get(m)![1];
    reach[m] = ds[ds.length - 1]![0];
  }
  return {
    models: use, lowWater: use[0] === LOW_WATER_MODEL,
    days: [...byDay.keys()].sort().map((d) => [d, joined(d, 0), joined(d, 1), joined(d, 2)] as Day),
    reach,
  };
}

/** change.combine_day */
export function combineDay(values: Record<string, number | null | undefined>): [string[], number, boolean] | null {
  const flood: Array<[string, number]> = [];
  for (const m of FLOOD_MODELS) {
    const v = values[m];
    if (v !== null && v !== undefined) flood.push([m, v]);
  }
  if (flood.length === 1) return [[flood[0]![0]], flood[0]![1], false];
  if (flood.length) {
    const w = pySum(flood.map(([m]) => FLOOD_WEIGHTS[m]!));
    const v = Math.exp(pySum(flood.map(([m, x]) => FLOOD_WEIGHTS[m]! * Math.log(Math.max(x, 1e-9)))) / w);
    return [flood.map(([m]) => m), v, false];
  }
  const low = values[LOW_WATER_MODEL];
  if (low !== null && low !== undefined) return [[LOW_WATER_MODEL], low, true];
  const own = values[OWN_MODEL];
  if (own !== null && own !== undefined && Object.keys(values).length === 1) return [[OWN_MODEL], own, false];
  return null;
}

/** The two flood forecasts of one day speak against each other from here on: as far as "double" is from "half". */
const APART_RATIO = 4;

/** (T1866) Do the flood models of a day (`combineDay`'s values) stand `APART_RATIO` apart or more? Under `FAR_FLOOR` all water is the same. */
export function daysApart(values: Record<string, number | null | undefined>): boolean {
  const vs = FLOOD_MODELS.map((m) => values[m]).filter((v): v is number => typeof v === "number").map((v) => Math.max(v, FAR_FLOOR));
  return vs.length > 1 && Math.max(...vs) >= APART_RATIO * Math.min(...vs);
}

export function modelName(models: string[]): string {
  return models.join("+");
}

export function gaugeScale(model: string, run: Run, now: number, observed: number | null | undefined, quantity = "discharge"): number | null {
  if (!PEAK_MODELS.includes(model)) return 1.0;
  const key = quantity === "level" ? "level_mid" : "mid";
  const base = baseOf(run.series || {}, centreWall(now), key);
  if (!observed || observed <= 0 || base === null || base <= 0) return null;
  return observed / peakNow(base, dayBefore(run, now, key), observed);
}

/** (T2082) A run's own number for yesterday, null: the run starts today. */
const dayBefore = (run: Run, now: number, key = "mid"): number | null => baseOf(run.series || {}, centreWall(now) - DAY_MS, key);

/** (T2082) Is a peak model's number for today more than the usual gap (`PEAK_GAP`) over the reading? */
const pastGap = (today: number, observed: number | null | undefined): observed is number =>
  !!observed && observed > 0 && today > PEAK_GAP * Math.max(observed, FAR_FLOOR);

/**
 * (T2082) WHERE THE RIVER STANDS ON A PEAK MODEL'S OWN SCALE. `today` is its number for today: the day's highest water, often still to come.
 * Inside `PEAK_GAP` of the reading the river stands there. Past it, a gap alone is no rise: at a third of the gauges the number stands that far
 * over the river day after day. Only where the run climbs out of the usual gap from yesterday (`before`, its number for that day) to today does
 * the river stand the usual gap over its reading, and the rest of `today` is a rise.
 */
function peakNow(today: number, before: number | null, observed: number | null | undefined): number {
  return before !== null && pastGap(today, observed) && !pastGap(before, observed) ? PEAK_GAP * Math.max(observed, FAR_FLOOR) : today;
}

/** (T2082) The highest flow a gauge read on this Centre day (`rows`: `[time, level, flow]`), null: none. */
export function dayHigh(rows: readonly (readonly [string, number | null, number | null])[], now: number): number | null {
  const day = dayOf(centreWall(now));
  const flows = rows.flatMap(([at, , flow]) => { const t = flow === null ? null : local(at); return t !== null && dayOf(t) === day ? [flow!] : []; });
  return flows.length ? maxOf(flows) : null;
}

/** (T2082) Is a peak model's high water of today still to come? Its number is past the usual gap, and so far today no reading (`high`) came near it. */
const peakAhead = (today: number, observed: number | null, high: number | null): boolean =>
  pastGap(today, observed) && (high === null || PEAK_GAP * high < today);

/** (T2082) Is all that is left of a run its number for today, the one it is compared with? That says nothing: "Little change" was not a forecast. */
const onlyItself = ([base, days]: [number, Day[]], now: number): boolean =>
  days.every(([d, lo, hi]) => d === dayOf(centreWall(now)) && lo === base && hi === base);

/** (T2082) Would a change be told as a fall? Of a run whose peak of today may still come, that is not known: the river may rise first. */
function tellsFall(c: Record<string, any>): boolean {
  const { ratio, dir } = summaryOf(c);
  return ratio < 1 && (dir !== "steady" || ratio <= 1 / STEADY_RATIO);
}

/** One run's own days with its change, null: none. `silent` (T2082): its peak of today may still come and it tells a fall, so its change is not told. */
function modelChange(model: string, run: Run, now: number, observed: number | null, rank: Rank | null, p0: number | null, high: number | null) {
  const all = runDays(run, now);
  const zero = zeroDays(model, run, now, observed);
  const kept: typeof all = all && [all[0], all[1].filter(([d]) => !zero.has(d))];
  if (kept === null || !kept[1].length) return null;
  const ahead = PEAK_MODELS.includes(model) && peakAhead(kept[0], observed, high);
  const got: typeof kept = ahead ? [peakNow(kept[0], dayBefore(run, now), observed), kept[1]] : kept;
  const change = ofRun({ ...run, model: run.model || model }, got, observed, rank, p0);
  return { got, change, silent: ahead && tellsFall(change) };   // nothing is said, never the wrong way
}

/**
 * (T2113) The peak models whose change is not told (`silent`). Their coming days are compared with the same number for today, so a drop in
 * them is no more known than the fall: `dayValues` never puts such a day under the reading.
 */
export function silentPeaks(runs: Runs | null | undefined, now: number, observed: number | null, rank: Rank | null, high: number | null): ReadonlySet<string> {
  const p0 = todayRank(now, observed, rank);
  return new Set(PEAK_MODELS.filter((m) => runs?.[m] && modelChange(m, runs[m]!, now, observed, rank, p0, high)?.silent));
}

/** The flood model whose file can hold a flow of exactly 0 for a river that runs (T1864). */
const ZERO_MODEL = "CLEVER";
/** Beside a day of zeros: a day that ends (before it) or starts (after it) under this share of its own highest hour is the way in or out. */
const BESIDE_ZERO = 0.1;

/**
 * (T1864, owner 2026-12-24 "Yes, fix it now") THE DAYS OF A RUN THAT CANNOT BE TRUE: on a river that runs, a Centre day in which CLEVER
 * has an hour of exactly 0, the day that falls into it or climbs out of it (`BESIDE_ZERO`), and a day alone between two such days. The model holds a flow at 0 when its sum goes under
 * it. On 2026-12-24 it gave the San Juan, in flood at 367 m3/s, 0 for the next day, and joined with COFFEE's 297 (a product, so the
 * small number wins) the app said "Far lower than normal" for that Saturday. Those days are left out of every joined day and of the change;
 * the other model speaks alone, or nobody does. The run itself is published as it came.
 *
 * `flow` is the gauge's flow now, null where it is not known: then the run's own flow now says whether the river runs.
 */
export function zeroDays(model: string, run: Run | null | undefined, now: number, flow: number | null | undefined): ReadonlySet<string> {
  const out = new Set<string>();
  const series = run?.series;
  if (model !== ZERO_MODEL || !series) return out;
  const running = flow ?? baseOf(series, centreWall(now));
  if (running === null || running <= 0) return out;
  const hour = Math.floor(centreWall(now) / HOUR) * HOUR;   // a 0 before this hour is no forecast
  const days = new Map<string, { start: number; top: number; end: number }>();
  for (const [at, v] of zip<unknown, number | null>(series.at, series.mid)) {
    const t = local(at);
    if (v === null || v === undefined || t === null) continue;
    const step = stepDay(series, at);
    const d = step ?? dayOf(t);
    const was = days.get(d);
    // the whole day counts, its past hours too: else the fall is lost as the clock moves past its top
    days.set(d, { start: was?.start ?? v, top: Math.max(was?.top ?? v, v), end: v });
    if (v === 0 && (step !== null || t >= hour)) out.add(d);
  }
  for (const d of [...out]) {
    const before = days.get(addDays(d, -1));
    const after = days.get(addDays(d, 1));
    if (before && before.end < BESIDE_ZERO * before.top) out.add(addDays(d, -1));
    if (after && after.start < BESIDE_ZERO * after.top) out.add(addDays(d, 1));
  }
  const left = new Set(out);
  for (const d of days.keys()) if (left.has(addDays(d, -1)) && left.has(addDays(d, 1))) out.add(d);
  return out;
}

/** change.day_means: `{Centre day: mean}`; insertion order as Python's (hourly days first-seen, then daily steps). */
export function dayMeans(series: Record<string, any>, key = "mid"): Map<string, number> {
  const acc = new Map<string, number[]>();
  const times: number[] = [];
  const daily = new Map<string, number>();
  for (const [at, v] of zip<unknown, number | null>(series.at, series[key])) {
    const t = local(at);
    if (t !== null) times.push(t);
    if (v === null || v === undefined || t === null) continue;
    const named = stepDay(series, at);
    if (named !== null) {
      daily.set(named, v);
      continue;
    }
    const d = dayOf(t);
    let a = acc.get(d);
    if (!a) acc.set(d, (a = []));
    a.push(v);
  }
  const st = [...times].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < st.length; i++) {
    const g = hours(st[i]!, st[i - 1]!);
    if (g > 0) gaps.push(g);
  }
  gaps.sort((a, b) => a - b);
  const perDay = gaps.length ? 24.0 / gaps[Math.floor(gaps.length / 2)]! : 24.0;
  const out = new Map<string, number>();
  for (const [d, vs] of acc) if (vs.length >= DAY_COVER * perDay) out.set(d, pySum(vs) / vs.length);
  for (const [d, v] of daily) out.set(d, v);
  return out;
}

const without = (means: Map<string, number>, left: ReadonlySet<string>): Map<string, number> => new Map([...means].filter(([d]) => !left.has(d)));

/** Claude's number (T1932): a flood model whose newest run is older than this is out of season, not late; the low-water model then speaks again. */
const FLOOD_GONE_DAYS = 14;

/** (T1932) A flood model forecasts this gauge: it has a run here, also one that is overdue, holds no days, or can't be scaled. */
export function floodHere(runs: Runs | null | undefined, now: number): boolean {
  return FLOOD_MODELS.some((m) => floodRunOf((runs || {})[m], now));
}
/** One flood model's row at a gauge, not older than `FLOOD_GONE_DAYS`; without an issue time it counts while it has a series. */
export function floodRunOf(run: Run | null | undefined, now: number): boolean {
  if (!run) return false;
  const at = run.issuedAt ? instant(run.issuedAt) : null;
  return at === null ? hasDays(run) : now - at.ms <= FLOOD_GONE_DAYS * 24 * HOUR;
}
/** (T1952) A flood model forecasts this gauge and none has a run to use: the newest is too old, or its file is missing. */
export const floodLate = (runs: Runs | null | undefined, now: number): boolean => floodHere(runs, now) && !floodCurrent(runs, now);
/**
 * (T2082) A forecast runs here and tells of today or later, for a gauge with no change: the way the river goes can't be told from it. The page
 * says so, never that there is no forecast. Asked only where there is no change; a late flood forecast (`floodLate`) is said first.
 */
export const changeUnknown = (runs: Runs | null | undefined, now: number): boolean => !floodLate(runs, now) && Object.values(runs || {}).some((r) => runDays(r, now) !== null);
const floodCurrent = (runs: Runs | null | undefined, now: number): boolean => FLOOD_MODELS.some((m) => hasDays((runs || {})[m]) && !stale((runs || {})[m], now));
const hasDays = (run: Run | null | undefined): boolean => !!run?.series && Object.keys(run.series).length > 0;

/**
 * (T1932, Dawson 2026-12-25, r47-map-1: "Yes, say 'no estimate' for those days"; q-words-105, a flood forecast that is late or missing: "Yes, say 'no
 * estimate'") THE LOW-WATER MODEL NEVER ANSWERS FOR A GAUGE THAT HAS A FLOOD FORECAST: it knows no rain. A creek read "far higher than normal" on
 * Monday, COFFEE's last day, and "normal" on Tuesday. Asked of the gauge, not of an earlier day in this list: on the run's own last
 * day the list, which starts tomorrow, holds none of its days (r48-deploy-1).
 * The last day of the ten stays while a flood run is current: no flood model reaches it, by design (T177). With none current, no day has an answer.
 */
export function afterFlood(picks: ReadonlyArray<[string[], number, boolean] | null>, runs: Runs | null | undefined, now: number): Array<[string[], number, boolean] | null> {
  if (!floodHere(runs, now)) return [...picks];
  const current = floodCurrent(runs, now);
  return picks.map((p, k) => (p && p[2] && !(current && k === AHEAD_DAYS - 1) ? null : p));
}

const NONE_SILENT: ReadonlySet<string> = new Set();

/**
 * change.day_picks (T1278): THE ONE PLACE A FORECAST DAY IS MADE. Day N is the Centre day N after today (the Centre's
 * PST wall clock); its value is every fresh run's DAILY MEAN for that day (`dayMeans`) on the gauge's scale
 * (`gaugeScale`), joined by `combineDay`. Never one hourly step: a rain pulse swings a forecast several-fold inside a
 * day, so the step nearest the run's clock hour flipped a day's percentile from day to day. `forecastDays` and the
 * horizons (`publish.forecastPercentiles`) both read this.
 */
export function dayPicks(runs: Runs | null | undefined, now: number, observed: number | null | undefined, quantity = "discharge", silent: ReadonlySet<string> = NONE_SILENT): [string, Array<[string[], number, boolean] | null>] {
  const [first, values] = dayValues(runs, now, observed, quantity, silent);
  const picks = values.map(combineDay);
  return [first, quantity === "level" ? picks : afterFlood(picks, runs, now)];
}

/** Each forecast day's value of every fresh run, on the gauge's scale: what `dayPicks` joins, and `daysApart` compares. A model of `silent`
 *  (`silentPeaks`, T2113) is never under the reading. */
export function dayValues(runs: Runs | null | undefined, now: number, observed: number | null | undefined, quantity = "discharge", silent: ReadonlySet<string> = NONE_SILENT): [string, Array<Record<string, number | null>>] {
  const first = addDays(dayOf(centreWall(now)), 1);
  const key = quantity === "level" ? "level_mid" : "mid";
  const means = new Map<string, [Map<string, number>, number | null]>();
  const flow = quantity === "level" ? null : observed;
  for (const model of Object.keys(runs || {}).sort()) {
    const run = (runs || {})[model];
    const series = (run || {}).series;
    if (!series || !Object.keys(series).length || stale(run, now)) continue;
    means.set(model, [without(dayMeans(series, key), zeroDays(model, run, now, flow)), gaugeScale(model, run!, now, observed, quantity)]);
  }
  const values: Array<Record<string, number | null>> = [];
  for (let k = 0; k < AHEAD_DAYS; k++) {
    const d = addDays(first, k);
    const vals: Record<string, number | null> = {};
    for (const [m, [v, s]] of means) vals[m] = v.has(d) && s !== null ? Math.max(v.get(d)! * s, (silent.has(m) && flow) || 0) : null;
    values.push(vals);
  }
  return [first, values];
}

/**
 * change.day_moves (T1299): EACH FORECAST DAY'S FLOW AGAINST THE DAY BEFORE, day N's mean over day N-1's (day 1's over
 * today's mean in the same run, never the clock hour's value: T1278); the app's rising/falling arrows. PER MODEL, THEN JOINED by `combineDay`: the
 * ratio of two joined days jumps where the model mix changes with no water moving. The runs are `dayPicks`' (fresh;
 * COFFEE only with a reading to scale by), and a day's move comes from the same runs as its pick, else null. Discharge only.
 */
export function dayMoves(runs: Runs | null | undefined, now: number, observed: number | null | undefined, silent: ReadonlySet<string> = NONE_SILENT): Array<number | null> {
  const [first, picks] = dayPicks(runs, now, observed, "discharge", silent);
  const byModel = new Map<string, Map<string, number>>();
  for (const model of Object.keys(runs || {}).sort()) {
    const run = (runs || {})[model];
    const series = (run || {}).series;
    if (!series || !Object.keys(series).length || stale(run, now) || gaugeScale(model, run!, now, observed) === null) continue;
    byModel.set(model, without(dayMeans(series), zeroDays(model, run, now, observed)));
  }
  const moves: Array<number | null> = [];
  for (let k = 0; k < AHEAD_DAYS; k++) {
    const d = addDays(first, k);
    const before = addDays(first, k - 1);
    const ratios: Record<string, number | null> = {};
    for (const [m, means] of byModel) {
      const a = means.get(before) ?? null;
      const b = means.get(d) ?? null;
      // (T2113) of a silent model's days neither the way from today is known, nor the way to or from a day held at the reading
      const s = silent.has(m) ? gaugeScale(m, runs![m]!, now, observed) : null;
      if (s !== null && (k === 0 || (a ?? 0) * s < observed! || (b ?? 0) * s < observed!)) { ratios[m] = null; continue; }
      ratios[m] = a !== null && b !== null && a > 0 && b > 0 ? b / a : null;
    }
    const got = combineDay(ratios);
    const pick = picks[k] ?? null;
    moves.push(got && pick && got[0].join("+") === pick[0].join("+") ? got[1] : null);
  }
  return moves;
}

export function forecastDays(runs: Runs | null | undefined, now: number, observed: number | null, rank: Rank | null, silent: ReadonlySet<string> = NONE_SILENT): Record<string, any> | null {
  if (!runs || !Object.keys(runs).length || rank === null) return null;
  const [first, picks] = dayPicks(runs, now, observed, "discharge", silent);
  const ps: Array<number | null> = [];
  const ms: Array<string | null> = [];
  const low: number[] = [];
  picks.forEach((got, k) => {
    const p = got ? rank(got[1], addDays(first, k)) : null;
    ps.push(p !== null ? pyRound(p, 4) : null);
    ms.push(got && p !== null ? modelName(got[0]) : null);
    if (got && p !== null && got[2]) low.push(k);
  });
  if (ps.every((p) => p === null)) return null;
  return { from: first, discharge: ps, model: ms, ...(low.length ? { lowWater: low } : {}) };
}

function extreme(c: Record<string, any>): Record<string, any> {
  if (c.dir === "rise") return c.peak;
  if (c.dir === "fall") return c.trough;
  const up = c.peak.ratio;
  const down = c.trough.ratio;
  if (Math.abs(Math.log(Math.max(up, 1e-9))) >= Math.abs(Math.log(Math.max(down, 1e-9)))) return c.peak;
  return c.trough;
}

/**
 * (T1841) WHAT EACH FORECAST THAT IS NOT PUT ON THE GAUGE'S READING (`PEAK_MODELS` are) SAYS FOR THE HOURS OF THIS CENTRE DAY, from the hour
 * `from` (a Centre wall clock). A run that reuses a stored forecast (never past the Centre's day) compares its new reading with the forecast's
 * flow for its own hour: a river that rises just as forecast is not far from its forecast.
 */
export interface Starts { readonly from: number; readonly flow: Readonly<Record<string, readonly (number | null)[]>> }

export function forecastStarts(runs: Runs | null | undefined, now: number): Starts {
  const wall = centreWall(now), from = Math.floor(wall / HOUR) * HOUR, clocks: number[] = [];
  for (let t = from; dayOf(t) === dayOf(wall); t += HOUR) clocks.push(t);
  const flow: Record<string, Array<number | null>> = {};
  for (const m of Object.keys(runs || {}).sort()) {
    const run = runs![m]!;
    if (!PEAK_MODELS.includes(m) && run.series && !stale(run, now)) flow[m] = basesOf(run.series, clocks);
  }
  return { from, flow };
}

/** (T1841) The models of `starts` that stand far from the gauge's reading now (`FAR_START_RATIO`, either way; under `FAR_FLOOR` all water is the same). */
export function farModels(starts: Starts | undefined, now: number, observed: number | null): string[] {
  if (!starts || observed === null) return [];
  const read = Math.max(observed, FAR_FLOOR);
  return Object.keys(starts.flow).filter((m) => {
    const hoursOf = starts.flow[m]!, v = hoursOf[Math.min(hoursOf.length - 1, Math.max(0, Math.round((centreWall(now) - starts.from) / HOUR)))] ?? null;
    if (v === null) return false;
    const ratio = Math.max(v, FAR_FLOOR) / read;
    return ratio >= FAR_START_RATIO || ratio <= 1 / FAR_START_RATIO;
  });
}

/** (T2117) tomorrow's flow hardly moves from today's in the forecast itself; its rank is this far from the reading's */
const HELD_RATIO = 1.15, OFF_STEP = 0.15;
/**
 * (T2117) THE MODELS OF TOMORROW'S FLOW THAT PUT A RIVER THAT STAYS AS IT IS IN ANOTHER BAND THAN THE READING: the Peace was "Normal" today and "Far higher than
 * normal" tomorrow under "Little change expected", its forecast 1.2 times the reading (`FAR_START_RATIO` is 1.5). `tomorrow`: day 1 of the ranked days ahead.
 */
export function offStepModels(tomorrow: Record<string, any> | null | undefined, rankNow: number | null): string[] {
  const p = tomorrow?.discharge, move = tomorrow?.move;
  if (typeof p !== "number" || typeof move !== "number" || rankNow === null) return [];
  const held = move <= HELD_RATIO && move >= 1 / HELD_RATIO;
  return held && Math.abs(p - rankNow) >= OFF_STEP && standing(p) !== standing(rankNow) ? String(tomorrow!.model).split("+") : [];
}

/** (T1841) A station's change with the mark `far` on it, or off it: on where a model it is made of is one of `far`. */
export function markFar<T extends Record<string, any>>(change: T | null | undefined, far: readonly string[]): T | null {
  if (!change) return null;
  const { far: _was, ...rest } = change;
  return { ...rest, ...(((rest.models ?? []) as string[]).some((m) => far.includes(m)) ? { far: true } : {}) } as unknown as T;
}

/** (T1841) The same for the days ahead (`forecastPercentiles`), each by the models that made ITS flow; a day ranked in level only is not compared. */
export function markDaysFar(ahead: Record<string, any>, far: readonly string[]): Record<string, any> {
  return Object.fromEntries(Object.entries(ahead).map(([n, day]) => {
    const { far: _was, ...rest } = day;
    return [n, { ...rest, ...("discharge" in rest && String(rest.model).split("+").some((m) => far.includes(m)) ? { far: true } : {}) }];
  }));
}

/**
 * (T1866) Do the two flood runs of a change speak against each other, in the days that both reach? Yes where their highest flows stand
 * `APART_RATIO` apart, or their lowest (`daysApart`), or where one expects a big rise and the other a big fall and no big rise.
 */
function runsApart(runs: Record<string, [number, Day[]]>, today: number | null): boolean {
  const ends = Object.fromEntries(Object.entries(runs).map(([m, [base, days]]) => {
    const both = days.filter(([d]) => Object.values(runs).every((r) => r[1].some(([x]) => x === d)));
    return [m, both.length ? { lo: minOf(both.map(([, lo]) => lo)) / base, hi: maxOf(both.map(([, , hi]) => hi)) / base, flow: today ?? base } : null];
  }));
  const flows = (end: "lo" | "hi") => Object.fromEntries(Object.entries(ends).map(([m, e]) => [m, e && e[end] * e.flow]));
  const said = Object.values(ends);
  return daysApart(flows("lo")) || daysApart(flows("hi"))
    || said.some((a) => a !== null && a.hi >= RISE_RATIO && said.some((b) => b !== null && b.lo <= FALL_RATIO && b.hi < RISE_RATIO));
}

/** change.station_change: `[per model, source, summary]`. `high`: the highest flow the gauge read today (`dayHigh`). */
export function stationChange(runs: Runs | null | undefined, now: number, observed: number | null, rank: Rank | null, high: number | null = null): [Record<string, any>, Record<string, any> | null, Record<string, any> | null] {
  const raw = new Map<string, [number, Day[]]>();
  const per: Record<string, any> = {};
  const p0 = todayRank(now, observed, rank);
  for (const model of Object.keys(runs || {}).sort()) {
    const run = runs![model]!;
    const its = modelChange(model, run, now, observed, rank, p0, high);
    if (!its || its.silent || onlyItself(its.got, now)) continue;   // (T2082) the flood model beside a silent one speaks alone
    raw.set(model, its.got);
    per[model] = its.change;
  }
  const chosen = changeSource(raw);
  if (chosen === null) return [per, null, null];
  // (T1932) nor does it tell the change of a gauge that has a flood forecast; its own change goes too: with no joined change the page lists each
  // model's, and "no estimate" would stand over "ELF: rises to about 100% more"
  if (chosen.lowWater && floodHere(runs, now)) {
    const { [LOW_WATER_MODEL]: _elf, ...flood } = per;
    return [flood, null, null];
  }
  const lastDay = chosen.days[chosen.days.length - 1]![0];
  const stops = [...new Set(Object.values(chosen.reach).filter((d) => d < lastDay))].sort();
  const src: Record<string, any> = {
    models: chosen.models, lowWater: chosen.lowWater, reach: chosen.reach,
    ...measure(chosen.days, 1.0, observed && observed > 0 ? observed : null, rank, p0, stops),
  };
  const summary = summaryOf(src);
  const runsOf = Object.fromEntries(chosen.models.map((m) => [m, raw.get(m)!]));
  if (chosen.models.length < 2 || !runsApart(runsOf, observed && observed > 0 ? observed : null)) return [per, src, summary];
  return [per, { ...src, apart: true }, { ...summary, apart: true }];
}

/**
 * A station's change as the index carries it, told by its end farther from today.
 *
 * (T1862) A BIG RISE THAT COMES BEFORE A BIG FALL IS THE NEWS, however deep the fall: a river that floods on Sunday and is almost dry on
 * Thursday was "A big fall expected". The index tells the rise, and `thenFalls` that a big fall comes after it. An app without the word for it
 * still says and paints the rise.
 */
function summaryOf(src: Record<string, any>): Record<string, any> {
  const riseFirst = src.dir === "both" && src.peak.ratio >= RISE_RATIO && src.peak.day < src.trough.day;
  const e = riseFirst ? src.peak : extreme(src);
  const srcDays = src.days as Array<[string, number, number]>;
  return {
    discharge: pyRound(coded(e.ratio), 4), models: src.models, dir: src.dir,
    ratio: e.ratio, day: e.day,
    ...(e.percentile !== undefined ? { percentile: e.percentile } : {}),   // T380: the extreme day's own percentile
    shape: e.back ? "spike" : e.until || e.day === srcDays[srcDays.length - 1]![0] ? "open" : "step",
    ...(e.back ? { back: e.back } : {}),
    ...(src.lowWater ? { lowWater: true } : {}),
    ...(riseFirst ? { thenFalls: true } : {}),
    ends: srcDays[srcDays.length - 1]![0],   // (T1903) the page says "By Monday", never "In the next 10 days", of a forecast that stops on Monday
  };
}
