// T1790: the worker answers as the Python gauge program did. That program (pipeline/gauges/feed/publish.py, change.py,
// forecast.py, skill.py: the spec this worker was ported from) is retired; every call its own suite made of its pure
// functions was saved with the answer first (fixtures/gauges-saved-answers.json), and the worker is asked the same here.
// The whole run on the recording is gauges.golden.test.ts. A deliberate change of a rule edits the answers it changes.
// Mutation pins: `<` for `<=` at p10 in `percentileOf`, RISE_RATIO 2 -> 2.5, dropping the holiday walk in `nextIssueDay`,
// `DAY_COVER` 0.75 -> 0.5 and dropping the `- 0.5` centre offset in `bandFor` each fail here.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { firstDiff } from "../parity/gauges/node";
import * as C from "../src/gauges/change";
import * as F from "../src/gauges/forecast";
import { listedStations, rosterDrift, stationsToAsk } from "../src/gauges/liveness";
import * as P from "../src/gauges/publish";
import * as S from "../src/gauges/score";
import { runRecord } from "../src/gauges/skill";
import { instant, zoned } from "../src/gauges/time";
import { readingCurrent } from "../../../packages/core/src/freshness";

type Call = { args: any; out?: unknown; raises?: string };
const SAVED = JSON.parse(readFileSync(new URL("./fixtures/gauges-saved-answers.json", import.meta.url), "utf-8")) as { shared: unknown[]; calls: Record<string, Call[]> };

/** An entry of the file with its own `$ref`, if any, followed. */
const deref = (x: any): any => (x !== null && typeof x === "object" && "$ref" in x ? deref(SAVED.shared[x.$ref]) : x);

/** An aware stamp is epoch ms; a naive one is a wall clock, ms as if UTC (time.ts). */
const ms = (s: string) => Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(s) ? s : `${s}Z`);

/** The saved spelling as the worker's own values. */
function read(x: any): any {
  if (x === null || typeof x !== "object") return x;
  if (Array.isArray(x)) return x.map(read);
  if ("$ref" in x) return read(SAVED.shared[x.$ref]);
  if ("$dt" in x) return ms(x.$dt);
  if ("$date" in x) return x.$date;
  if ("$set" in x) return new Set(read(x.$set));
  if ("$rank" in x) {
    const asked = read(x.$rank) as Array<[number, string, number | null]>;
    return (v: number, day: string) => {
      const hit = asked.find(([w, d]) => d === day && Math.abs(w - v) <= 1e-12 * Math.max(Math.abs(w), Math.abs(v)));
      if (!hit) throw new Error(`the saved ranking was never asked for ${v} on ${day}`);
      return hit[2];
    };
  }
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, read(v)]));
}
/** The worker's Maps and Sets as plain JSON, to compare. */
function plain(x: any): any {
  if (x instanceof Map) return Object.fromEntries([...x].map(([k, v]) => [k, plain(v)]));
  if (x instanceof Set) return [...x].sort();
  if (Array.isArray(x)) return x.map(plain);
  if (x !== null && typeof x === "object") return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, plain(v)]));
  return x ?? null;
}
const map = (o: Record<string, any>) => new Map(Object.entries(o));

const ASK: Record<string, (a: Record<string, any>) => unknown> = {
  "change.base_of": (a) => C.baseOf(a.series, a.now_local, a.key),
  "change.bc_holidays": (a) => C.bcHolidays(a.y),
  "change.change_source": (a) => C.changeSource(map(a.runs)),
  "change.coded": (a) => C.coded(a.ratio),
  "change.combine_day": (a) => C.combineDay(a.values),
  "change.daily_extremes": (a) => C.dailyExtremes(a.series, a.start, a.last),
  "change.day_means": (a) => C.dayMeans(a.series, a.key),
  "change.day_moves": (a) => C.dayMoves(a.runs, a.now, a.observed),
  "change.day_picks": (a) => C.dayPicks(a.runs, a.now, a.observed, a.quantity),
  "change.due_by": (a) => C.dueBy(a.issued_at),
  "change.forecast_days": (a) => C.forecastDays(a.runs, a.now, a.observed, a.rank),
  "change.gauge_scale": (a) => C.gaugeScale(a.model, a.run, a.now, a.observed, a.quantity),
  "change.model_name": (a) => C.modelName(a.models),
  "change.next_issue_day": (a) => C.nextIssueDay(a.d),
  // the worker has no `run_change`: one model's change is `stationChange`'s own entry for it
  "change.run_change": (a) => C.stationChange({ [a.run.model]: a.run }, a.now, a.observed, a.rank)[0][a.run.model] ?? null,
  "change.run_days": (a) => C.runDays(a.run, a.now),
  "change.stale": (a) => C.stale(a.run, a.now),
  "change.station_change": (a) => C.stationChange(a.runs, a.now, a.observed, a.rank),
  "forecast._issued": (a) => F.issued(a.v),
  "forecast._num": (a) => F.num(a.v),
  "forecast.ahead_of_issue": (a) => F.aheadOfIssue(a.run),
  "forecast.instant": (a) => instant(a.at)?.ms ?? null,
  "forecast.parse_series": (a) => F.parseSeries(a.text, a.model),
  "forecast.plan_series": (a) => F.planSeries(a.summary, a.stations ?? null, a.keep ?? null, a.now ?? null),
  "forecast.settle": (a) => F.settle(a.run),
  "forecast.step_day": (a) => C.stepDay(a.series, a.at),
  "forecast.summary_from_series": (a) => F.summaryFromSeries(a.run),
  "forecast.zoned": (a) => zoned(a.at),
  "liveness.listed_stations": (a) => listedStations(a.text),
  "liveness.roster_drift": (a) => rosterDrift(a.roster, a.listed),
  "liveness.stations_to_ask": (a) => stationsToAsk(a.roster, a.listed),
  "publish._parse_hourly": (a) => P.parseHourly(a.station, a.text),
  "publish.age_gate": (a) => P.ageGate(a.entry, a.now),
  "publish.band_for": (a) => P.bandFor(a.bands, a.when),
  "publish.daily_gaps": (a) => P.dailyGaps(a.rows, a.today),
  "publish.daily_means": (a) => P.dailyMeans(a.text),
  "publish.day_runs": (a) => P.dayRuns(a.days),
  "publish.forecast_percentiles": (a) => P.forecastPercentiles(a.runs, a.envelopes, a.now, a.observed ?? null),
  "publish.level_on_rating": (a) => P.levelOnRating(a.rating, a.discharge, a.level, a.pad),
  "publish.live_quantities": (a) => P.liveQuantities(a.discharge, a.level, a.level_off_datum),
  "publish.maintenance_notices": (a) => P.maintenanceNotices({ ...a, checkError: a.check_error } as any),
  "publish.merge_daily": (a) => P.mergeDaily(a.previous, map(a.fresh) as any, a.year, a.month),
  "publish.never_seen": (a) => P.neverSeen(a.latest),
  "publish.newest_forecast_issue": (a) => P.newestForecastIssue(a.forecast),
  "publish.pentad_of": (a) => P.pentadOf(a.when),
  "publish.percentile_of": (a) => P.percentileOf(a.value, a.band),
  "publish.reading_current": (a) => readingCurrent(a.observed_at, a.now),
  "publish.roster_action": (a) => P.rosterAction(a.roster),
  "publish.shown_parameter": (a) => P.shownParameter(a.envelope, a.discharge, a.level),
  "publish.temperature_band": (a) => P.temperatureBand(a.celsius),
  "publish.temperature_envelope": (a) => P.temperatureEnvelope(a.hist, a.min_obs),
  "skill.band": (a) => S.band(a.p),
  "skill.cases": (a) => S.cases(a.records, a.observed, a.before),
  "skill.run_record": (a) => runRecord(a.station, a.model, a.run, a.now, a.observed),
  "skill.verdict": (a) => S.verdict(a.row),
};

/**
 * What the worker says beyond the retired program, by function: the cases of the saved calls that carry it. `apart` (T1866, tested in
 * `gauges.apart.test.ts`) is taken off before the comparison, and only there: a case that gains or loses it fails. `ends` (T1903, tested in
 * `gauges.change-ends.test.ts`) is on every change of the index, so it is only taken off.
 */
const SINCE: Record<string, readonly number[]> = { "change.station_change": [7, 14], "publish.forecast_percentiles": [6] };
/** What the worker no longer says, by the cases of the saved calls that have one: the level of a day where ELF alone gives it (T1904), and T1932's days. */
/** The saved call of `station_change` with a CLEVER run that is overdue: ELF told the change; now nobody does (T1932, q-words-105). */
const LATE = 19;
const GONE: Record<string, readonly number[]> = { "publish.forecast_percentiles": [9, 10, 11, 21, 23, 24, 27], "change.day_picks": [22, 23, 31, 33, 64, 66],
  "change.forecast_days": [13, 20], "change.station_change": [LATE], "change.day_moves": [6, 9, 21] };
const withoutElfLevel = (fn: string, v: any): any => (fn !== "publish.forecast_percentiles" || !v ? v
  : Object.fromEntries(Object.entries<any>(v).map(([n, d]) => [n, "level" in d && (d.levelModel ?? d.model) === "ELF" ? (({ level: _l, levelModel: _m, ...rest }) => rest)(d) : d])
    .filter(([, d]) => "discharge" in d || "level" in d)));
/**
 * (T1932, tested in `gauges.after-flood.test.ts`) Nor the days that ELF alone gives where a flood model has a current run, but for the tenth. `day_moves` names
 * no model, so its days are listed here, by case.
 */
const MOVES_GONE: Record<number, readonly number[]> = { 6: [4, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8], 21: [5, 6, 7, 8] };
/** The saved call of `day_picks` with a COFFEE run and no gauge reading to scale it by: ELF gave every day; now only the tenth. */
const UNSCALED = 33;
const ended = (models: readonly (string | null)[]): number[] => models.flatMap((m, k) => (m === "ELF" && k < 9 && models.slice(0, k).some((b) => b !== null && b !== "ELF") ? [k] : []));
function withoutElfAfterFlood(fn: string, v: any, i: number): any {
  if (!v) return v;
  const cut = (xs: any[], ks: readonly number[]) => xs.map((x, k) => (ks.includes(k) ? null : x));
  if (fn === "change.day_picks") return [v[0], cut(v[1], i === UNSCALED ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : ended(v[1].map((p: any) => p && p[0].join("+"))))];
  if (fn === "change.station_change") {
    if (i !== LATE) return v;
    const { ELF: _elf, ...flood } = v[0];     // nor does the page list ELF's own change there (r57-eve-1)
    return [flood, null, null];
  }
  if (fn === "change.day_moves") return cut(v, MOVES_GONE[i] ?? []);
  if (fn === "change.forecast_days") {
    const ks = ended(v.model), low = (v.lowWater ?? []).filter((k: number) => !ks.includes(k));
    const { lowWater: _l, ...rest } = v;
    return { ...rest, discharge: cut(v.discharge, ks), model: cut(v.model, ks), ...(low.length ? { lowWater: low } : {}) };
  }
  if (fn !== "publish.forecast_percentiles") return v;
  const ks = ended(Array.from({ length: 10 }, (_, k) => v[k + 1]?.model ?? null));
  return Object.fromEntries(Object.entries(v).filter(([n]) => !ks.includes(Number(n) - 1)));
}
const withoutEnds = (v: any): any => (Array.isArray(v) && v.length === 3 && v[2] && typeof v[2] === "object" ? [v[0], v[1], (({ ends: _e, ...rest }) => rest)(v[2])] : v);
const withoutApart = (v: unknown): unknown => Array.isArray(v) ? v.map(withoutApart)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "apart").map(([k, x]) => [k, withoutApart(x)])) : v;

/** (T2113) A day of these three also carries the forecast's last value of that day, which Python did not save; its lowest and highest are compared as they were. */
const withoutLast = (fn: string, v: any): any => {
  const cut = (days: any[]) => days.map((d) => { expect(d).toHaveLength(4); return d.slice(0, 3); });
  return !v ? v : fn === "change.daily_extremes" ? cut(v) : fn === "change.run_days" ? [v[0], cut(v[1])] : fn === "change.change_source" ? { ...v, days: cut(v.days) } : v;
};

describe("the worker gives the retired Python program's saved answers (T1790)", () => {
  it("asks for every saved function, and saves no other", () => {
    expect(Object.keys(ASK).sort()).toEqual(Object.keys(SAVED.calls).sort());
    for (const [fn, calls] of Object.entries(SAVED.calls)) expect(calls.length, fn).toBeGreaterThan(0);
  });
  it.each(Object.keys(ASK))("%s", (fn) => {
    const wrong: string[] = [], since: number[] = [], gone: number[] = [];
    SAVED.calls[fn]!.map(deref).forEach((c: Call, i) => {
      const { args, out, raises } = { out: c.out, raises: c.raises, args: read(c.args) };
      if (raises !== undefined) {
        try {
          wrong.push(`#${i}: answered ${JSON.stringify(ASK[fn]!(args))}, Python raised ${raises}`);
        } catch (e) {
          if ((e as Error).message !== raises) wrong.push(`#${i}: threw ${(e as Error).message}, Python raised ${raises}`);
        }
        return;
      }
      const answer = plain(ASK[fn]!(args)), said = fn === "change.station_change" ? withoutEnds(answer) : withoutLast(fn, answer);
      const saved = plain(read(out)), still = withoutElfAfterFlood(fn, withoutElfLevel(fn, saved), i);
      if (firstDiff(saved, still)) gone.push(i);
      if (firstDiff(withoutApart(said), said)) since.push(i);
      const d = firstDiff(still, withoutApart(said));
      if (d) wrong.push(`#${i} ${JSON.stringify(c.args).slice(0, 160)}: ${d}`);
    });
    expect(wrong).toEqual([]);
    expect([since, gone]).toEqual([SINCE[fn] ?? [], GONE[fn] ?? []]);
  });
});
