// T178: THE MODEL SCORE. The worker scores CLEVER vs COFFEE on the run archive skill.ts appends, once a month,
// and REPORTS the verdict (status + the outbox). It never applies it: FLOOD_WEIGHTS (pipeline/gauges/feed/policy.py, generated into
// src/gauges/policy.generated.ts) move only in a reviewed change (owner 2026-11-04) — a weight that moved on its own would change every
// forecast without anyone seeing why.
//
// WHEN AND WHAT (owner 2026-12-23, card q-forecast-1): on the 12th it reads ONE archive month, the one before —
// `runs/<YYYY-MM>.jsonl` plus any of that month's day files / parts still in runs/state.json, concatenated in key order
// (bounded on purpose: CPU, owner 2026-11-04). By the 12th every day a run of that month forecast is over (AHEAD_DAYS),
// and the station files' `daily` record (`recordStart`: this calendar year, plus last December through January) still
// holds them. What each issue day came to is kept, a few KB a month (`skill/<YYYY-MM>.json`), and THE VERDICT IS READ
// OFF ALL THE MONTHS KEPT TOGETHER: the river readings leave the feed at New Year, the kept days do not.
//
// EACH ISSUE DAY COUNTS ONCE: 120 gauges under one storm are one piece of evidence, not 120. A day's cases are averaged
// first; every mean and standard error is over those days. (Days next to each other still share weather, so the error
// bar is still on the narrow side.)
//
// "NO CHANGE" is the forecast to beat: the flow the gauge read on the issue day, held for every day ahead.
import type { Store } from "../io";
import { AHEAD_DAYS, combineDay, FLOOD_MODELS, LOW_WATER_MODEL, OWN_MODEL, type Rank } from "./change";
import { bandFor, percentileOf, recordStart } from "./publish";
import { StationShards } from "./shards";
import { pyFloatRepr, pyRound, pySum, splitlines, truthy } from "./py";
import type { RunsState } from "./skill";
import { ARCHIVE_MONTHS, RUNS_STATE, shiftMonth } from "./skill";
import { addDays, centreWall, dayMs, dayOf, HOUR, instant } from "./time";

// (T557 item 2) policy.py's constants, generated (pipeline.tools.emit.gauge_policy), never typed here.
import { HIGH, LEADS, LOW, MIN_ISSUE_DAYS, MIN_PAIRS } from "./policy.generated";
export { HIGH, LEADS, LOW, MIN_ISSUE_DAYS, MIN_PAIRS };

export type Rec = Record<string, any>;
export interface Case {
  station: string;
  issued: string;
  lead: number;
  day: string;
  obs: number;
  by: Record<string, number>;
}

/** skill.band */
export function band(p: number): "low" | "normal" | "high" {
  return p < LOW ? "low" : p >= HIGH ? "high" : "normal";
}

function issueDay(r: Rec): string | null {
  const t = instant(r.issuedAt);
  return t === null ? null : dayOf(centreWall(t.ms));
}

const pyStrOf = (v: unknown) => (v === null || v === undefined ? "None" : String(v));

/** skill.cases: one per station, issue day and lead, each model's LAST run of that issue day, days over (`< before`)
 * with an observed mean. */
export function cases(records: Rec[], observed: Record<string, Record<string, number>>, before: string): Case[] {
  const last = new Map<string, { st: string; d0: string; m: string; r: Rec }>();
  for (const r of records) {
    const d0 = issueDay(r);
    if (d0 === null || r.scale === null || r.scale === undefined) continue;
    const k = `${r.station}\u0000${d0}\u0000${r.model}`;
    const had = last.get(k);
    if (!had || pyStrOf(r.issuedAt) > pyStrOf(had.r.issuedAt)) last.set(k, { st: String(r.station), d0, m: String(r.model), r });
  }
  const grouped = new Map<string, { st: string; d0: string; runs: Map<string, Rec> }>();
  for (const { st, d0, m, r } of last.values()) {
    const g = `${st}\u0000${d0}`;
    let e = grouped.get(g);
    if (!e) grouped.set(g, (e = { st, d0, runs: new Map() }));
    e.runs.set(m, r);
  }
  const keys = [...grouped.values()].sort((a, b) => (a.st < b.st ? -1 : a.st > b.st ? 1 : a.d0 < b.d0 ? -1 : a.d0 > b.d0 ? 1 : 0));
  const out: Case[] = [];
  for (const { st, d0, runs } of keys) {
    for (let lead = 1; lead <= AHEAD_DAYS; lead++) {
      const day = addDays(d0, lead);
      const obs = (observed[st] || {})[day];
      if (day >= before || obs === null || obs === undefined || obs <= 0) continue;
      const by: Record<string, number> = {};
      for (const [m, r] of runs) {
        const v = (r.days || {})[day];
        if (v !== undefined && v !== null && v > 0) by[m] = v * r.scale;
      }
      if (Object.keys(by).length) out.push({ station: st, issued: d0, lead, day, obs, by });
    }
  }
  return out;
}

type Pair = [number, number, number | null, number | null];

/** skill._stats: `pairs` of (forecast, observed, forecast percentile, observed percentile). */
export function stats(pairs: Pair[]): Record<string, number> {
  if (!pairs.length) return { n: 0 };
  const e = pairs.map(([f, o]) => Math.log2(f / o));
  const ranked = pairs.filter(([, , pf, po]) => pf !== null && po !== null).map(([, , pf, po]) => [pf!, po!] as [number, number]);
  return {
    n: pairs.length,
    bias: pyRound(pySum(e) / e.length, 3),
    mae: pyRound(pySum(e.map(Math.abs)) / e.length, 3),
    ...(ranked.length
      ? {
          pmae: pyRound(pySum(ranked.map(([a, b]) => Math.abs(a - b))) / ranked.length, 3),
          hit: pyRound(ranked.filter(([a, b]) => band(a) === band(b)).length / ranked.length, 3),
          nr: ranked.length,
        }
      : {}),
  };
}

/** skill.score: per lead day, each model on every case it answered (`own`), and on the cases both flood models
 * answered (`paired`) CLEVER, COFFEE, their combination and the head-to-head difference. */
export function score(found: Case[], rankFor: (st: string) => Rank | null, leads: readonly number[] = LEADS): Record<string, any> {
  const table: Record<string, any> = {};
  const [c0, c1] = FLOOD_MODELS;
  for (const lead of leads) {
    const at = found.filter((c) => c.lead === lead);
    if (!at.length) continue;
    const row = (c: Case, f: number): Pair => {
      const rank = rankFor(c.station);
      return [f, c.obs, rank ? rank(f, c.day) : null, rank ? rank(c.obs, c.day) : null];
    };
    const own: Record<string, any> = {};
    for (const m of [...FLOOD_MODELS, LOW_WATER_MODEL]) own[m] = stats(at.filter((c) => m in c.by).map((c) => row(c, c.by[m]!)));
    const both = at.filter((c) => FLOOD_MODELS.every((m) => m in c.by));
    const paired: Record<string, any> = {};
    for (const m of FLOOD_MODELS) paired[m] = stats(both.map((c) => row(c, c.by[m]!)));
    paired.combined = stats(both.map((c) => row(c, combineDay(c.by)![1])));
    if (both.some((c) => LOW_WATER_MODEL in c.by))
      paired[LOW_WATER_MODEL] = stats(both.filter((c) => LOW_WATER_MODEL in c.by).map((c) => row(c, c.by[LOW_WATER_MODEL]!)));
    const diffs = both.map((c) => Math.abs(Math.log2(c.by[c0]! / c.obs)) - Math.abs(Math.log2(c.by[c1]! / c.obs)));
    if (diffs.length >= 2) {
      const mean = pySum(diffs) / diffs.length;
      const sd = Math.sqrt(pySum(diffs.map((x) => (x - mean) ** 2)) / (diffs.length - 1));
      paired.difference = { n: diffs.length, mean: pyRound(mean, 3), se: pyRound(sd / Math.sqrt(diffs.length), 3) };
    }
    table[String(lead)] = {
      own, paired,
      stations: new Set(at.map((c) => c.station)).size,
      pairedStations: new Set(both.map((c) => c.station)).size,
      issueDays: new Set(at.map((c) => c.issued)).size,
    };
  }
  return table;
}

/** skill.verdict (T177's rule) for one lead day's row: too few → equal; within 2 SE → equal; else inverse error. */
export function verdict(row: Record<string, any>): { weights: Record<string, number>; why: string } {
  const [c, f] = FLOOD_MODELS;
  const equal = { [c]: 1.0, [f]: 1.0 };
  const d = (row.paired || {}).difference;
  const n: number = (d || {}).n ?? 0;
  const days: number = row.issueDays ?? 0;
  if (n < MIN_PAIRS || days < MIN_ISSUE_DAYS)
    return { weights: equal, why: `too few: ${n} paired cases over ${days} issue day(s) (needs ${MIN_PAIRS} over ${MIN_ISSUE_DAYS})` };
  if (Math.abs(d.mean) <= 2 * d.se) return { weights: equal, why: `neither better: difference ${pyFloatRepr(d.mean)} within 2 x ${pyFloatRepr(d.se)}` };
  const inv: Record<string, number> = { [c]: 1.0 / Math.max(row.paired[c].mae, 1e-6), [f]: 1.0 / Math.max(row.paired[f].mae, 1e-6) };
  const top = Math.max(...Object.values(inv));
  const weights: Record<string, number> = {};
  for (const [m, v] of Object.entries(inv)) weights[m] = pyRound(v / top, 2);
  return { weights, why: `${d.mean < 0 ? c : f} better: difference ${pyFloatRepr(d.mean)}, se ${pyFloatRepr(d.se)}` };
}

/** skill.feed_observed for the stations asked: `{station: {day: discharge daily mean}}` from each station file's `daily`, read out of
 *  its shard (T1337; the per-station objects are gone, so reading those compared nothing). A shard that is missing throws. */
export async function feedObserved(feed: Store, stations: Iterable<string>): Promise<Record<string, Record<string, number>>> {
  const out: Record<string, Record<string, number>> = {};
  const shards = new StationShards(feed);
  for (const st of [...new Set(stations)].sort()) {
    const text = await shards.station(st);
    let rows: unknown;
    try {
      rows = JSON.parse(text ?? "null")?.daily;
    } catch {
      continue;
    }
    const got: Record<string, number> = {};
    for (const r of Array.isArray(rows) ? rows : []) if (Array.isArray(r) && r.length >= 3 && r[2] !== null && r[2] !== undefined) got[String(r[0])] = Number(r[2]);
    if (Object.keys(got).length) out[st] = got;
  }
  return out;
}

/** skill.clim_ranks: a station's day-ranking against its discharge envelope (the publisher's rankDay). */
export function climRanks(clim: Record<string, any> | null): (st: string) => Rank | null {
  const stations = (clim || {}).stations || {};
  return (st) => {
    const env = (stations[st] || {}).discharge;
    if (!truthy(env)) return null;
    return (v, d) => percentileOf(v, bandFor(env, dayMs(d)! + 12 * HOUR));
  };
}

/** One archive month's records, as Python's `read_runs` would read the concatenated month file: `runs/<month>.jsonl`,
 * then that month's day files and parts still listed in runs/state.json, in key order. A torn line is skipped. */
export async function readMonth(priv: Store, month: string): Promise<{ records: Rec[]; objects: number }> {
  let state: Partial<RunsState> = {};
  try {
    state = JSON.parse((await priv.get(RUNS_STATE)) ?? "{}") ?? {};
  } catch {
    state = {};
  }
  const inMonth = (k: string) => k.startsWith(`runs/${month}/`);
  const keys = [`runs/${month}.jsonl`, ...[...(state.days ?? []), ...(state.parts ?? [])].filter(inMonth)].sort();
  const records: Rec[] = [];
  let objects = 0;
  for (const k of [...new Set(keys)]) {
    const text = await priv.get(k);
    if (text === null) continue;
    objects++;
    for (const line of splitlines(text)) {
      try {
        records.push(JSON.parse(line));
      } catch {
        /* torn */
      }
    }
  }
  return { records, objects };
}

/** One issue day at one lead, averaged over its gauges. Errors are absolute log2 (1 = off by a factor of two); a `hit` is
 * the share in the low / normal / high band that came (null: no gauge of the day has a record to rank against). */
export interface DayScore {
  /** where CLEVER and COFFEE both forecast the day: gauges, each one's error, and CLEVER's less COFFEE's */
  models?: { n: number; err: Record<string, number>; diff: number };
  /** the forecast as the feed joins it, against no change: gauges, errors, the forecast's less no change's, hits */
  same?: { n: number; forecast: number; noChange: number; diff: number; forecastHit: number | null; noChangeHit: number | null };
}
/** (T2175) Our own forecast against one rival on the same gauges of one issue day. Counted over the days that came HIGH, and those told high: what came high and was
 *  told so (`caught`), and what was told high and did not come (`false`). */
export interface Versus {
  n: number; own: number; rival: number;
  /** of `nr` gauges with a record: the right one of low, normal and high */
  nr: number; ownRight: number; rivalRight: number;
  high: number; ownCaught: number; rivalCaught: number; ownFalse: number; rivalFalse: number;
}
export const NO_CHANGE = "no change";
/** `{lead: {issue day: {rival: Versus}}}` */
export type OwnScores = Record<string, Record<string, Record<string, Versus>>>;

/** Our own forecast against each of the Centre's and against no change, case by case. `read`: the reading when ours was archived, so "no change" knows no later water. `all`: every model's cases. No part of the blend's score above reads it. */
export function ownScores(all: Case[], { read, late }: ReturnType<typeof readings>, rankFor: (st: string) => Rank | null, leads: readonly number[] = LEADS): OwnScores {
  const out: OwnScores = {};
  const isLate = (c: Case, m: string) => late.has(`${caseKey(c.station, c.issued)}\u0000${m}`);
  const sums = new Map<Versus, { own: number[]; rival: number[] }>();
  for (const c of all) {
    const own = c.by[OWN_MODEL];
    if (own === undefined || !leads.includes(c.lead) || isLate(c, OWN_MODEL)) continue;
    const held = read.get(caseKey(c.station, c.issued)), rank = rankFor(c.station);
    const rivals: [string, number][] = Object.entries(c.by).filter(([m]) => m !== OWN_MODEL && !isLate(c, m));
    if (held !== undefined) rivals.push([NO_CHANGE, held]);
    for (const [m, f] of rivals) {
      const v = ((out[String(c.lead)] ??= {})[c.issued] ??= {})[m] ??= { n: 0, own: 0, rival: 0, nr: 0, ownRight: 0, rivalRight: 0, high: 0, ownCaught: 0, rivalCaught: 0, ownFalse: 0, rivalFalse: 0 };
      let s = sums.get(v);
      if (!s) sums.set(v, (s = { own: [], rival: [] }));
      s.own.push(Math.abs(Math.log2(own / c.obs)));
      s.rival.push(Math.abs(Math.log2(f / c.obs)));
      v.n++;
      const p = rank ? [own, f, c.obs].map((x) => rank(x, c.day)) : [null];
      if (p.some((x) => x === null)) continue;
      const [a, b, came] = p.map((x) => band(x!));
      v.nr++;
      if (a === came) v.ownRight++;
      if (b === came) v.rivalRight++;
      if (came === "high") { v.high++; if (a === "high") v.ownCaught++; if (b === "high") v.rivalCaught++; }
      else { if (a === "high") v.ownFalse++; if (b === "high") v.rivalFalse++; }
    }
  }
  for (const [v, s] of sums) { v.own = pyRound(mean(s.own), 6); v.rival = pyRound(mean(s.rival), 6); }
  return out;
}

export interface OwnLead { issueDays: number; n: number; own: number; rival: number; ownRight: number | null; rivalRight: number | null; high: number; ownCaught: number; rivalCaught: number; ownFalse: number; rivalFalse: number;
  difference: { mean: number; se: number } | null; why: string }

/** Every kept month of `ownScores` together: `{lead: {rival: OwnLead}}`. Each issue day counts once in the errors; high water is counted case by case. */
export function poolOwn(months: readonly OwnScores[], leads: readonly number[] = LEADS): Record<string, Record<string, OwnLead>> {
  const out: Record<string, Record<string, OwnLead>> = {};
  for (const lead of leads) {
    const by = new Map<string, Map<string, Versus>>();   // rival → issue day; a day in two months is joined, never counted twice
    for (const m of months)
      for (const [d0, rivals] of Object.entries(m[String(lead)] ?? {}))
        for (const [rival, v] of Object.entries(rivals)) {
          const days = by.get(rival) ?? by.set(rival, new Map()).get(rival)!, had = days.get(d0);
          if (!had) { days.set(d0, v); continue; }
          const sum = Object.fromEntries(Object.keys(v).map((k) => [k, had[k as keyof Versus] + v[k as keyof Versus]])) as unknown as Versus;
          for (const k of ["own", "rival"] as const) sum[k] = (had[k] * had.n + v[k] * v.n) / sum.n;
          days.set(d0, sum);
        }
    for (const [rival, days] of by) {
      const v = [...days.values()], total = (k: keyof Versus) => v.reduce((a, x) => a + x[k], 0), nr = total("nr"), n = total("n");
      const difference = overDays(v.map((x) => x.own - x.rival));
      (out[String(lead)] ??= {})[rival] = {
        issueDays: v.length, n, own: pyRound(mean(v.map((x) => x.own)), 3), rival: pyRound(mean(v.map((x) => x.rival)), 3),
        ownRight: nr ? pyRound(total("ownRight") / nr, 3) : null, rivalRight: nr ? pyRound(total("rivalRight") / nr, 3) : null,
        high: total("high"), ownCaught: total("ownCaught"), rivalCaught: total("rivalCaught"), ownFalse: total("ownFalse"), rivalFalse: total("rivalFalse"), difference,
        why: v.length < MIN_ISSUE_DAYS || !difference ? `too few days to say (${v.length}, needs ${MIN_ISSUE_DAYS})` : n < MIN_PAIRS ? `too few forecasts to say (${n}, needs ${MIN_PAIRS})`
          : Math.abs(difference.mean) <= 2 * difference.se ? "no clear difference" : difference.mean < 0 ? `${OWN_MODEL} is better` : `${OWN_MODEL} IS WORSE`,
      };
    }
  }
  return out;
}

/** `{lead: {issue day: DayScore}}` */
export type DayScores = Record<string, Record<string, DayScore>>;
/** `skill/<YYYY-MM>.json` */
export interface MonthScores { v: 1; month: string; at: string; before: string; runs: number; cases: number; stations: number; days: DayScores; /** (T2175) absent: our own forecast had no run that month */ own?: OwnScores }
export const monthKey = (month: string) => `skill/${month}.json`;

const mean = (xs: number[]) => pySum(xs) / xs.length;
const caseKey = (st: string, d0: string) => `${st}\u0000${d0}`;

/** `read`: `{station + issue day: flow}`, the gauge's reading beside the day's last archived run. `late`: the runs
 * (station + issue day + model) first seen on a LATER day. Their reading, and COFFEE's scale off it, know more than the
 * forecast did, so they are in neither comparison. */
export function readings(records: Rec[]): { read: Map<string, number>; late: Set<string> } {
  const got = new Map<string, { at: number; v: number }>(), late = new Set<string>();
  for (const r of records) {
    const d0 = issueDay(r), t = instant(r.at);
    if (d0 === null || t === null) continue;
    const k = caseKey(String(r.station), d0), had = got.get(k);
    if (dayOf(centreWall(t.ms)) !== d0) late.add(`${k}\u0000${r.model}`);
    else if (r.observed > 0 && (!had || t.ms > had.at)) got.set(k, { at: t.ms, v: r.observed });
  }
  return { read: new Map([...got].map(([k, e]) => [k, e.v])), late };
}

/** What each issue day came to, per lead. */
export function dayScores(all: Case[], { read, late }: ReturnType<typeof readings>, rankFor: (st: string) => Rank | null, leads: readonly number[] = LEADS): DayScores {
  const [c0, c1] = FLOOD_MODELS;
  const err = (f: number, c: Case) => Math.abs(Math.log2(f / c.obs));
  const found = all.map((c) => ({ ...c, by: Object.fromEntries(Object.entries(c.by).filter(([m]) => !late.has(`${caseKey(c.station, c.issued)}\u0000${m}`))) })).filter((c) => Object.keys(c.by).length);
  const flooded = new Set(all.filter((c) => c0 in c.by || c1 in c.by).map((c) => `${c.station} ${c.lead}`));
  const out: DayScores = {};
  for (const lead of leads) {
    const byDay = new Map<string, Case[]>();
    for (const c of found) if (c.lead === lead) byDay.set(c.issued, [...(byDay.get(c.issued) ?? []), c]);
    for (const [d0, at] of [...byDay].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const day: DayScore = {};
      const both = at.filter((c) => c0 in c.by && c1 in c.by);
      if (both.length) {
        const e: Record<string, number> = {};
        for (const m of [c0, c1]) e[m] = pyRound(mean(both.map((c) => err(c.by[m]!, c))), 6);
        e.combined = pyRound(mean(both.map((c) => err(combineDay(c.by)![1], c))), 6);
        day.models = { n: both.length, err: e, diff: pyRound(mean(both.map((c) => err(c.by[c0]!, c) - err(c.by[c1]!, c))), 6) };
      }
      // ELF alone on a day the flood models did not issue is not what the feed showed: their last run still stood
      const shown = at.filter((c) => read.has(caseKey(c.station, d0)) && (c0 in c.by || c1 in c.by || !flooded.has(`${c.station} ${lead}`)))
        .map((c) => ({ c, f: combineDay(c.by)![1], s: read.get(caseKey(c.station, d0))! }));
      if (shown.length) {
        const ranked = shown.flatMap(({ c, f, s }) => {
          const rank = rankFor(c.station);
          const p = rank ? [f, s, c.obs].map((v) => rank(v, c.day)) : [null];
          return p.some((x) => x === null) ? [] : [p.map((x) => band(x!))];
        });
        const hit = (i: number) => (ranked.length ? pyRound(ranked.filter((b) => b[i] === b[2]).length / ranked.length, 6) : null);
        day.same = {
          n: shown.length, forecast: pyRound(mean(shown.map(({ c, f }) => err(f, c))), 6), noChange: pyRound(mean(shown.map(({ c, s }) => err(s, c))), 6),
          diff: pyRound(mean(shown.map(({ c, f, s }) => err(f, c) - err(s, c))), 6), forecastHit: hit(0), noChangeHit: hit(1),
        };
      }
      if (day.models || day.same) (out[String(lead)] ??= {})[d0] = day;
    }
  }
  return out;
}

/** The mean of the days and its standard error, each day once. */
function overDays(xs: number[]): { mean: number; se: number } | null {
  if (xs.length < 2) return null;
  const m = mean(xs);
  return { mean: pyRound(m, 3), se: pyRound(Math.sqrt(pySum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1) / xs.length), 3) };
}

export interface LeadScore {
  /** CLEVER against COFFEE, in `verdict`'s shape; absent where the two never forecast the same day */
  models?: { issueDays: number; paired: Record<string, any> };
  same?: { issueDays: number; n: number; forecast: number; noChange: number; forecastHit: number | null; noChangeHit: number | null; difference: { mean: number; se: number } | null; why: string };
}

/** `a` and `b`, two parts of one issue day, as one: each figure weighed by its gauges. */
function joined<T extends { n: number }>(a: T, b: T): T {
  const w = (x: any, y: any): any => (x === null ? y : y === null ? x : typeof x === "number" ? (x * a.n + y * b.n) / (a.n + b.n) : Object.fromEntries(Object.keys(x).map((k) => [k, w(x[k], y[k])])));
  return { ...w(a, b), n: a.n + b.n };
}

/** One lead's issue days over every month, oldest first. A run issued on the 31st and first seen on the 1st is archived in
 * the next month, so one day can be in two: it is joined, never counted twice. */
function daysOf(months: readonly DayScores[], lead: number): DayScore[] {
  const out = new Map<string, DayScore>();
  for (const m of months)
    for (const [d0, d] of Object.entries(m[String(lead)] ?? {})) {
      const had = out.get(d0);
      const models = had?.models && d.models ? joined(had.models, d.models) : had?.models ?? d.models;
      const same = had?.same && d.same ? joined(had.same, d.same) : had?.same ?? d.same;
      out.set(d0, { ...(models ? { models } : {}), ...(same ? { same } : {}) });
    }
  return [...out.values()];
}

/** Every kept day of every month, added together, per lead. */
export function pool(months: readonly DayScores[], leads: readonly number[] = LEADS): Record<string, LeadScore> {
  const out: Record<string, LeadScore> = {};
  for (const lead of leads) {
    const days = daysOf(months, lead);
    const row: LeadScore = {};
    const models = days.flatMap((d) => (d.models ? [d.models] : []));
    if (models.length) {
      const paired: Record<string, any> = {};
      for (const m of [...FLOOD_MODELS, "combined"]) paired[m] = { mae: pyRound(mean(models.map((d) => d.err[m]!)), 3) };
      const d = overDays(models.map((x) => x.diff));
      if (d) paired.difference = { n: models.reduce((a, x) => a + x.n, 0), ...d };
      row.models = { issueDays: models.length, paired };
    }
    const same = days.flatMap((d) => (d.same ? [d.same] : []));
    if (same.length) {
      const hits = same.filter((d) => d.forecastHit !== null && d.noChangeHit !== null);
      const n = same.reduce((a, x) => a + x.n, 0), difference = overDays(same.map((d) => d.diff));
      row.same = {
        issueDays: same.length, n, forecast: pyRound(mean(same.map((d) => d.forecast)), 3), noChange: pyRound(mean(same.map((d) => d.noChange)), 3),
        forecastHit: hits.length ? pyRound(mean(hits.map((d) => d.forecastHit!)), 3) : null, noChangeHit: hits.length ? pyRound(mean(hits.map((d) => d.noChangeHit!)), 3) : null,
        difference,
        why: same.length < MIN_ISSUE_DAYS || !difference ? `too few days to say (${same.length}, needs ${MIN_ISSUE_DAYS})`
          : n < MIN_PAIRS ? `too few forecasts to say (${n}, needs ${MIN_PAIRS})`
          : Math.abs(difference.mean) <= 2 * difference.se ? "no clear difference" : difference.mean < 0 ? "the forecast is better" : "no change is better",
      };
    }
    if (row.models || row.same) out[String(lead)] = row;
  }
  return out;
}

/** The month before `month` ("YYYY-MM"). */
export const prevMonth = (month: string): string => shiftMonth(month, -1);

export interface SkillReport {
  at: string;
  /** the archive month scored */
  month: string;
  /** cases are days strictly before this Centre day */
  before: string;
  runs: number;
  objects: number;
  stations: number;
  cases: number;
  /** this month alone, every case counted (each model on its own cases, and side by side) */
  table: Record<string, any>;
  /** the months added together, oldest first, and what they come to with each issue day counted once */
  months: string[];
  pooled: Record<string, LeadScore>;
  /** (T2175) our own forecast against each rival, per lead; absent: no run of it is archived */
  own?: Record<string, Record<string, OwnLead>>;
  /** per lead, off `pooled`; only leads both flood models reach */
  verdict: Record<string, { weights: Record<string, number>; why: string }>;
  /** the weights the feed ships now (change.FLOOD_WEIGHTS) and whether any lead's verdict differs from them */
  current: Record<string, number>;
  differs: boolean;
}

/** THE MONTHLY JOB: score the archive month before `now`'s Centre month. Reads one month of runs and the kept months
 * (private), the scored stations' files and clim.json (published); writes that month's kept days and nothing else — the
 * caller records and reports. */
export async function runSkill(a: { feed: Store; priv: Store; now: Date; month?: string; weights: Record<string, number> }): Promise<SkillReport> {
  const today = dayOf(centreWall(a.now.getTime()));
  const month = a.month ?? prevMonth(today.slice(0, 7));
  // a month the feed's river record no longer covers would be scored on its last days only, and kept as if whole
  if (recordStart(today) > `${month}-01`) throw new Error(`the feed holds river readings from ${recordStart(today)} on: ${month} can no longer be scored`);
  const { records: every, objects } = await readMonth(a.priv, month);
  // (T2175) our own runs are in the archive too. The Centre's score is made without them, as it always was
  const records = every.filter((r) => r.model !== OWN_MODEL), ours = every.length > records.length;
  const scored = new Set(every.filter((r) => r.scale !== null && r.scale !== undefined && r.station).map((r) => String(r.station)));
  const theirs = new Set(records.filter((r) => r.scale !== null && r.scale !== undefined && r.station).map((r) => String(r.station)));
  const observed = await feedObserved(a.feed, scored);
  // (T1699) nothing to compare with is a failed job, never "every verdict matches"
  if (scored.size && !Object.keys(observed).length) throw new Error(`the ${month} score has ${records.length} archived runs at ${scored.size} stations and not one observed day to compare them with`);
  const c = JSON.parse((await a.feed.get("clim.json")) ?? "null");
  if (!c?.stations) throw new Error(`the ${month} score has no clim.json to rank flows against`); // kept, a month without hits would stay so
  // keep only the scored stations' envelopes (the parse is the cost; the rest is dropped at once)
  const clim = { stations: Object.fromEntries([...scored].filter((s) => c.stations[s]).map((s) => [s, { discharge: c.stations[s].discharge }])) };
  const found = cases(records, observed, today);
  if (!found.length) throw new Error(`the ${month} score has ${records.length} archived runs and not one forecast day to compare with the river`);
  const rankFor = climRanks(clim);
  const at = a.now.toISOString();
  const kept: MonthScores = { v: 1, month, at, before: today, runs: records.length, cases: found.length, stations: theirs.size, days: dayScores(found, readings(records), rankFor),
    ...(ours ? { own: ownScores(cases(every, observed, today), { read: readings(every.filter((r) => r.model === OWN_MODEL)).read, late: readings(every).late }, rankFor) } : {}) };
  const all: MonthScores[] = [];
  for (let n = ARCHIVE_MONTHS - 1; n >= 1; n--) {
    const text = await a.priv.get(monthKey(shiftMonth(month, -n)));
    if (text !== null) all.push(JSON.parse(text)); // a kept month that does not parse fails the job
  }
  await a.priv.put(monthKey(month), JSON.stringify(kept), { contentType: "application/json" });
  all.push(kept);
  const pooled = pool(all.map((m) => m.days));
  const v: SkillReport["verdict"] = {};
  for (const [lead, row] of Object.entries(pooled)) if (row.models) v[lead] = verdict(row.models);
  const differs = Object.values(v).some((x) => Object.entries(x.weights).some(([m, w]) => w !== a.weights[m]));
  return { at, month, before: today, runs: records.length, objects, stations: theirs.size, cases: found.length, table: score(found, rankFor), months: all.map((m) => m.month), pooled,
    ...(all.some((m) => m.own) ? { own: poolOwn(all.flatMap((m) => (m.own ? [m.own] : []))) } : {}), verdict: v, current: { ...a.weights }, differs };
}

const pct = (x: number | null) => (x === null ? "?" : `${Math.round(x * 100)} %`);
const ahead = (lead: string) => `${lead} day${lead === "1" ? "" : "s"} ahead`;

/** The report in plain words (the email / webhook text). */
export function skillText(s: SkillReport): string {
  const lines = [`Forecast scores for ${s.month}: ${s.cases} forecasts compared with the river, at ${s.stations} gauges.`,
    `Below, every month kept so far counts (${s.months.join(", ")}), and each day a forecast was issued counts once.`, ""];
  lines.push("Is the forecast better than saying the river stays as it is? (right = the right one of low, normal and high)");
  for (const [lead, { same: d }] of Object.entries(s.pooled))
    if (d) lines.push(`${ahead(lead)}: ${d.why}. Forecast right ${pct(d.forecastHit)}, no change right ${pct(d.noChangeHit)}, over ${d.issueDays} days.`);
  lines.push("", "CLEVER or COFFEE?");
  for (const [lead, v] of Object.entries(s.verdict)) lines.push(`${ahead(lead)}: ${v.why} → CLEVER ${v.weights.CLEVER}, COFFEE ${v.weights.COFFEE}`);
  if (!Object.keys(s.verdict).length) lines.push("No day that both forecast.");
  if (s.own) {
    lines.push("", `Our own forecast, ${OWN_MODEL}, on the same gauges and days as each of the others (COFFEE tells a day's highest hour, so a day's mean flatters ${OWN_MODEL} against it):`);
    for (const [lead, rivals] of Object.entries(s.own))
      for (const [m, d] of Object.entries(rivals))
        lines.push(`${ahead(lead)}, against ${m}: ${d.why}. Right ${pct(d.ownRight)} against ${pct(d.rivalRight)}, over ${d.issueDays} days. Above normal (the top quarter of its record) came ${d.high} times: caught ${d.ownCaught} against ${d.rivalCaught}, false ${d.ownFalse} against ${d.rivalFalse}.`);
  }
  lines.push("", `The feed ships CLEVER ${s.current.CLEVER}, COFFEE ${s.current.COFFEE}.`);
  lines.push(
    s.differs
      ? "A verdict differs from the shipped weights. Nothing changes by itself: to apply, edit FLOOD_WEIGHTS in pipeline/gauges/feed/policy.py and run python -m pipeline.tools.emit.gauge_policy (T178, T557), with this table in decisions.md, then deploy the worker."
      : "No verdict asks for other weights: nothing to do.",
  );
  lines.push("", "The full table: GET /status.json (skill).");
  return lines.join("\n");
}
