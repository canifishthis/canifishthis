// THE GAUGE FEED'S ONE PUBLISHER: every step of a run as one Worker-safe job, `runGauges`. Ported from the Python program
// in T225, which was retired in T1790 with its answers saved as this one's tests (gauges.saved, gauges.golden). A comment
// here or beside it that names `publish.x`, `change.x`, `forecast.x` or `skill.x` means that program's function. Network only through `deps.fetch`, storage only through two Stores (no node: imports):
//   feed  — the PUBLISHED prefix (feeds/live/): index.json, shards/<hex>.json (the 16 objects the <station>.json files
//           are served from, T1337), clim.json (input, written by the yearly HYDAT tier in Python)
//   priv  — never served: runs/ (append-only, see skill.ts), temp_history.json, notified.json (`<out>.notified.json`),
//           roster.json (the realtime roster, when `deps.roster` is not passed)
import { contentHash, readStored, rev, type Fetch, type Meter, type Store } from "../io";
import { sendDueChecked } from "../notify";
import { changeUnknown, dayHigh, dayMoves, dayPicks, dayValues, daysApart, FLOOD_MODELS, floodLate, floodRunOf, forecastDays, forecastStarts, farModels, markDaysFar, markFar, modelName, offStepModels, OWN_MODEL, silentPeaks, stale, stationChange, type Rank, type Starts } from "./change";
import { publishClarity, type ClarityDeps } from "./clarity";
import { again, alone, aloneInIce, aloneLevel, doubtful, damWords, withDam, withOwnRuns, MODELS_FILE, offer, readRiffle, riffleRun, rowsNow, shownRow, type Alone, type KeptRows, type GaugeNow, type OwnForecast } from "./models";
import { MODELS, ATTRIBUTION, fetchSummary, timeout, withSeries, type Runs, type Summary } from "./forecast";
import { fetchIceTold, iceToldCurrent, keepIceTold } from "./iceTold";
import { iceNear, stationPlaces, type GaugePlace, type IceNear } from "./iceNear";
import { listedStations, rosterDrift, STATION_LIST, stationsToAsk, type RosterDrift, type RosterRow } from "./liveness";
import { dictRows, pool, pyFloat, pyRound, pyRoundInt, pySum, csvRows, truthy, urlencode } from "./py";
import { StationShards, stationsKnown } from "./shards";
import { DAM_GAUGES, PEAK_MODELS } from "./policy.generated";
import { appendRuns, type DeletableStore } from "./skill";
import { addDays, centreWall, DAY_MS, dayMs, dayOf, HOUR, hours, instant, wallIso, yday } from "./time";
import { readingCurrent, READING_MAX_AGE_MS } from "../../../../packages/core/src/freshness";
import { GAUGE_FEED_FORMAT } from "../../../../packages/core/src/gaugeFeed";
import { FEED_MIN_APP } from "../../../../packages/core/src/feedFormats.generated";
import { FORECAST_DAYS, PERCENTILE_KNOTS, TEMP_BANDS, TEMP_LIMITS_C } from "../../../../packages/core/src/gauge-policy.generated";

const BASE = "https://dd.weather.gc.ca/today/hydrometric/csv/BC";
const UA = "BC-FishRegs-Hydro/1.0";
export const WORKERS = 8;
export const ARCHIVE_WORKERS = 4;
const LEVEL = "Water Level / Niveau d'eau (m)";
const FLOW = "Discharge / Débit (cms)";
const WATEROFFICE = "https://wateroffice.ec.gc.ca/services/real_time_data/csv/inline";
const TEMP_PARAM = "5";
const TEMP_BATCH = 80;
const TEMP_TRIES = 4;
const TEMP_BACKOFF_S = 5.0;
/** every day (T375), from core's copy generated from policy.py (T557: never typed a second time; the temperature bands
 *  and the percentile knots are read the same way since T1790) */
export const HORIZONS: readonly number[] = FORECAST_DAYS;
export const TEMP_SAMPLES_PER_PENTAD = 400;
export const ARCHIVE_DAYS = 29;
const DAILY = (st: string) => `${BASE}/daily/BC_${st}_daily_hydrometric.csv`;
/** (T633 item 8) the UTC hour before which ECCC's /today/ daily files are not asked for: the day's first one is written
 *  at about 02:18 UTC (Last-Modified, 2026-11-11) and every request before it answers 404 */
export const DAILY_NOT_BEFORE_UTC_H = 3;
const HYDAT_DIR = "https://collaboration.cmc.ec.gc.ca/cmc/hydrometrics/www/";
const HYDAT_UA = "BC-FishRegs-DataFetch/1.0";

export const HYDAT_ACTION = "scripts/update-hydat.sh";
export const ROSTER_PATH = "data/source/eccc/hydrometric_stations.json";
export const ROSTER_ACTION =
  `rm ${ROSTER_PATH} && ` +
  "(cd data && PYTHONPATH=.. ../.venv/bin/python fetch_data.py --layers hydrometric_stations) && " +
  "scripts/heavy.sh build 40 -- .venv/bin/python -m pipeline build";

type Num = number | null;
/** a station and a forecast model */
type Pair = [string, string];
type Row = [string, Num, Num];
interface Reading {
  station: string;
  at: string;
  level: Num;
  discharge: Num;
  recent: Row[];
  /** (T1685) a quantity's own stamp, only where its newest number is older than `at` */
  dischargeAt?: string;
  levelAt?: string;
  /** (T1685) beside them: [level, flow] of the newest row with both, what the rating is asked about (null: no row has both) */
  pair?: [number, number] | null;
  /** (T1836) the impossible numbers taken out of this file: [stamp, quantity, number] */
  refused?: [string, "level" | "discharge", number][];
}

/** (T1685) how many days back a flood asks whether the gauge's zero was still where it was (`levelOnRating`) */
const FLOOD_LOOKBACK_DAYS = 5;
/** publish.FLOOD_MIN_LEVEL_YEARS (T1823) */
const FLOOD_MIN_LEVEL_YEARS = 5;

/**
 * publish.level_on_rating (T550 item 2): a live (flow, level) pair on the station's rating over its kept HYDAT years.
 * (T1685) A BIG FLOOD IS NOT A MOVED GAUGE. The top bin's level comes from few days, so the crest of a flood stands above it
 * (Squamish 08GA022, 2024-01-30: 7.11 m at 1,680 m3/s, limit 6.60 m; on its rating the day before and the day after), and the
 * level lost its rank when the river was at its most dangerous. So with the flow in the highest tenth and the level ABOVE
 * the bin, the gauge's own last days decide (`daily`: `[day, level, flow]` rows; `day`: the reading's): `floodSince`.
 */
export function levelOnRating(rating: unknown, discharge: Num, level: Num, pad: unknown, day?: string, daily?: readonly unknown[][]): boolean {
  if (!Array.isArray(rating) || !rating.length || discharge === null || level === null) return true;
  if (typeof pad !== "number") throw new Error("clim.json carries ratings but no ratingPadM: rebuild it (pipeline.gauges.feed.climatology)");
  const r = rating as number[][];
  let i = 0;
  while (i < r.length - 2 && discharge > r[i + 1]![0]!) i++;
  const lo = r[i]![1]!, hi = r[i]![2]!;
  if (lo - pad <= level && level <= hi + pad) return true;
  if (day === undefined || i < r.length - 2 || level < lo - pad) return false;
  return floodSince(r, discharge, level, pad, day, daily ?? []);
}

/**
 * (T1685) Did the river rise to this level since the gauge last agreed with its record? From the newest day within
 * `FLOOD_LOOKBACK_DAYS` that is on the rating, every later day and the reading itself must have RISEN WITH THE FLOW: no more than
 * the whole range of levels the rating holds for each e-fold of flow, plus the pad. The four floods of 2024-2025 rose 0.3 to 0.7
 * of that range an e-fold; a zero that moved jumps with the flow hardly changed.
 */
function floodSince(rating: number[][], discharge: number, level: number, pad: number, day: string, daily: readonly unknown[][]): boolean {
  const since = addDays(day, -FLOOD_LOOKBACK_DAYS);
  const days = daily.filter((x): x is [string, number, number] => since <= String(x[0]) && String(x[0]) < day && typeof x[1] === "number" && typeof x[2] === "number")
    .sort((a, b) => cmpStr(a[0], b[0]));
  let good = days.length - 1;
  while (good >= 0 && !levelOnRating(rating, days[good]![2], days[good]![1], pad)) good--;
  if (good < 0 || days[good]![2] <= 0) return false;
  const [, lv0, q0] = days[good]!;
  const span = Math.max(...rating.map((r) => r[2]!)) - Math.min(...rating.map((r) => r[1]!));
  const top = rating[rating.length - 2]!;
  return [...days.slice(good + 1), [day, level, discharge] as const]
    .every(([, lv, q]) => q >= top[0]! && top[1]! - pad <= lv && lv <= lv0 + pad + span * Math.log(q / q0));
}

/**
 * (T2213) A LEVEL THAT COMES WITH NO FLOW can't be held to the rating, and passed for that reason: the Deadman's gauge jumped 4 m on the day it sent its last
 * flow, and read "Very high" for three months. So the last day it sent both decides (`daily`: `[day, level, flow]` rows, oldest first): where that day was off the
 * rating, and the level now still stands outside everything the rating holds, its zero moved. A flood that day is judged as one (`levelOnRating`). With no
 * such day nothing is known against it.
 */
export function levelAloneOnRating(rating: unknown, level: Num, pad: unknown, daily: readonly unknown[][], flood: boolean): boolean {
  if (!Array.isArray(rating) || !rating.length || level === null) return true;
  const last = daily.filter((x): x is [string, number, number] => typeof x[1] === "number" && typeof x[2] === "number").reduce<[string, number, number] | null>((m, x) => (!m || x[0] > m[0] ? x : m), null);
  if (!last || levelOnRating(rating, last[2], last[1], pad, flood ? last[0] : undefined, daily)) return true;
  const r = rating as number[][];
  return level >= Math.min(...r.map((x) => x[1]!)) - (pad as number) && level <= Math.max(...r.map((x) => x[2]!)) + (pad as number);
}

/** (T2213) An index row's own word on the dam or weir above it, and our forecast's warning there where it is shown. The row of an earlier run brings neither along. */
export function withDamAbove(station: string, entry: Record<string, any>, own: { warning?: { by: string } } | undefined): Record<string, any> {
  const { dam: _d, warning: _w, ...rest } = entry, dam = Object.hasOwn(DAM_GAUGES, station) ? DAM_GAUGES[station] : undefined;
  return dam ? { ...rest, dam, ...(own?.warning && dam.warns !== "no" ? { warning: own.warning } : {}) } : rest;
}

/** publish.TIDAL_DAY_H, TIDAL_MIN_SPAN_H, TIDAL_MIN_ROWS (T1827) */
const TIDAL_DAY_H = 24.84;
const TIDAL_MIN_SPAN_H = 23;
const TIDAL_MIN_ROWS = 16; // the rows kept are every sixth: about 17 a day where the gauge reports every 15 minutes
/** publish.TIDAL_MAX_GAP_H: a longer hole hides a quarter of a wave and pulls the mean to one side */
const TIDAL_MAX_GAP_H = 3;

/** publish.tidal_mean (T1827): the level averaged over the last tidal day of a gauge the tide moves (`recent`: `[time, level, flow]`,
 *  oldest first); null where the readings do not cover one. The record it is ranked against is of whole-day averages. */
export function tidalMean(recent: readonly (readonly [string, Num, Num])[]): Num {
  const rows = recent.flatMap(([t, lv]) => (lv === null ? [] : [[Date.parse(t), lv] as const]));
  if (!rows.length) return null;
  const end = rows[rows.length - 1]![0];
  const day = rows.filter(([t]) => end - t <= TIDAL_DAY_H * HOUR);
  if (day.length < TIDAL_MIN_ROWS || end - day[0]![0] < TIDAL_MIN_SPAN_H * HOUR) return null;
  if (day.some(([t], i) => i > 0 && t - day[i - 1]![0] > TIDAL_MAX_GAP_H * HOUR)) return null;
  return day.reduce((s, [, lv]) => s + lv, 0) / day.length;
}

/** publish.level_unsettled (T1827): the gauge's zero moved by an amount the owner has not accepted (clim.json `unsettledLevels`) */
export function levelUnsettled(clim: Record<string, any> | null, station: string, day: string): boolean {
  const since = clim?.unsettledLevels?.[station];
  return typeof since === "string" && day >= since;
}

/**
 * publish.live_quantities (T830): which quantities the reading carries that the feed stands behind — the index's
 * `reports`. A level with no band (Capilano at Canyon, 08GA031: two years of HYDAT level) is still a level; a level off
 * the record's rating (T550, `levelOnRating`: another datum) is left out on purpose.
 */
export function liveQuantities(discharge: Num, level: Num, levelOffDatum: boolean): string[] {
  const out: string[] = [];
  if (discharge !== null) out.push("discharge");
  if (level !== null && !levelOffDatum) out.push("level");
  return out;
}

/**
 * publish.age_gate (T550): an entry whose reading is older than core's `READING_MAX_AGE_MS` when the feed is written is
 * not today's — no rank (`percentile` null, no per-quantity `discharge`/`level`), so no reader counts, weighs or colours
 * it; its `observedAt` stays for the "last reported" line. Every entry the index writes passes here: fresh, unchanged
 * (a CSV that answers 304 keeps its last row for days) and carried (`stale`).
 * (T1685) EACH QUANTITY BY ITS OWN STAMP: a flow or a level read longer ago than the newest row (`dischargeAt` / `levelAt`)
 * is no longer reported once that stamp is past the limit, and a water temperature (`temperatureAt`) goes with its own.
 * (T1853) So do the days ahead worked out from that flow (`offReading`): a gauge that fell silent in a storm showed them for days.
 */
export function ageGate<T extends Record<string, any>>(entry: T, now: number): T {
  if (!readingCurrent(entry.temperatureAt, now)) {
    const { temperature: _t, temperatureBand: _b, temperatureC: _c, temperatureAt: _a, ...rest } = entry;
    entry = rest as unknown as T;
  }
  if (!readingCurrent(entry.dischargeAt ?? entry.observedAt, now)) entry = offReading(entry);
  for (const q of ["discharge", "level"]) {
    if (readingCurrent(entry[`${q}At`], now)) continue;
    const { [q]: _q, [`${q}At`]: _at, ...rest } = entry as Record<string, any>;
    if (rest.reports) rest.reports = rest.reports.filter((x: string) => x !== q);
    if (rest.parameter === q) { // the station shows its other quantity, if that one is still reported
      const other = q === "discharge" ? "level" : "discharge", shows = !!rest.reports?.includes(other);
      rest.percentile = shows ? rest[other] ?? null : null;
      if (shows) rest.parameter = other;
    }
    entry = rest as unknown as T;
  }
  if (readingCurrent(entry.observedAt, now)) return entry;
  const { discharge: _d, level: _l, ice: _ice, iceAt: _iceAt, ...rest } = entry;
  return { ...rest, percentile: null } as unknown as T;
}

/**
 * An index entry without what its forecasts take from the gauge's own reading: the days of a model put on it (`PEAK_MODELS`) and the rank of
 * the change's last day. The change itself stays: it is a ratio of the forecast to itself. For a reading that is not trusted (`iceGate`) or
 * is too old (`ageGate`). `ahead` stays, empty too: its absence says "no record to rank against". `onIt`: which models take it from there.
 */
export function offReading<T extends Record<string, any>>(entry: T, onIt: (model: string) => boolean = (m) => PEAK_MODELS.includes(m)): T {
  const { ahead, aheadDays, change, ...rest } = entry as Record<string, any>;
  if (!ahead && !aheadDays && !change) return entry;
  const onReading = (model: unknown): boolean => typeof model === "string" && model.split("+").some(onIt);
  const days = Object.fromEntries(Object.entries((ahead ?? {}) as Record<string, any>).filter(([, d]) => !onReading(d.model) && !onReading(d.levelModel)));
  const drop = aheadDays ? (aheadDays.model as unknown[]).map(onReading) : [];
  const ranks = aheadDays ? { ...aheadDays, discharge: aheadDays.discharge.map((p: Num, i: number) => (drop[i] ? null : p)),
                              model: aheadDays.model.map((m: string | null, i: number) => (drop[i] ? null : m)) } : null;
  const { percentile: _p, ...ratio } = (change ?? {}) as Record<string, any>;
  return { ...rest, ...(ahead ? { ahead: days } : {}),
           ...(ranks && ranks.discharge.some((p: Num) => p !== null) ? { aheadDays: ranks } : {}),
           ...(change ? { change: ratio } : {}) } as unknown as T;
}

/** (T1845) water this cold can carry ice, and a flow (or, with no flow, a level) that high in its record is then not trusted */
const ICE_MAX_C = 0.5;
const ICE_MIN_RANK = 0.75;
/** once marked, the mark stays until the water is measured warmer than this: 0.1 °C must not turn the same ice into high water (and ring an
 *  alert); nor one failed request, so for `ICE_KEPT_MS` after a cold measurement here no other gauge has a say */
const ICE_OUT_C = 1;
const ICE_TOLD_OUT_C = 2;
const ICE_KEPT_MS = 24 * HOUR;
/** (T2085) the months (UTC, 0 = January) in which a gauge that sends no temperature can be marked: October to April. From May high water is
 *  snowmelt, and a dead thermometer must not hide it */
const iceSeason = (now: number): boolean => { const m = new Date(now).getUTCMonth(); return m <= 3 || m >= 9; };
/**
 * (T1845) ICE LIFTS THE WATER AT A GAUGE, and the live flow is then worked out as if there were none: on 2026-12-23, 47 of 425 gauges stood
 * in water at the freezing point and read high. The source file does not mark ice (Water Office does: `told`, below). So where the water is that cold and the reading ranks
 * that high, nothing of it is ranked: `ice` says why, the numbers and their times stay. A forecast put on the reading (`PEAK_MODELS`)
 * carries the same error, so its days and its ranks go too. (T1903) So does one that BEGINS at the reading: CLEVER starts from the lifted flow, and the
 * Chilcotin had no answer today and "Far higher than normal" tomorrow. Only a model that starts far from the reading (`far`, `farModels`) stands on its own.
 * (T2085) WITH NO TEMPERATURE OF ITS OWN, the nearest gauges that send one speak (`near`): all of them in water that cold mark it, one of them
 * measured warmer than `ICE_OUT_C` ends a mark, and with none known a mark stays. More than a third of the gauges send none.
 * (T2117) A mark stays while the water is that cold, in the months of ice also when the rank falls: the lower Nechako stood in ice and was "Normal" as soon as it was under the line.
 * (T2201) WATER SURVEY ITSELF SAYS ICE (`told`, `iceTold.ts`): marked whatever the rank, for its flow is then not the river's. On 2027-01-02 it said so of 43 gauges and
 * the rules above found 20 of them. Its word marks none that is measured warmer than `ICE_OUT_C` (once marked, `ICE_TOLD_OUT_C`: its gauges stood in 0.96 to 1.01 °C for days),
 * nor from May, when high water is snowmelt: a mark left on must not hide a flood. The run in which it takes its word back (`"over"`) judges the gauge as one never marked.
 * That it never said anything is no sign of open water, and ends no mark.
 * `before`: the gauge's entry in the last index.
 */
export function iceGate<T extends Record<string, any>>(entry: T, before: Record<string, any> | null | undefined, now: number, far: readonly string[] = [], near: IceNear = { temps: [], speak: false }, told?: "ice" | "over"): T {
  const rank = Math.max(entry.discharge ?? 0, entry.level ?? 0), c = entry.temperatureC;
  const marked = before?.ice === true && told !== "over", was = marked && typeof before?.iceAt === "string" ? before.iceAt as string : null;
  const cold = typeof c === "number" ? c <= (marked ? ICE_OUT_C : ICE_MAX_C)
    : was !== null && now - (instant(was)?.ms ?? -Infinity) <= ICE_KEPT_MS ? true
    : iceSeason(now) && (marked ? !near.temps.some((t) => t > ICE_OUT_C) : near.speak && near.temps.every((t) => t <= ICE_MAX_C));
  const said = told === "ice" && iceSeason(now) && !(typeof c === "number" && c > (marked ? ICE_TOLD_OUT_C : ICE_OUT_C));
  if (!said && (!cold || (!(marked && iceSeason(now)) && rank < ICE_MIN_RANK))) return entry;
  const { discharge: _d, level: _l, ...rest } = offReading(entry, (m) => !far.includes(m)) as Record<string, any>;
  // `iceAt`: when the water was last measured this cold here; absent: it never was, the gauges around say so
  const iceAt = typeof c === "number" && cold ? entry.temperatureAt ?? entry.observedAt : was;
  return { ...rest, percentile: null, ice: true, ...(iceAt !== null ? { iceAt } : {}) } as unknown as T;
}

/** (T1903) a gauge that has sent no flow for longer than this many days: its last flow says nothing of the days ahead */
export const FLOW_SILENT_DAYS = 7;

/** (T1903) the newest day of a daily record (`[day, level, flow]`) that holds a flow, and that flow; null: none does */
export function lastFlow(daily: readonly unknown[][]): readonly [string, number] | null {
  let best: readonly [string, number] | null = null;
  for (const [day, , flow] of daily) if (typeof flow === "number" && (best === null || String(day) > best[0])) best = [String(day), flow];
  return best;
}

/**
 * (T1903, Dawson 2026-12-24) THE MODELS THAT START FROM A FLOW THE GAUGE SENT LONG AGO. The Petitot sent its last flow on October 24, 27.4 m³/s, and CLEVER said
 * 27.2 for each day of late December: "Far higher than normal". Where no flow came for more than `FLOW_SILENT_DAYS`, or none is known, no model's flow can be
 * held against the river, so none is shown. (T2117) Mission too: it was kept as one that stands on its own, and said 3,240 m³/s in late December where Hope
 * and the rivers below it bring 1,100. `today`: the day of the run; the reading's own can be weeks old too.
 */
export function oldFlowModels(starts: Starts, flowNow: Num, last: readonly [string, number] | null, today: string): string[] {
  if (flowNow !== null || (last !== null && (Date.parse(today) - Date.parse(last[0])) / (24 * HOUR) <= FLOW_SILENT_DAYS)) return [];
  return Object.keys(starts.flow);
}

/** (T1903) the ranked days ahead (`forecastPercentiles`) without the flow of these models; the level of the day stays */
export function withoutFlowOf(ahead: Record<string, any>, models: readonly string[]): Record<string, any> {
  if (!models.length) return ahead;
  return Object.fromEntries(Object.entries(ahead).flatMap(([n, day]) => {
    if (!("discharge" in day) || !String(day.model).split("+").some((m) => models.includes(m))) return [[n, day]];
    return "level" in day ? [[n, { level: day.level, model: day.levelModel ?? day.model }]] : [];
  }));
}

/** (T1845) a station file's change without the ranks of its highest and lowest day */
export function withoutRanks(change: Record<string, any>): Record<string, any> {
  const bare = (e: Record<string, any> | undefined) => { if (!e) return e; const { percentile: _p, points: _n, ...rest } = e; return rest; };
  return { ...change, ...(change.peak ? { peak: bare(change.peak) } : {}), ...(change.trough ? { trough: bare(change.trough) } : {}) };
}

/**
 * (T1694) The background alert check reads obs.json alone: whose level is on another zero than its record (`offDatum`), so an
 * alert against past years is not worked out from it. As the index's `reports` say, of rewritten and kept stations.
 * (T1766) The newest level may stand on an older row than the newest flow (`levelAt`). One past the reading limit is out of
 * `reports` for its age, not its zero; an entry an older worker wrote has no `levelAt`, and is judged by its newest row.
 */
export function offRecordStations(obs: Record<string, unknown[]>, index: Record<string, Record<string, any>>, now: number): string[] {
  return Object.keys(obs).filter((st) => {
    const reports = index[st]?.reports as string[] | undefined;
    if (!reports || reports.includes("level")) return false;
    const rows = obs[st] as Row[], level = rows.filter((r) => r[1] !== null).at(-1);
    return !!level && readingCurrent(level[0], now) && (level === rows.at(-1) || index[st]!.levelAt != null);
  }).sort();
}

const num = (v: string | null | undefined): Num => (v === null || v === undefined || v === "" ? null : pyFloat(v));

async function get(fetch: Fetch, url: string, ua = UA, ms = 30_000): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua }, signal: timeout(ms) });
    if (!r.ok) return null;
    return await r.text();
  } catch {
    return null; // a station that did not answer is simply absent
  }
}

/** (T1066) fetch_data.hydat_listing_release: the newest release the listing names, or the CAUSE of a failed check (a GET that
 * did not answer, or a page naming no `Hydat_sqlite3_<date>.zip`). Same words as data/fetch_data.py; test/fixtures/hydat-check-cases.json. */
export async function hydatListing(fetch: Fetch): Promise<{ latest: string } | { error: string }> {
  let html: string;
  try {
    const r = await fetch(HYDAT_DIR, { headers: { "User-Agent": HYDAT_UA }, signal: timeout(60_000) });
    if (!r.ok) return { error: `could not read the HYDAT listing ${HYDAT_DIR}: HTTP ${r.status}` };
    html = await r.text();
  } catch (e) {
    return { error: `could not read the HYDAT listing ${HYDAT_DIR}: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}` };
  }
  const found = [...new Set([...html.matchAll(/Hydat_sqlite3_(\d{8})\.zip/g)].map((m) => m[1]!))].sort();
  if (!found.length) return { error: `the HYDAT listing ${HYDAT_DIR} named no Hydat_sqlite3_<date>.zip release` };
  return { latest: found[found.length - 1]! };
}

/** (T1836) numbers no gauge in B.C. can send, far past anything real, so a flood is never taken for a fault: the highest gauged lake stands under
 *  2,000 m and none reads 100 m below its own zero, no water moves 100 m within one file, the Fraser's largest flood was about 17,000 m³/s, and a
 *  flow over 3,000 m³/s does not stand beside a middle a hundredth of it. */
const LEVEL_MIN_M = -100, LEVEL_MAX_M = 2000, LEVEL_JUMP_M = 100, FLOW_MAX_M3S = 50_000, FLOW_JUMP = { times: 100, over: 3000 } as const;

const inBounds = (v: number, i: 1 | 2): boolean => (i === 1 ? v >= LEVEL_MIN_M && v <= LEVEL_MAX_M : Math.abs(v) <= FLOW_MAX_M3S);

/** (T1836, Dawson 2026-12-24: "We want to protect all gauges for numbers like this"): is `v` a number no water can have,
 *  beside `mid`, a usual number of the same gauge? `i`: 1 level, 2 flow. */
function impossible(v: number, mid: Num, i: 1 | 2): boolean {
  if (!inBounds(v, i)) return true;
  if (mid === null) return false;
  return i === 1 ? Math.abs(v - mid) > LEVEL_JUMP_M : Math.abs(v) > FLOW_JUMP.over && Math.abs(v) > FLOW_JUMP.times * Math.abs(mid);
}

/** (T1836) one file's rows with such numbers taken out (a gap there), and which they were. The middle of the
 *  file's levels, and of the sizes of its flows (a tide turns a flow back), says what is usual. */
export function withoutImpossible<T extends readonly unknown[]>(rows: readonly T[]): { rows: T[]; refused: [string, "level" | "discharge", number][] } {
  const middle = (i: 1 | 2): Num => {
    const xs = rows.map((r) => r[i]).filter((x): x is number => typeof x === "number" && inBounds(x, i))
      .map((x) => (i === 1 ? x : Math.abs(x))).sort((a, b) => a - b);
    return xs.length ? xs[Math.floor((xs.length - 1) / 2)]! : null;
  };
  const mid = [middle(1), middle(2)] as const, refused: [string, "level" | "discharge", number][] = [];
  const out = rows.map((r) => {
    let row = r;
    for (const i of [1, 2] as const) {
      const v = r[i];
      if (typeof v !== "number" || !impossible(v, mid[i - 1]!, i)) continue;
      refused.push([String(r[0]), i === 1 ? "level" : "discharge", v]);
      row = row.map((x, k) => (k === i ? null : x)) as unknown as T;
    }
    return row;
  });
  return { rows: out, refused };
}

/** (T1836) the kept daily record without the days an impossible number got into. A day is judged beside the day before
 *  AND the day after it, never beside the year: a gauge whose zero is moved by 100 m or more changes once and keeps every day. A bad day
 *  the archive still holds goes whole, so it is asked again (`dailyGaps`); an older one loses only the bad number. */
function keptPossible(rows: readonly unknown[][]): unknown[][] {
  const newest = rows.reduce((m, r) => (String(r[0]) > m ? String(r[0]) : m), "");
  /** the nearest kept number on one side of day `at` (step -1: before, 1: after) */
  const beside = (at: number, i: 1 | 2, step: -1 | 1): Num => {
    for (let k = at + step; k >= 0 && k < rows.length; k += step) if (typeof rows[k]![i] === "number") return rows[k]![i] as number;
    return null;
  };
  return rows.flatMap((r, at) => {
    const bad = ([1, 2] as const).filter((i) => {
      const v = r[i];
      if (typeof v !== "number") return false;
      return !inBounds(v, i) || ([-1, 1] as const).every((step) => { const b = beside(at, i, step); return b !== null && impossible(v, b, i); });
    });
    if (!bad.length) return [r];
    if (String(r[0]) >= new Date(dayMs(newest)! - ARCHIVE_DAYS * 86_400_000).toISOString().slice(0, 10)) return [];
    const row = r.map((x, k) => (bad.some((i) => i === k) ? null : x));
    return row[1] !== null || row[2] !== null ? [row] : [];
  });
}

/** publish._parse_hourly */
export function parseHourly(station: string, text: string): Reading | null {
  const rows = dictRows(text).filter((r) => truthy(r.Date));
  if (!rows.length) return null;
  const { rows: series, refused } = withoutImpossible<Row>(rows.map((r) => [r.Date!, num(r[LEVEL]), num(r[FLOW])]));
  // Python sorts the tuples; a duplicate stamp then compares the readings (and raises on None vs a number — that
  // crashes Python's whole run; here a null sorts first instead, see the parity report)
  series.sort((a, b) => cmpStr(a[0], b[0]) || cmpNum(a[1], b[1]) || cmpNum(a[2], b[2]));
  let last: Row | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    const s = series[i]!;
    if (s[1] !== null || s[2] !== null) {
      last = s;
      break;
    }
  }
  if (last === null) return null;
  // (T1685) FLOW AND LEVEL EACH FROM ITS OWN NEWEST ROW, not both from that one: 40 stations' newest row lacks one of the two
  // while a row minutes older has it, and the app then said the gauge does not report it. Never one more than the age limit
  // older than the newest row; one that is older than it carries its own stamp (`levelAt`). The level is held to the station's
  // rating with a flow of the SAME row (`pair`, null: no row has both), never one hours apart.
  const [level, levelAt] = newestOf(series, last, 1);
  const [discharge, dischargeAt] = newestOf(series, last, 2);
  const stamps = ownStamps(last[0], levelAt, dischargeAt);
  return {
    station, at: last[0], level, discharge, ...stamps,
    ...(stamps.levelAt || stamps.dischargeAt ? { pair: newestPair(series, last) } : {}),
    ...(refused.length ? { refused } : {}),
    recent: thinned(series, last),
  };
}

/** (T1685) The newest number in a column (1 level, 2 flow) and its stamp, inside the age limit. */
function newestOf(series: Row[], last: Row, i: 1 | 2): [Num, string | null] {
  if (last[i] !== null) return [last[i], last[0]];
  const until = instant(last[0]);
  for (let k = series.length - 1; k >= 0; k--) {
    const s = series[k]!;
    if (s[i] === null) continue;
    const t = instant(s[0]);
    return until !== null && t !== null && until.ms - t.ms <= READING_MAX_AGE_MS ? [s[i], s[0]] : [null, null];
  }
  return [null, null];
}

/** (T1685) [level, flow] of the newest row that has both, inside the age limit. */
function newestPair(series: Row[], last: Row): [number, number] | null {
  const both = series.filter((s) => s[1] !== null && s[2] !== null);
  const [level] = newestOf(both, [last[0], null, null], 1);
  return level === null ? null : [level, both[both.length - 1]![2]!];
}

/** (T1685) a quantity's own stamp, only where it is not the reading's `at` */
function ownStamps(at: string, levelAt: string | null, dischargeAt: string | null): { dischargeAt?: string; levelAt?: string } {
  return { ...(dischargeAt !== null && dischargeAt !== at ? { dischargeAt } : {}), ...(levelAt !== null && levelAt !== at ? { levelAt } : {}) };
}
const stampsOf = (r: Reading) => ownStamps(r.at, r.levelAt ?? null, r.dischargeAt ?? null);

/** (T1853) May the flow and the level of this reading still be used as today's? Each by its own stamp, as `ageGate` judges it. */
const usable = (r: { at: string; levelAt?: string | null; dischargeAt?: string | null }, now: number) =>
  ({ flow: readingCurrent(r.dischargeAt ?? r.at, now), level: readingCurrent(r.levelAt ?? r.at, now) });

/** publish._thinned (T554 item 1): every sixth row from the head, then the newest row with a number when thinning skipped
 *  it — obs.json and an alert's check then read the reading the card shows, not one up to 25 min (or a gap) older. */
function thinned(series: Row[], last: Row): Row[] {
  const out: Row[] = series.filter((_, i) => i % 6 === 0).map(([t, lv, q]) => [t, lv, q]);
  if (!out.length || cmpStr(out[out.length - 1]![0], last[0]) < 0) out.push([last[0], last[1], last[2]]);
  return out;
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const cmpNum = (a: Num, b: Num) => (a === b ? 0 : a === null ? -1 : b === null ? 1 : a < b ? -1 : a > b ? 1 : 0);

/** publish.roster_action */
export function rosterAction(roster: string): string {
  if (roster === ROSTER_PATH) return ROSTER_ACTION;
  const i = ROSTER_ACTION.lastIndexOf(" && ");
  return `${ROSTER_ACTION.slice(0, i)} && cp ${ROSTER_PATH} ${roster} && ${ROSTER_ACTION.slice(i + 4)}`;
}

/** publish.newest_forecast_issue */
export function newestForecastIssue(forecast: Summary | null): string | null {
  let best: [number, string] | null = null;
  for (const runs of Object.values(forecast || {})) {
    for (const run of Object.values(runs || {})) {
      const s = (run || {}).issuedAt;
      const t = typeof s === "string" ? instant(s) : null;
      if (t !== null && (best === null || t.ms > best[0])) best = [t.ms, s];
    }
  }
  return best ? best[1] : null;
}

/**
 * (T2106) HOW OLD THE FORECASTS ARE: each model by its own newest run, then the oldest of those. The newest run of any model said "10h ago"
 * while COFFEE and ELF, which a gauge may show, were four days old. A model with no run is out of season and not asked; a flood model
 * also once its newest run is past `floodRunOf`'s age. None left: the newest run there is.
 */
export function oldestForecastIssue(forecast: Summary | null, now: number): string | null {
  const own = (m: string) => newestForecastIssue(Object.fromEntries(Object.entries(forecast || {}).map(([st, runs]) => [st, runs?.[m] ? { [m]: runs[m]! } : {}])));
  let best: [number, string] | null = null;
  for (const m of Object.keys(MODELS)) {
    const s = own(m), t = s === null ? null : instant(s);
    if (s === null || t === null || ((FLOOD_MODELS as readonly string[]).includes(m) && !floodRunOf({ issuedAt: s }, now))) continue;
    if (best === null || t.ms < best[0]) best = [t.ms, s];
  }
  return best ? best[1] : newestForecastIssue(forecast);
}

export interface Notice {
  kind: string;
  since: string;
  current: string;
  latest: string;
  action: string;
  /** (T1066) a `hydat-check` notice's cause */
  cause?: string;
}

/** publish.never_seen (T847): the ids a `roster` notice's `latest` names; a pre-T847 `+id`/`-id` token is dropped */
export function neverSeen(latest: unknown): string[] {
  return String(latest ?? "").split(/\s+/).filter((t) => t && t[0] !== "+" && t[0] !== "-");
}

/** publish.maintenance_notices. The roster notice (T847) is `drift.unknown` alone, ids space-separated. */
export function maintenanceNotices(o: { release: string | null; latest: string | null; drift: RosterDrift | null; previous: unknown; at: string; roster?: string; checkError?: string | null }): Notice[] {
  const roster = o.roster ?? ROSTER_PATH;
  const prev = new Map<unknown, Record<string, any>>();
  if (Array.isArray(o.previous)) for (const n of o.previous) if (n && typeof n === "object" && !Array.isArray(n)) prev.set((n as any).kind ?? null, n);
  const notice = (kind: string, current: string, newest: string, action: string): Notice => {
    const p = prev.get(kind);
    const since = p && p.latest === newest && truthy(p.since) ? p.since : o.at;
    return { kind, since, current, latest: newest, action };
  };
  const out: Notice[] = [];
  if (o.release) {
    if (o.latest) {
      if (o.latest !== o.release) out.push(notice("hydat", o.release, o.latest, HYDAT_ACTION));
    } else {
      const p = prev.get("hydat");
      if (p && truthy(p.latest) && p.latest !== o.release) out.push(notice("hydat", o.release, p.latest, HYDAT_ACTION));
    }
  }
  // (T1066) a failed listing check is its own notice (publish.maintenance_notices): since carried while it lasts, `latest`
  // "failed <since day>" so the told-once key is one per failure
  if (o.checkError) {
    const p = prev.get("hydat-check");
    const since = p && truthy(p.since) ? p.since : o.at;
    out.push({ kind: "hydat-check", since, current: o.release ?? "none", latest: `failed ${since.slice(0, 10)}`, cause: o.checkError, action: HYDAT_ACTION });
  }
  if (o.drift !== null) {
    if (o.drift.unknown.length) out.push(notice("roster", roster, o.drift.unknown.join(" "), rosterAction(roster)));
  } else {
    const kept = neverSeen(prev.get("roster")?.latest);
    if (kept.length) out.push(notice("roster", roster, kept.join(" "), rosterAction(roster)));
  }
  return out.sort((a, b) => cmpStr(a.kind, b.kind));
}

/** publish.shown_parameter */
export function shownParameter(envelope: Record<string, unknown>, discharge: Num, level: Num): string {
  if ("discharge" in envelope && discharge !== null) return "discharge";
  if ("level" in envelope && level !== null) return "level";
  return discharge === null && level !== null ? "level" : "discharge";
}

/** publish.percentile_of */
export function percentileOf(value: Num | undefined, band: Array<number | null> | null | undefined): Num {
  if (value === null || value === undefined || !band || band.length < 5 || band.some((b) => b === null)) return null;
  const ps = PERCENTILE_KNOTS;
  const vs = band as number[];
  // (T1685) a value many past years share (a creek dry on this date in most of them) ranks in the middle of them
  const first = vs.indexOf(value), end = vs.lastIndexOf(value);
  if (end > first) return (ps[first]! + ps[end]!) / 2;
  if (value <= vs[0]!) return 0.05;
  if (value >= vs[vs.length - 1]!) return 0.95;
  for (let i = 0; i < vs.length - 1; i++) {
    const lo = vs[i]!;
    const hi = vs[i + 1]!;
    if (lo <= value && value <= hi) {
      const span = hi - lo;
      const f = span === 0 ? 0.0 : (value - lo) / span;
      return ps[i]! + f * (ps[i + 1]! - ps[i]!);
    }
  }
  return null;
}

/** publish.band_for: `when` epoch ms (its UTC day of year). */
export function bandFor(bands: Record<string, Array<number | null>> | null | undefined, when: number): Array<number | null> | null {
  if (!bands || !Object.keys(bands).length) return null;
  const pos = (yday(when) - 1) / 5.0 - 0.5;
  const lo = Math.floor(pos);
  const frac = pos - lo;
  const a = bands[String(((lo % 73) + 73) % 73)];
  const b = bands[String((((lo + 1) % 73) + 73) % 73)];
  if (a === undefined || a === null || b === undefined || b === null) return truthy(a) ? a! : (b ?? null);
  if (a.length !== b.length) return a;
  return a.map((x, i) => {
    const y = b[i]!;
    return x === null || y === null ? null : x + (y - x) * frac;
  });
}

export function pentadOf(when: number): number {
  return Math.min(72, Math.floor((yday(when) - 1) / 5));
}

/** publish.forecast_percentiles */
export function forecastPercentiles(runs: Runs | null | undefined, envelopes: Record<string, any> | null | undefined, now: number, observed: Record<string, Num> | null, silent?: ReadonlySet<string>): Record<string, any> {
  if (!runs || !Object.keys(runs).length || !envelopes || !Object.keys(envelopes).length) return {};
  const out: Record<string, any> = {};
  // THE DAY'S MEAN, NOT ONE STEP (T1278): day N is `dayPicks`' Centre day N after today, the same value as the ranked
  // days (`forecastDays`), ranked against the envelope at noon UTC of that day (the publisher's `rankDay`).
  const [, values] = dayValues(runs, now, (observed || {}).discharge ?? null, "discharge", silent);
  const picks = { discharge: dayPicks(runs, now, (observed || {}).discharge ?? null, "discharge", silent), level: dayPicks(runs, now, (observed || {}).level ?? null, "level") };
  // (T1299) the day's flow over the day before, beside a ranked flow only: an optional key, so an app from before it
  // reads the same feed (same format) and draws no arrows
  const moves = dayMoves(runs, now, (observed || {}).discharge ?? null, silent);
  for (const days of HORIZONS) {
    const got: Record<string, number> = {};
    const by: Record<string, string> = {};
    for (const q of ["discharge", "level"] as const) {
      const [first, list] = picks[q];
      const pick = list[days - 1] ?? null;
      const p = pick !== null ? percentileOf(pick[1], bandFor(envelopes[q], rankWhen(addDays(first, days - 1)))) : null;
      // (T1904) ELF gives a level and no other model does, and ELF knows no rain: rivers in flood were "Normal" for Saturday under Level while
      // their flow was "Far higher than normal". Its level is drawn on the gauge's own chart and gives no rank.
      if (q === "level" && pick !== null && pick[2]) continue;
      if (pick !== null && p !== null) {
        by[q] = modelName(pick[0]);
        got[q] = p;
      }
    }
    if (Object.keys(got).length) {
      const model = by.discharge || by.level!;
      const move = "discharge" in got ? moves[days - 1] ?? null : null;
      out[String(days)] = { ...got, model, ...((by.level ?? model) !== model ? { levelModel: by.level } : {}),
                            ...(move !== null ? { move: pyRound(move, 4) } : {}),
                            // (T1866) the two forecasts of the day speak against each other: the app says that it is not sure
                            ...("discharge" in got && daysApart(values[days - 1] ?? {}) ? { apart: true } : {}) };
    }
  }
  return out;
}

/** publish.fetch_temperatures: station -> [stamp, degrees]; insertion order as Python's dict. */
export async function fetchTemperatures(fetch: Fetch, stations: string[], now: number, sleep: (ms: number) => Promise<void>, hoursBack = 24): Promise<Map<string, [string, number]>> {
  const fmt = (ms: number) => wallIso(ms).replace("T", " ");
  const start = fmt(now - hoursBack * HOUR);
  const end = fmt(now);
  const out = new Map<string, [string, number]>();
  for (let i = 0; i < stations.length; i += TEMP_BATCH) {
    const batch = stations.slice(i, i + TEMP_BATCH);
    const q = urlencode([
      ...batch.map((s) => ["stations[]", s] as [string, string]),
      ["parameters[]", TEMP_PARAM], ["start_date", start], ["end_date", end],
    ]);
    let text: string | null = null;
    for (let k = 0; k < TEMP_TRIES; k++) {
      if (k) await sleep(TEMP_BACKOFF_S * 2 ** (k - 1) * 1000);
      text = await get(fetch, `${WATEROFFICE}?${q}`);
      if (text) break;
    }
    if (!text) continue;
    for (const row of csvRows(text)) {
      if (row.length < 4 || row[2]!.trim() !== TEMP_PARAM) continue;
      const v = num(row[3]);
      if (v === null || !waterTemperature(v)) continue;
      const stn = row[0]!.trim();
      const when = row[1]!.trim();
      if (!readingCurrent(when, now)) continue; // (T1685) held to the limit flow and level are: one up to a day old was "now"
      if (stn) out.set(stn, [when, v]);
    }
  }
  return out;
}

/** (T1685) Can water in a river or lake have this temperature? The missing-value 99999 cannot. */
export const waterTemperature = (c: number): boolean => TEMP_LIMITS_C[0] <= c && c <= TEMP_LIMITS_C[1];

export function temperatureBand(c: number): string {
  for (const [name, ceiling] of TEMP_BANDS) if (ceiling === null || c < ceiling) return name;
  throw new Error(`no temperature band holds ${c}`); // the last band is open-ended
}

/** publish.temperature_envelope */
export function temperatureEnvelope(hist: Record<string, Record<string, number[]>>, minObs = 10): Record<string, Record<string, number[]>> {
  const out: Record<string, Record<string, number[]>> = {};
  for (const [station, buckets] of Object.entries(hist)) {
    for (const [pentad, vals] of Object.entries(buckets)) {
      const xs = vals.filter(waterTemperature).sort((a, b) => a - b);
      if (xs.length < minObs) continue;
      const q = (p: number) => xs[Math.min(xs.length - 1, Math.max(0, pyRoundInt(p * (xs.length - 1))))]!;
      (out[station] ??= {})[pentad] = [q(0.1), q(0.25), q(0.5), q(0.75), q(0.9)];
    }
  }
  return out;
}

export function recordStart(today: string): string {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  return m === 1 ? `${String(y - 1).padStart(4, "0")}-12-01` : `${today.slice(0, 4)}-01-01`;
}

/** publish.daily_gaps: [inside, beyond] */
export function dailyGaps(rows: unknown[][], today: string): [string[], string[]] {
  const have = new Set<string>();
  for (const r of rows || []) if (r.length >= 3 && (r[1] !== null || r[2] !== null)) have.add(String(r[0]));
  const edge = addDays(today, -ARCHIVE_DAYS);
  const inside: string[] = [];
  const beyond: string[] = [];
  let d = recordStart(today);
  while (d < today) {
    if (!have.has(d)) (d >= edge ? inside : beyond).push(d);
    d = addDays(d, 1);
  }
  return [inside, beyond];
}

export function dayRuns(days: string[]): string[][] {
  const out: string[][] = [];
  for (const s of [...days].sort()) {
    const last = out[out.length - 1];
    if (last && addDays(last[1]!, 1) === s) last[1] = s;
    else out.push([s, s]);
  }
  return out;
}

/** publish._local_day: the reading's own day, else the fallback (now's UTC day). */
export function localDay(at: string, fallback: string): string {
  const s = String(at).slice(0, 10);
  return dayMs(s) !== null ? s : fallback;
}
/** (T550 item 5) The instant a reading is ranked at: noon UTC of the reading's OWN local date (`localDay`), so `bandFor`
 *  reads that date's day of year, the day the app's chart band and a percentile alert take from the same stamp (core
 *  `calendarDayOfYear`). Held with the app's in app/tools/one-formula.test.ts. */
export const rankWhen = (day: string): number => dayMs(day)! + 12 * HOUR;

type Means = Map<string, [Num, Num]>;
function meansOf(rows: Iterable<[string, Num, Num]>): Means {
  const acc = new Map<string, [number[], number[]]>();
  for (const [date, lv, q] of rows) {
    const day = (date || "").slice(0, 10);
    if (!day) continue;
    let cell = acc.get(day);
    if (!cell) acc.set(day, (cell = [[], []]));
    if (lv !== null) cell[0].push(lv);
    if (q !== null) cell[1].push(q);
  }
  const out: Means = new Map();
  for (const [d, [a, b]] of acc) {
    out.set(d, [a.length ? pyRound(pySum(a) / a.length, 4) : null, b.length ? pyRound(pySum(b) / b.length, 4) : null]);
  }
  return out;
}

/** publish.daily_means over an ECCC CSV */
export function dailyMeans(text: string): Means {
  const days = new Map<string, [string, Num, Num][]>();
  for (const r of dictRows(text)) {
    const day = (r.Date || "").slice(0, 10);
    (days.get(day) ?? days.set(day, []).get(day)!).push([day, num(r[LEVEL]), num(r[FLOW])]);
  }
  // (T1836) each day beside itself: a gauge whose zero is moved within the file keeps the days on both sides
  return meansOf([...days.values()].flatMap((rows) => withoutImpossible(rows).rows));
}

/** publish.merge_daily */
export function mergeDaily(previous: unknown[][], fresh: Means, year: number, month = 12): unknown[][] {
  const keep = [String(year), ...(month === 1 ? [`${year - 1}-12`] : [])];
  const starts = (s: string) => keep.some((k) => s.startsWith(k));
  const have = new Map<string, unknown[]>();
  for (const row of keptPossible(previous || [])) if (starts(String(row[0]))) have.set(String(row[0]), row);
  for (const [day, [lv, q]] of fresh) {
    if (!starts(day)) continue;
    have.set(day, [day, lv, q]);
  }
  return [...have.keys()].sort().map((d) => have.get(d)!);
}

/**
 * (T2111) LAST YEAR'S DAYS, UNTIL THE ARCHIVE HAS THEM. `daily` starts again each January, and HYDAT (`recentYears`) brings the year back
 * months later. The rows of last year that `daily` no longer holds, each number until the archive reaches its day: HYDAT publishes a
 * year in parts, and flow and level apart. A key of its own in the file, `lastYear`, never more rows in `daily`: app 1.0.0 calls any
 * day of last year a "HYDAT daily mean". `zeroFrom`: the first day on the zero the gauge has now; an older level is of another zero.
 */
export function heldLastYear(previous: readonly unknown[][], daily: readonly unknown[][], year: number,
                             archive: { level?: ArchiveYears; discharge?: ArchiveYears } | null | undefined, zeroFrom: string | null): Row[] {
  const last = String(year - 1);
  /** the archive's last day of that year (its number in the year; 0: the archive does not have the year) */
  const reach = (q: "level" | "discharge") => (archive?.[q]?.[last] ?? []).reduce<number>((n, v, i) => (v === null ? n : i + 1), 0);
  const upTo = [reach("level"), reach("discharge")] as const;
  const shown = new Set(daily.map((r) => String(r[0])));
  const out = new Map<string, Row>();
  for (const [d, lv, q] of previous as readonly Row[]) {
    if (!d.startsWith(`${last}-`) || shown.has(d)) continue;
    const n = yday(dayMs(d)!);
    const level = n > upTo[0] && !(zeroFrom !== null && d < zeroFrom) ? lv : null, flow = n > upTo[1] ? q : null;
    if (level !== null || flow !== null) out.set(d, [d, level, flow]);
  }
  return [...out.keys()].sort().map((d) => out.get(d)!);
}
type ArchiveYears = Record<string, readonly Num[]>;

/** (T2111) the first day on the zero a gauge has on `day`, where a move is known: one the owner has not settled, or the archive's cut */
export function levelZeroFrom(clim: Record<string, any> | null, station: string, day: string): string | null {
  const cut = clim?.levelSince?.[station];
  const known = [levelUnsettled(clim, station, day) ? String(clim!.unsettledLevels[station]) : null, cut ? `${cut}-01-01` : null].filter((x) => x !== null);
  return known.sort().at(-1) ?? null;
}

export interface GaugeDeps {
  fetch: Fetch;
  /** the published prefix (feeds/live/): index.json, shards/<hex>.json (the station files), clim.json, temp_history.json */
  feed: Store;
  /** never served: runs/<YYYY-MM>.jsonl, notified.json, roster.json */
  priv: DeletableStore;
  now: Date;
  /** bc_hydrometric_stations.json rows (only `station` and `realtime` are read); else priv `roster.json` */
  roster?: RosterRow[] | null;
  /** the roster file as notices name it (default `data/source/eccc/hydrometric_stations.json`) */
  rosterName?: string;
  notifyUrl?: string | null;
  limit?: number;
  noReleaseCheck?: boolean;
  noForecast?: boolean;
  log?: (s: string) => void;
  sleep?: (ms: number) => Promise<void>;
  /** how often the HYDAT listing is asked (change-aware; default a day) */
  hydatCheckMs?: number;
  /** skip parse/compute/writes for stations whose CSV is not modified (default true; the recorded run passes false) */
  changeAware?: boolean;
  meter?: Meter;
  /** (T2175) `private/feeds/riffle/`, when our own forecast runs (RIFFLE_RUN "on"): its runs are archived for scoring. `show` (RIFFLE_SHOW "on"): it and each of the
   *  Centre's may be picked in the app too. Absent: nothing of it is read or written */
  riffle?: { readonly store: Pick<Store, "get">; readonly show: boolean };
  /** (T2179) `private/feeds/clarity/`, when the app may read how clear the rivers are (SILT_SHOW "on"). Absent: nothing of it is read or written */
  clarity?: ClarityDeps;
}

export interface GaugeSummary {
  asked: number;
  answered: number;
  release: string | null;
  stale: boolean;
  latest: string | null;
  latestError: string | null;
  maintenance: Notice[];
  withPercentile: number;
  /** (T2153) water temperatures: the gauges that sent one this run, those that keep an earlier one, and all of this run's that sent one in the last `TEMP_LAST_MS` */
  temperatures: { read: number; kept: number; known: number };
  /** (T2201) the gauges with Water Survey's mark for ice; `unread`: its table came in no readable form, though the temperatures did */
  iceTold: { marked: number; unread: boolean };
  /** (T550) index entries whose reading is older than `READING_MAX_AGE_MS`: written unranked (`ageGate`) */
  oldReadings: number;
  /** (T1836) impossible numbers taken out of the gauges' files read this run (`withoutImpossible`) */
  refused?: { station: string; numbers: NonNullable<Reading["refused"]> }[];
  /** `deferred` (T633 item 8): records with a gap whose refill was not asked (before DAILY_NOT_BEFORE_UTC_H) */
  archive: { asked: number; filled: number; deferred?: number };
  runArchive: Record<string, any>;
  /** (T1337) the stations whose file this run made (sorted), and how many shard objects that wrote */
  stationFiles: string[];
  shardsWritten: number;
  gapsBeyondWindow: Record<string, string[][]>;
  listSource: "eccc" | "roster";
  forecastRuns: number;
  notify: { sent: string[]; failed: string[]; off: boolean };
  /** change-aware: no new forecast issuance, the last forecast output was reused */
  forecastReused?: boolean;
  /** asked stations with no usable answer this run (fetch failed / unparseable) */
  failed?: string[];
  /** of those, how many kept their last good index entry, marked `stale` */
  carried?: number;
  /** (T2175) the forecasts the index offers by themselves, and why our own is not one of them. Absent: switched off */
  models?: { names: string[] };
  /** (T2175) why our own forecast could not be used this run */
  riffleRefused?: string;
  /** (T2179) the clarity files the index names, and why one is left out. Absent: switched off */
  clarity?: { files: number; /** with the places of its stretches (T2186) */ places?: true; refused?: string[] };
  /** forecast models whose summary query failed (their last good runs were carried) */
  forecastFailed?: string[];
  /** (T1685) "station MODEL" of each forecast CSV that failed (not a 404): asked again next run */
  seriesFailed?: string[];
  /** no station answered: index.json was NOT rewritten (the last good one stands) */
  indexKept?: boolean;
  /** (T550 item 3) ECCC's list shrank past LIST_SHRINK_SHARE against the last index: the roster was asked instead */
  listShrunk?: { was: number; now: number; since: string; until: string };
  /** (T550 item 3) stations with a current reading that were ranked last run and are not now, past RANK_DROP_SHARE:
   *  index.json was NOT rewritten (the climatology is missing a station set or broken; the last good ranks stand) */
  rankDrop?: { lost: number; had: number };
}

const JSON_CT = { contentType: "application/json" };
/** a failed station's last entry is carried while its observation is younger than this (then it drops out) */
export const CARRY_MAX_MS = 3 * DAY_MS;
/** private (T225 follow-up; Python: in the published feed dir) */
export const TEMP_HISTORY = "temp_history.json";
/** (T2128) private: each station's newest water temperature with its time, `{station: [iso, c]}`. The history's samples have no date, so last
 *  winter's warm water spoke for a thermometer that has died since, and New Year's first days had none */
export const TEMP_LAST = "temp_last.json";
/** (T2201) private: the gauges that Water Survey marked as iced, with the time of the marked flow, for a run that it does not answer */
export const ICE_LAST = "ice_last.json";
/** (T2128) a silent thermometer's last word counts for this long */
export const TEMP_LAST_MS = 5 * DAY_MS;

/**
 * (T994 #5) STORED GAUGE STATE: `null` text (no file) is a first run; a body that does not parse, or is not an object,
 * THROWS naming the file — never `{}`, which the run then writes back over months of samples (the temperature history is
 * the only temperature record there is) or a station's year-to-date daily record. The cases:
 * test/fixtures/state-reads.json. The run fails, says why, and the last good file stays.
 */
function storedObject(name: string, t: string | null, shape: string): Record<string, any> | null {
  if (t === null) return null;
  let v: unknown;
  try { v = JSON.parse(t); } catch (e) { throw new Error(`${name} is stored but does not parse (${e instanceof Error ? e.message : String(e)}); fix or delete it`); }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(`${name} is not ${shape}; fix or delete it`);
  return v as Record<string, any>;
}
/** publish.accumulate_temperatures's read: the stored history, `{}` when there is none */
export const tempHistoryOf = (t: string | null): Record<string, Record<string, number[]>> =>
  storedObject(TEMP_HISTORY, t, "{station: {pentad: [samples]}}") ?? {};
/** publish.accumulate_temperatures: today's readings folded into the stored history (`t`, null = none yet), one sample
 *  per station per run, capped FIFO at TEMP_SAMPLES_PER_PENTAD. Throws on a stored history that does not read. */
export function accumulateTemperatures(t: string | null, temps: Map<string, [string, number]>, pent: number): Record<string, Record<string, number[]>> {
  const hist = tempHistoryOf(t);
  const pkey = String(pent);
  for (const [station, [, c]] of temps) {
    const buckets = (hist[station] ??= {});
    const vals = (buckets[pkey] ??= []);
    vals.push(pyRound(c, 2));
    if (vals.length > TEMP_SAMPLES_PER_PENTAD) vals.splice(0, vals.length - TEMP_SAMPLES_PER_PENTAD);
  }
  return hist;
}
/** publish.publish `previous`: a station's last file, null when there is none */
export const stationFileOf = (station: string, t: string | null): Record<string, any> | null =>
  storedObject(`${station}.json`, t, "a station file");
/**
 * (T315) THE RUN'S NEWEST ROWS, FEED-WIDE: `obs.json` beside the index — every station written this run, its `recent`
 * rows of the last `OBS_WINDOW_MS`. A phone reads it on each feed update and keeps every station's last week (the app's
 * `gaugeHistory`), so a gauge it never opened still draws a measured line offline. The window lets a phone that missed
 * a few runs still join its week up. A station not written this run (ECCC said 304) has no new rows to give.
 */
export const OBS_FILE = "obs.json";
/** (T550 item 3) ECCC's list may shrink by this share of the last index's `listed` before it is not believed */
export const LIST_SHRINK_SHARE = 0.2;
/** (T1699) the last ECCC list this feed believed, and since when a much shorter one has come instead */
export const LIST_BELIEVED = "listed.json";
/** (T1699) a much shorter list is believed once it has stayed that short this long: the owner is told at its first run */
export const LIST_SHORT_MS = 48 * 3_600_000;
interface BelievedList { stations: string[]; shortSince?: string }
/** (T550 item 3) the share of last run's ranked stations (reading still current) that may lose their rank before the
 *  run fails and keeps the last index */
export const RANK_DROP_SHARE = 0.5;
export const OBS_WINDOW_MS = 6 * 3_600_000;

/** One run: list, HYDAT check, forecasts, publish, archive, notify. */
export async function runGauges(deps: GaugeDeps): Promise<GaugeSummary> {
  const log = deps.log ?? (() => {});
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const { fetch, feed, priv } = deps;
  const now = deps.now.getTime();
  const rosterName = deps.rosterName ?? ROSTER_PATH;

  let roster = deps.roster ?? null;
  if (!roster) {
    try {
      roster = JSON.parse((await priv.get("roster.json")) ?? "null");
    } catch {
      roster = null;
    }
  }
  const listText = await get(fetch, STATION_LIST);
  const listed = listedStations(listText);
  const kept = (deps.changeAware ?? true) && roster ? await readStored<BelievedList>(priv, LIST_BELIEVED) : null;
  const lastList = Array.isArray(kept?.stations) ? kept!.stations : [];
  let [ids, source] = stationsToAsk(roster ?? [], listed, lastList);
  const drift = roster ? rosterDrift(roster, listed) : null;
  if (!roster) log("  ⚠️  no roster (priv roster.json): no drift check this run");
  if (source === "roster") log(`  ⚠️  ECCC real-time station list unavailable; asking the roster's ${ids.length} realtime stations`);
  if (drift && (drift.joined.length || drift.left.length))
    log(`  roster drift: ECCC now lists ${drift.joined.length} station(s) the roster calls silent (${drift.joined.join(", ")}) and no longer lists ${drift.left.length} it calls live (${drift.left.join(", ")}); the feed follows ECCC, nothing to do.`);
  // (T847) the only owner task: a listed station the roster holds no row for
  if (drift && drift.unknown.length)
    log(`  ⚠️  NEVER-SEEN STATIONS: ECCC lists ${drift.unknown.length} station(s) the roster has no row for (${drift.unknown.join(", ")}); no water can show them until they are matched.`);
  // (T550 item 3) A SHRUNKEN ECCC LIST is not believed: more than LIST_SHRINK_SHARE fewer stations than the last index
  // listed (a truncated hydrometric_StationList.csv gave a 40-station run, recorded ok) → the roster's realtime stations
  // are asked, no drift is announced from the broken list, and the index carries no `listed` (unknown, never "nobody").
  // Change-aware runs only (the recorded run has no list to compare).
  // (T1699) compared with the last BELIEVED list, kept in LIST_BELIEVED: the index of a refused run carries none, so the
  // second short list in a row used to be taken as it came, and most gauges left the app.
  let listShrunk: { was: number; now: number; since: string; until: string } | null = null;
  let drift_ = drift;
  let listed_ = listed;
  if ((deps.changeAware ?? true) && listed && roster) {
    const prevIdx = kept ? null : await readStored<{ listed?: unknown }>(feed, "index.json");   // the first run with this file
    const believed = Array.isArray(kept?.stations) ? lastList : Array.isArray(prevIdx?.listed) ? (prevIdx!.listed as string[]) : [];
    const was = believed.length, short = !!was && listed.size < (1 - LIST_SHRINK_SHARE) * was;
    const since = short ? kept?.shortSince ?? new Date(now).toISOString() : null;
    const refused = since !== null && now - Date.parse(since) < LIST_SHORT_MS;
    const next: BelievedList = refused ? { stations: believed, shortSince: since! } : { stations: [...listed].sort() };
    if (!deps.limit && JSON.stringify(next) !== JSON.stringify(kept)) await priv.put(LIST_BELIEVED, JSON.stringify(next), JSON_CT);
    if (short && !refused) log(`  ⚠️  ECCC's real-time list has stayed at ${listed.size} BC stations since ${since} (it was ${was}): believed from now on`);
    if (refused) {
      listShrunk = { was, now: listed.size, since: since!, until: new Date(Date.parse(since!) + LIST_SHORT_MS).toISOString() };
      [ids, source] = stationsToAsk(roster, null, believed);
      drift_ = null;
      listed_ = null;
      log(`  ⚠️  ECCC's real-time list has ${listed.size} BC stations, the last good list had ${was}: not believed; asking the roster's ${ids.length}`);
    }
  }
  if (deps.limit) ids = ids.slice(0, deps.limit);

  let clim: Record<string, any> | null = null;
  const climText = await feed.get("clim.json");
  // (T609 W5) no envelope = no gauge ranked ("how high for the date"), yet the run used to be recorded ok: now it FAILS
  // before anything is written (the last good index and its ranks stand; the status and digest say why)
  if (climText === null) throw new Error("feeds/live/clim.json is missing: no station could be ranked; nothing written, the last good index stands. Restore it: Actions → \"feeds — HYDAT → climatology → R2\" (upload: true)");
  {
    try { clim = JSON.parse(climText); } catch (e) { throw new Error(`feeds/live/clim.json does not parse (${String(e)}); nothing written`); }
    // KEEP ONLY THE ASKED STATIONS' envelopes and recent years (438 of 1,958: ~21 MB parsed -> ~5 MB); of `stats` the
    // feed reads one number, a level record's years (T1823). The Worker has 128 MB.
    if (clim && typeof clim === "object" && !Array.isArray(clim)) {
      const slim = (o: unknown) => {
        if (!o || typeof o !== "object") return o;
        const out: Record<string, unknown> = {};
        for (const st of ids) if (st in (o as object)) out[st] = (o as Record<string, unknown>)[st];
        return out;
      };
      const levelYears = Object.fromEntries(ids.map((st) => [st, (clim as Record<string, any>).stats?.[st]?.level?.years ?? 0]));
      const levelSince = Object.fromEntries(ids.map((st) => [st, (clim as Record<string, any>).stats?.[st]?.level?.level_since ?? null])); // (T2111)
      clim = { ...clim, levelYears, levelSince, stations: slim(clim.stations), recentYears: slim(clim.recentYears), ratings: slim(clim.ratings) };
      delete clim!.stats;
      delete clim!.levelShifts; // (T550) the owner's list, printed by the build: the feed reads only `ratings`
    }
  }

  let latest: string | null = null;
  let latestError: string | null = null;
  // owner 2026-10-28: the HYDAT listing is asked once a DAY (change-aware), not every run — the last answer stands between
  let hydatCheck: { latest: string | null; at: number } | null = null;
  if ((deps.changeAware ?? true) && !deps.noReleaseCheck) {
    try {
      hydatCheck = JSON.parse((await priv.get(HYDAT_CHECK)) ?? "null");
    } catch {
      hydatCheck = null;
    }
  }
  if (hydatCheck && now - hydatCheck.at < (deps.hydatCheckMs ?? DAY_MS)) latest = hydatCheck.latest;
  else if (!deps.noReleaseCheck) {
    const got = await hydatListing(fetch);
    if ("error" in got) {
      // (T1066) a failed check is REPORTED (a `hydat-check` notice) and NOT cached as "no release": the next run asks again
      latestError = got.error;
      log(`  ⚠️  HYDAT release check FAILED: ${got.error}. The run carries on; the next run asks again.`);
    } else {
      latest = got.latest;
      if (deps.changeAware ?? true) await priv.put(HYDAT_CHECK, JSON.stringify({ latest, at: now }));
    }
  }

  // EVERY STATION FILE IS READ ONCE (Python reads the forecast stations' twice) AND KEPT SLIM: only what the run reads
  // back — `daily` (the record it grows) and the forecast runs that still carry a series (what `withSeries` may carry
  // forward). The whole parsed files are ~48 MB for the province; the Worker has 128 MB.
  const aware = deps.changeAware ?? true;
  // FORECAST REUSE (owner 2026-10-28): the BC River Forecast Centre issues once a day (COFFEE ~09:00 PT, CLEVER in
  // batches 09:30–11:00 PT, ELF ~09:10 PT, not every day). A run whose three layers' `dataLastEditDate` are what the last
  // forecast run saw, on the same local day, reuses that run's forecast output (index ahead/aheadDays/change, the station
  // files' forecasts + change) and only updates the observations. Decided BEFORE the station files are read.
  let reuse = false;
  let sig: Record<string, number | null> | null = null;
  let fstate: ForecastState | null = null;
  if (aware && !deps.noForecast) {
    try {
      fstate = JSON.parse((await priv.get(FORECAST_STATE)) ?? "null");
    } catch {
      fstate = null;
    }
    sig = await forecastSignature(fetch);
    const today = dayOf(centreWall(now));
    reuse = !!(fstate && fstate.rev === rev(GAUGE_REV) && fstate.day === today && sig && sameSig(sig, fstate.sig));
  }
  // (T1337) the station files are kept in 16 shard objects (shards.ts); one write per shard at the end of the run
  const shards = new StationShards(feed, { migrate: { stations: () => stationsKnown(feed, ids) }, log });
  const files = new Map<string, Promise<Prev | null>>();
  const stationFile = (st: string): Promise<Prev | null> => {
    let p = files.get(st);
    if (!p) {
      p = shards.station(st).then((t) => {
        // (T994 #5) a file that is stored but does not read FAILS the run: read as "nothing", the
        // station's year-to-date daily record was rewritten from today's two days
        const f = stationFileOf(st, t);
        if (f === null) return null;
        if (reuse) return { ok: true, daily: f.daily, lastYear: f.lastYear, lastFlow: f.lastFlow, forecastsText: JSON.stringify(f.forecasts ?? {}), change: f.change, changeBy: f.changeBy };
        const keep: Runs = {};
        for (const [m, run] of Object.entries((f.forecasts || {}) as Runs)) if (truthy(run?.series)) keep[m] = run;
        return { ok: true, daily: f.daily, lastYear: f.lastYear, lastFlow: f.lastFlow, keep };
      });
      files.set(st, p);
    }
    return p;
  };

  let fcast: Summary = {};
  let forecastFailed: string[] = [];
  // (T1685) THE SERIES THIS DAY'S STATION FILES STILL LACK: a CSV that failed, or one fetched for a station whose file the
  // run did not make. The reuse runs ask for these again; before, one failed request cost the station its forecast until
  // the Centre's next issue, and nothing said so.
  const lacking: Pair[] = [];
  let fetchedPairs: Pair[] = [];
  let saveState: ((missing: Pair[]) => Promise<void>) | null = null;
  if (reuse) {
    fcast = fstate!.summary;
    log(`  forecast: no new issuance since ${fstate!.at} (layer edit dates unchanged) — last forecast output reused`);
    // a hand run (`limit`) leaves the list alone; one for a station not asked this run stays on it
    const here = new Set(ids);
    const again = deps.limit ? [] : (fstate!.missing ?? []).filter(([st, m]) => here.has(st) && fcast[st]?.[m]);
    const later = (fstate!.missing ?? []).filter(([st]) => !here.has(st));
    if (again.length) {
      const part: Summary = {};
      for (const [st, m] of again) (part[st] ??= {})[m] = fcast[st]![m]!;
      await withSeries(fetch, part, new Set(ids), null, now, log, undefined, lacking);
      for (const [st, m] of again) fcast[st]![m] = part[st]![m]!;
      fetchedPairs = again.filter(([st, m]) => truthy(fcast[st]![m]!.series));
      const state = fstate!;
      saveState = async (missing) => { await priv.put(FORECAST_STATE, JSON.stringify({ ...state, summary: stripSeries(fcast), missing: [...later, ...missing] })); };
    }
  } else if (!deps.noForecast) {
    try {
      const failedModels: string[] = [];
      fcast = await fetchSummary(fetch, log, undefined, failedModels);
      if (failedModels.length) {
        forecastFailed = failedModels;
        // a model whose summary failed keeps its LAST GOOD runs (the last forecast state) instead of vanishing
        if (aware && fstate?.summary) {
          for (const [st, runs] of Object.entries(fstate.summary))
            for (const m of failedModels) if (runs[m]) ((fcast[st] ??= {})[m] = runs[m]!);
          log(`  forecast: ${failedModels.join(", ")} unavailable — their last good runs carried`);
        }
      }
      for (const m of keepFlood(fcast, fstate?.summary, now)) log(`  forecast: ${m} lists no station — its last runs are kept (T1932)`);
      const have: Record<string, Runs> = {};
      const sts = Object.keys(fcast);
      const prevs = await pool(sts, WORKERS, (st) => stationFile(st));
      sts.forEach((st, i) => {
        const f = prevs[i];
        if (f && f.ok) have[st] = f.keep!;
      });
      fcast = await withSeries(fetch, fcast, new Set(ids), have, now, log, undefined, lacking, fetchedPairs);
      for (const f of prevs) if (f) delete f.keep; // carried series now live in `fcast`; the rest is garbage
      if (aware && sig && !deps.limit && Object.keys(fcast).length && !forecastFailed.length) // a partial answer is not saved for reuse
        saveState = async (missing) => { await priv.put(FORECAST_STATE, JSON.stringify({ rev: rev(GAUGE_REV), sig, day: dayOf(centreWall(now)), at: wallIso(now) + "Z", summary: stripSeries(fcast), missing })); };
    } catch (e) {
      log(`  forecast unavailable: ${String(e)}`);
    }
  }

  const own = deps.riffle ? await readRiffle(deps.riffle.store, now, log) : undefined;
  const summary = await publish({ ...(deps.clarity ? { clarity: deps.clarity } : {}), ...(own ? { riffle: own, ...(deps.riffle!.show ? { own } : {}) } : {}), partial: !!deps.limit, fetch, feed, priv, ids, clim, forecast: fcast, latest, latestError, now, listed: listed_, places: stationPlaces(listText), drift: drift_, roster: rosterName, log, sleep, stationFile, shards, aware, reuse, meter: deps.meter });
  // written AFTER the station files, so that what it says they lack is what they lack
  const made = new Set(summary.stationFiles);
  // (and not where the index was kept: the station cache was not written either, so the next run does this one's work again)
  if (saveState && !summary.indexKept) await saveState([...lacking, ...fetchedPairs.filter(([st]) => !made.has(st))]);
  const runs = Object.values(fcast).reduce((n, v) => n + Object.keys(v).length, 0);
  log(`  ✅ ${summary.answered}/${summary.asked} answered, ${summary.withPercentile} with a rank in the record; ${runs} model runs across ${Object.keys(fcast).length} stations`);
  for (const n of summary.maintenance) if (n.kind === "hydat") log(`  ⚠️  A NEWER HYDAT IS OUT: ${n.latest} (envelope is on ${n.current}, noticed ${n.since}). Refresh with: ${n.action}`);
  const notify = await sendDueChecked(summary.maintenance as any, { url: deps.notifyUrl, fetch, state: priv, stateKey: "notified.json", log });
  return { ...summary, listSource: source, forecastRuns: runs, notify, forecastReused: reuse, ...(forecastFailed.length ? { forecastFailed } : {}),
           ...(lacking.length ? { seriesFailed: lacking.map(([st, m]) => `${st} ${m}`) } : {}),
           ...(listShrunk ? { listShrunk } : {}) };
}

// ── forecast reuse ───────────────────────────────────────────────────────────────────────────────────────────────────
export const FORECAST_STATE = "forecast.state.json";
export const HYDAT_CHECK = "hydat.check.json";
interface ForecastState {
  rev: string;
  sig: Record<string, number | null>;
  /** the Centre-local day the output was computed on (a new day recomputes: aheadDays are dated) */
  day: string;
  at: string;
  summary: Summary;
  /** (T1685) the series the station files do not have: a reuse run asks for them again. Absent = none */
  missing?: Pair[];
}
/**
 * (T1932, Dawson 2026-12-25, q-words-105) A FLOOD MODEL'S LIST THAT COMES BACK EMPTY is not read as "no flood forecast here": its last rows are kept in
 * `fcast`, as for a list that fails, until they are out of season (`floodRunOf`). Answers the models it kept.
 */
export function keepFlood(fcast: Summary, last: Summary | null | undefined, now: number): string[] {
  return FLOOD_MODELS.filter((m) => {
    if (Object.values(fcast).some((runs) => runs[m])) return false;
    const kept = Object.entries(last ?? {}).filter(([, runs]) => floodRunOf(runs[m], now));
    for (const [st, runs] of kept) (fcast[st] ??= {})[m] = runs[m]!;
    return kept.length > 0;
  });
}
const LAYERS: Record<string, string> = { CLEVER: "CLM_MapHub_forecast", COFFEE: "coffee_MapHub_forecast", ELF: "MapHub_ELF_Forecast" };
/** each forecast layer's `editingInfo.dataLastEditDate` (one small request per model); null when any is unreadable */
export async function forecastSignature(fetch: Fetch): Promise<Record<string, number | null> | null> {
  const out: Record<string, number | null> = {};
  for (const [m, svc] of Object.entries(LAYERS)) {
    const t = await get(fetch, `https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services/${svc}/FeatureServer/0?f=json`);
    if (!t) return null;
    try {
      const v = JSON.parse(t)?.editingInfo?.dataLastEditDate;
      if (typeof v !== "number") return null;
      out[m] = v;
    } catch {
      return null;
    }
  }
  return out;
}
const sameSig = (a: Record<string, number | null>, b: Record<string, number | null> | undefined) =>
  !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
function stripSeries(f: Summary): Summary {
  const out: Summary = {};
  for (const [st, runs] of Object.entries(f)) {
    out[st] = {};
    for (const [m, run] of Object.entries(runs)) {
      const { series: _s, ...rest } = run;
      out[st]![m] = rest;
    }
  }
  return out;
}
/** a station's forecast runs as issued, whether each is past its time, and the Centre's day they were read on (T1685: the days ahead count from it): what its
 *  stored output was computed from */
const fsigOf = (runs: Runs | undefined, now: number) => dayOf(centreWall(now)) + JSON.stringify(Object.keys(runs || {}).sort().map((m) => [m, runs![m]!.issuedAt ?? null, stale(runs![m]!, now)]));

interface PublishArgs {
  /** (T609 W15) a hand run on a few stations (`?limit=`): their files are written, the feed-wide index / obs never */
  partial?: boolean;
  fetch: Fetch;
  feed: Store;
  priv: DeletableStore;
  ids: string[];
  clim: Record<string, any> | null;
  forecast: Summary;
  latest: string | null;
  /** (T1066) why the HYDAT listing check failed this run, null when it answered or was skipped */
  latestError?: string | null;
  now: number;
  listed: Set<string> | null;
  /** (T2085) where the gauges stand, from ECCC's list; empty: it did not answer, and no gauge is judged by its neighbours this run */
  places: ReadonlyMap<string, GaugePlace>;
  drift: RosterDrift | null;
  roster: string;
  log: (s: string) => void;
  sleep: (ms: number) => Promise<void>;
  stationFile: (st: string) => Promise<Prev | null>;
  /** (T1337) where this run's station files are written (one object per shard, at the end) */
  shards: StationShards;
  aware: boolean;
  reuse?: boolean;
  meter?: Meter;
  /** (T2175) present: each forecast is also published by itself, with our own where it can be used (`models.ts`) */
  own?: OwnForecast;
  /** (T2175) present: our own forecast runs, and is archived for scoring */
  riffle?: OwnForecast;
  /** (T2179) present: how clear the rivers are is published */
  clarity?: ClarityDeps;
}

// ── change-aware runs (owner 2026-10-28) ───────────────────────────────────────────────────────────────────────────
/** The base of the reuse key; every deploy recomputes once anyway (`rev`, io.ts). Bump it to recompute without a deploy. */
export const GAUGE_REV = "2026-10-28.1";
export const STATION_CACHE = "stations.cache.json";
interface Base {
  percentile: Num;
  parameter: string;
  per: Record<string, unknown>;
  observedAt: string;
  forecast: boolean;
  ahead?: unknown;
  aheadDays?: unknown;
  change?: unknown;
  floodLate?: true;
  changeUnknown?: true;
}
interface Cached {
  /** the station's forecast runs (model, issuedAt) its forecast fields were computed from */
  fsig?: string;
  /** the station's non-CSV inputs this run (day, pentad, clim release, forecast runs): its CSV is asked conditionally
   *  only when these are the same as last time */
  ctx: string;
  etag: string | null;
  lm: string | null;
  reading: { at: string; level: Num; discharge: Num; dischargeAt?: string; levelAt?: string };
  base: Base;
  /** (T1841) what each forecast that is not put on the reading says for the hours of this day (`forecastStarts`), for the next run's own reading */
  starts?: Starts;
  /** the flow the forecast fields were worked out with (null: none, or too old to use) */
  flow?: Num;
  /** (T1903) the models whose days were left out for a flow sent long ago (`oldFlowModels`); absent: none */
  old?: readonly string[];
  /** (T1845) its station file was made in ice: no rank in it */
  iced?: true;
  /** (T2175) each forecast's row by itself, before `shownRow`; absent: switched off, or none here */
  by?: KeptRows;
  newest: string | null;
  beyond?: string[][];
}
interface StationCache {
  rev: string;
  st: Record<string, Cached>;
}

/** The index entry, in Python's key order; the temperature parts are this run's (the CSV skip never skips them). */
function composeEntry(b: Base, tC: Num, tAt: string | null, band: string | null, pt: Num): Record<string, any> {
  return {
    percentile: b.percentile,
    parameter: b.parameter,
    ...b.per,
    ...(tC !== null ? { temperatureBand: band } : {}),
    ...(tC !== null && pt !== null ? { temperature: pt } : {}),
    observedAt: b.observedAt,
    ...(tC !== null ? { temperatureC: tC, temperatureAt: tAt } : {}),
    forecast: b.forecast,
    ...(b.ahead !== undefined ? { ahead: b.ahead } : {}),
    ...(b.aheadDays !== undefined ? { aheadDays: b.aheadDays } : {}),
    ...(b.change !== undefined ? { change: b.change } : {}),
    ...(b.floodLate ? { floodLate: true } : {}),
    ...(b.changeUnknown ? { changeUnknown: true } : {}),
  };
}

/** GET with validators: `same` when the server answers 304 Not Modified. */
async function getCond(fetch: Fetch, url: string, etag: string | null, lm: string | null): Promise<{ text: string | null; same: boolean; etag: string | null; lm: string | null }> {
  try {
    const headers: Record<string, string> = { "User-Agent": UA };
    if (etag) headers["If-None-Match"] = etag;
    if (lm) headers["If-Modified-Since"] = lm;
    const r = await fetch(url, { headers, signal: timeout(30_000) });
    if (r.status === 304) return { text: null, same: true, etag, lm };
    if (!r.ok) return { text: null, same: false, etag: null, lm: null };
    return { text: await r.text(), same: false, etag: r.headers.get("etag"), lm: r.headers.get("last-modified") };
  } catch {
    return { text: null, same: false, etag: null, lm: null };
  }
}

/** A previous station file, slimmed (see `stationFile`). */
interface Prev {
  /** (T994 #5) always true: a file that does not read throws (`stationFileOf`) */
  ok: boolean;
  daily?: unknown;
  /** (T2111) the days of last year that the archive does not have yet (`heldLastYear`) */
  lastYear?: unknown;
  /** (T1903) `[day, flow]`, in the file of a gauge that sends no flow now */
  lastFlow?: unknown;
  keep?: Runs;
  /** forecast reuse: the file's `forecasts` block as written, and its `change` */
  forecastsText?: string;
  change?: unknown;
  /** (T2175) and its `changeBy` */
  changeBy?: Record<string, Record<string, any>>;
}

/** publish.publish */
/** The order stations are asked in. A station not refreshed last run (carried `stale`, or dropped from the index after the
 *  carry limit / never in it) goes FIRST, the longest-stale first, then the rest by id — so a host blip or a tripped
 *  breaker (which skips whatever comes last) can never starve the same stations run after run. Nothing about the
 *  breaker is persisted: the index entry is the only state. (owner 2026-10-29) */
export function askOrder(ids: readonly string[], prev: Record<string, any>): string[] {
  const since = (st: string): string | null => {
    const p = prev[st];
    if (!p || typeof p !== "object") return ""; // not in the index: first
    return p.stale ? String(p.staleSince ?? "") : null;
  };
  const rank = (st: string) => since(st);
  return [...ids].sort((x, y) => {
    const rx = rank(x), ry = rank(y);
    if ((rx === null) !== (ry === null)) return rx === null ? 1 : -1;
    if (rx !== ry && rx !== null && ry !== null) return rx < ry ? -1 : 1;
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

async function publish(a: PublishArgs): Promise<Omit<GaugeSummary, "listSource" | "forecastRuns" | "notify">> {
  const { fetch, feed, priv, clim, now, log } = a;
  const forecast = a.forecast || {};
  let before: unknown = null;
  let prevStations: Record<string, any> = {};
  // (T558) absent = a first run; a failed read or a body that does not parse fails the run (readStored): read as empty,
  // the stations that failed this run would be dropped instead of carried
  {
    const j = await readStored<{ maintenance?: unknown; stations?: Record<string, any> }>(feed, "index.json");
    before = j?.maintenance ?? null;
    if (j && j.stations && typeof j.stations === "object") prevStations = j.stations;
  }
  const envelope: Record<string, any> = (clim || {}).stations ?? {};
  const release: string | null = (clim || {}).release ?? null;
  const pent = pentadOf(now);
  const nowDay = dayOf(now);
  const fetchedAt = wallIso(now) + "Z";

  // CHANGE-AWARE: a station whose CSV is "not modified" and whose other inputs are the same as last run keeps its last
  // answers — no parse, no daily merge, no station-file read or write. A station with forecast runs is always
  // recomputed (its `ahead` values are read at this minute).
  let cache: StationCache | null = null;
  if (a.aware) {
    try {
      cache = JSON.parse((await priv.get(STATION_CACHE)) ?? "null");
    } catch {
      cache = null;
    }
    if (!cache || cache.rev !== rev(GAUGE_REV)) cache = { rev: rev(GAUGE_REV), st: {} };
  }
  const nextCache: StationCache = { rev: rev(GAUGE_REV), st: {} };
  // (T633 item 7) the key names the station's envelope, rating and recent years BY CONTENT, not clim's `release`: a
  // clim.json rebuilt on the same HYDAT (the datum-shift cut, 2026-11-11) was not re-ranked for a station whose CSV
  // answered 304 until the UTC day turned
  const climSigs = new Map<string, string>();
  const climSig = (st: string): string => {
    let h = climSigs.get(st);
    if (h === undefined) {
      const c = clim || {};
      h = contentHash(JSON.stringify([envelope[st] ?? null, c.ratings?.[st] ?? null, c.ratingPadM ?? null, c.recentYears?.[st] ?? null,
        c.levelYears?.[st] ?? null, !!c.tidal?.includes(st), c.unsettledLevels?.[st] ?? null]));
      climSigs.set(st, h);
    }
    return h;
  };
  const centreDay = dayOf(centreWall(now));
  // (T1853) and whether the reading may still be used: once it is too old the station is worked out again without it, though its CSV is the same
  const ctxOf = (st: string, at: { flow: boolean; level: boolean }) =>
    contentHash(JSON.stringify([at.flow, at.level, nowDay, pent, release, climSig(st), Object.keys(forecast[st] || {}).length ? (a.reuse ? fsigOf(forecast[st], now) : now) : null,
      // (T2175) a new run of ours, and a new Centre day, work out a gauge that has one; and so does the switch
      ...(a.own ? [a.own.riffle?.flow[st] || a.own.riffle?.level[st] || a.own.riffle?.dam[st] ? [a.own.riffle.madeAt, centreDay] : "models"] : [])]));
  // (T1685) a reuse run that got a series the last file lacks writes that file, whatever the station's own CSV answers
  const gotSeries = (st: string) => !!a.reuse && Object.values(forecast[st] || {}).some((run) => truthy(run.series));
  const unchanged = new Set<string>();
  const validators = new Map<string, { etag: string | null; lm: string | null }>();
  const got = (
    await pool(askOrder(a.ids, prevStations), WORKERS, async (st) => {
      const url = `${BASE}/hourly/BC_${st}_hourly_hydrometric.csv`;
      if (!a.aware) {
        const text = await get(fetch, url);
        return text ? parseHourly(st, text) : null;
      }
      const c = cache!.st[st];
      const cond = c && c.ctx === ctxOf(st, usable(c.reading, now)) && !gotSeries(st);
      const r = await getCond(fetch, url, cond ? c.etag : null, cond ? c.lm : null);
      if (r.same && c) {
        unchanged.add(st);
        return { station: st, ...c.reading, recent: [] } as Reading;
      }
      validators.set(st, { etag: r.etag, lm: r.lm });
      return r.text ? parseHourly(st, r.text) : null;
    })
  )
    .filter((r): r is Reading => r !== null)
    .sort((x, y) => (x.station < y.station ? -1 : x.station > y.station ? 1 : 0)); // ask order is not output order
  if (a.meter) a.meter.sourcesUnchanged += unchanged.size;
  if (a.aware) log(`  unchanged ${unchanged.size} of ${got.length} station CSVs (304): parse, merge and station-file write skipped`);
  const fresh = got.filter((r) => !unchanged.has(r.station));

  // (T1836) a number no gauge can send is a gap in the feed, said to the owner (index.ts) and here
  const refused = fresh.filter((r) => r.refused?.length).map((r) => ({ station: r.station, numbers: r.refused! }));
  for (const x of refused) log(`  REFUSED  ${x.station}: ${x.numbers.length} impossible number(s), ${x.numbers.slice(0, 3).map(([t, q, v]) => `${q} ${v} at ${t}`).join(", ")}`);

  const priorList = await pool(fresh, WORKERS, async (r) => {
    const f = await a.stationFile(r.station);
    // (T2111) one record, last year's held days first: `mergeDaily` takes this year's of it, `heldLastYear` last year's
    return { daily: f && f.ok ? [...((f.lastYear || []) as unknown[][]), ...((f.daily || []) as unknown[][])] : [],
             lastFlow: f && f.ok && Array.isArray(f.lastFlow) ? f.lastFlow as unknown as readonly [string, number] : null };
  });
  const prior = new Map(fresh.map((r, i) => [r.station, priorList[i]!]));

  const seenBy = new Map<string, Means>();
  for (const r of fresh) seenBy.set(r.station, meansOf(r.recent));
  const todayOf = new Map(fresh.map((r) => [r.station, localDay(r.at, nowDay)]));
  const ym = (d: string) => [Number(d.slice(0, 4)), Number(d.slice(5, 7))] as const;

  const gappy = fresh
    .map((r) => r.station)
    .filter((st) => {
      const [y, m] = ym(todayOf.get(st)!);
      const have = mergeDaily(prior.get(st)!.daily, seenBy.get(st)!, y, m);
      return dailyGaps(have, todayOf.get(st)!)[0].length > 0;
    });
  const backfill = new Map<string, Means>();
  let filled = 0;
  // (T633 item 8) ECCC writes the day's first daily CSV into /today/ at about 02:18 UTC; until then every daily file
  // answers 404 (8 or 9 a run, every night since 2026-11-04: the "degraded" on /status). Before DAILY_NOT_BEFORE_UTC_H
  // the refill is NOT ASKED: said in the run log and counted (`archive.deferred`); the gap is still in the station's
  // record, so the first run after the window asks for it.
  const deferred = gappy.length > 0 && new Date(now).getUTCHours() < DAILY_NOT_BEFORE_UTC_H ? gappy.length : 0;
  if (deferred) log(`  daily    ${deferred} station record(s) with a gap NOT refilled this run: ECCC's daily files are absent until about 02:30 UTC; asked again from ${String(DAILY_NOT_BEFORE_UTC_H).padStart(2, "0")}:00 UTC`);
  else if (gappy.length) {
    const res = await pool([...gappy].sort(), ARCHIVE_WORKERS, async (st) => {
      const text = await get(fetch, DAILY(st));
      return [st, text ? dailyMeans(text) : new Map()] as const;
    });
    for (const [st, m] of res) backfill.set(st, m);
    filled = [...backfill.values()].filter((v) => v.size).length;
    log(`  daily    refilled ${filled} of ${gappy.length} station records with a gap from ECCC's 30-day archive`);
  }
  const beyondWindow: Record<string, string[][]> = {};

  const read = await fetchTemperatures(fetch, got.map((r) => r.station), now, a.sleep);
  // accumulate_temperatures
  // T225 follow-up: temp_history.json is STATE (the samples the envelope is built from; the app never reads it), so it
  // lives in the PRIVATE store now. Python publishes it in the feed dir; a legacy public copy is read once, then removed.
  // (T994 #5) a failed read or a body that does not read FAILS the run before anything is written (`tempHistoryOf`)
  let legacyPublic = false;
  let t = await priv.get(TEMP_HISTORY);
  if (t === null) {
    t = await feed.get(TEMP_HISTORY);
    legacyPublic = t !== null;
  }
  const hist = accumulateTemperatures(t, read, pent);
  const lastT = await priv.get(TEMP_LAST);
  const ownLast: Record<string, [string, number]> = storedObject(TEMP_LAST, lastT, "{station: [time, celsius]}")
    // the first run: the history's newest of these days. It has no date, so it is given one too old to be shown as a reading (T2153)
    ?? Object.fromEntries(Object.entries(hist).flatMap(([st, b]) => { const v = (b[String(pent)] ?? b[String(pent - 1)])?.at(-1); return v === undefined ? [] : [[st, [new Date(now - READING_MAX_AGE_MS - 1).toISOString(), v]]]; }));
  for (const [st, [at, c]] of read) ownLast[st] = [at, c];
  for (const [st, [at]] of Object.entries(ownLast)) if (!(new Date(now).getTime() - Date.parse(at) <= TEMP_LAST_MS)) delete ownLast[st];
  await priv.put(TEMP_LAST, JSON.stringify(ownLast), JSON_CT);
  await priv.put(TEMP_HISTORY, JSON.stringify(hist), JSON_CT);
  if (legacyPublic && (feed as DeletableStore).delete) await (feed as DeletableStore).delete!(TEMP_HISTORY);
  const tEnv = temperatureEnvelope(hist);
  // (T2153) WATER OFFICE DID NOT SEND IT: a gauge keeps its last temperature, with the time it was measured, for as long as any reading counts
  // as today's (`readingCurrent`). One run in which Water Office answered HTTP 522 took all 297 off the map. The history above takes what this run
  // read alone: a kept one is not a second measurement
  const temps = new Map(read);
  for (const { station } of got) {
    const last = ownLast[station];
    if (last && !temps.has(station) && readingCurrent(last[0], now)) temps.set(station, last);
  }
  const temperatures = { read: read.size, kept: temps.size - read.size, known: got.filter((r) => r.station in ownLast).length };
  log(`  water temperature: ${read.size} of ${got.length} stations, ${temperatures.kept} more kept from an earlier run  (${Object.keys(tEnv).length} now have enough history for an envelope)`);

  // (T2085) for a gauge with no temperature now. One whose own water was warm in these days is not marked by the others: its thermometer is only silent
  const nearOf = (st: string): IceNear | undefined => {
    if (temps.has(st)) return undefined;
    const near = iceNear(st, a.places, temps), own = ownLast[st]?.[1];
    return own !== undefined && own > ICE_OUT_C ? { ...near, speak: false } : near;
  };

  // (T2201) the gauges that Water Survey says stand in ice. No temperature at all came: Water Office is down, and is not asked again
  const toldNow = read.size ? await fetchIceTold((url) => get(fetch, url), WATEROFFICE, got.map((r) => r.station), now, a.sleep) : { marks: new Map<string, string>(), open: new Set<string>(), answered: new Set<string>() };
  const iceLast = storedObject(ICE_LAST, await priv.get(ICE_LAST), "{station: time}") ?? {};
  const told = keepIceTold(toldNow, iceLast), toldOver = new Set(Object.keys(iceLast).filter((st) => toldNow.open.has(st)));
  log(`  ice      Water Survey marks ${toldNow.marks.size} gauges (${toldNow.answered.size} of ${got.length} answered)`);

  const index: Record<string, any> = {};
  const made: string[] = []; // the stations whose file this run made (their shards are written once, below)
  const obs: Record<string, unknown[]> = {};
  // (T1850) a level the tide moves, averaged over the last tidal day (null: not a whole day of readings): an alert on one moment of the tide
  // rang at each high tide
  const tidal: Record<string, Num> = {};
  let newest: string | null = null;
  for (const r of got) {
    const st = r.station;
    const t0 = temps.get(st);
    const tC0 = t0 ? t0[1] : null;
    const tempParts = (): [Num, string | null, string | null, Num] =>
      tC0 === null ? [null, null, null, null] : [tC0, t0![0], temperatureBand(tC0), percentileOf(tC0, (tEnv[st] || {})[String(pent)])];
    if (unchanged.has(st)) {
      const c = cache!.st[st]!;
      index[st] = iceGate(ageGate(composeEntry(c.base, ...tempParts()), now), prevStations[st], now, farModels(c.starts, now, c.flow ?? null), nearOf(st), iceToldCurrent(told.get(st), now) ? "ice" : toldOver.has(st) ? "over" : undefined);
      // (T1845) its file says ice as it did when it was made: where that is no longer so, the next run asks for the station whole and makes it again
      nextCache.st[st] = !!index[st].ice === !!c.iced ? c : { ...c, ctx: "" };
      if (c.beyond) beyondWindow[st] = c.beyond;
      if (c.newest && (!newest || c.newest > newest)) newest = c.newest;
      continue;
    }
    let have: Record<string, any> = envelope[st] || {};
    // (T550 item 2) a live level off the record's rating is on another datum: no level ranked this run
    const rated = r.pair === undefined ? [r.level, r.discharge] as const : r.pair ?? [null, null] as const; // (T1685) of ONE row
    // (T1823) the flood rule (its last days) only where the level record is long enough for a moved zero to have been found in it
    const flood = ((clim || {}).levelYears?.[st] ?? 0) >= FLOOD_MIN_LEVEL_YEARS;
    const offDatum = "level" in have && (levelUnsettled(clim, st, todayOf.get(st)!) || !levelOnRating((clim || {}).ratings?.[st], rated[1], rated[0], (clim || {}).ratingPadM,
      flood ? todayOf.get(st)! : undefined, mergeDaily(prior.get(st)!.daily, seenBy.get(st)!, ...ym(todayOf.get(st)!)))
      || (r.discharge === null && !levelAloneOnRating((clim || {}).ratings?.[st], r.level, (clim || {}).ratingPadM, prior.get(st)!.daily, flood)));
    if (offDatum) {
      const { level: _lv, ...rest } = have;
      have = rest;
    }
    // (T1827) where the tide moves the level, a whole tidal day's average is ranked, never one moment of it
    const rankedLevel = r.level !== null && clim?.tidal?.includes(st) ? tidalMean(r.recent) : r.level;
    const param = shownParameter(have, r.discharge, r.level);
    // (T550 item 5) publish.rank_when: ranked on the reading's OWN local date (noon UTC of it), never now's UTC day
    const rankedAt = rankWhen(todayOf.get(st)!);
    const band = bandFor(have[param], rankedAt);
    const observed = param === "level" ? rankedLevel : r.discharge;
    const t = temps.get(st);
    const tAt = t ? t[0] : null;
    const tC = t ? t[1] : null;
    const flowEnv = have.discharge;
    const rankDay: Rank | null = truthy(flowEnv) ? (v, d) => percentileOf(v, bandFor(flowEnv, rankWhen(d))) : null;
    const runs = forecast[st];
    // (T1853) THE FORECASTS ARE PUT ON A READING OF NOW ONLY: one past the limit is no start for a day ahead. `ageGate` hides it as a reading;
    // here it is not used as one either, so a model that needs it (`PEAK_MODELS`) has no days until the gauge reports again, and the others stay
    const use = usable(r, now), flowNow = use.flow ? r.discharge : null, levelNow = use.level ? r.level : null;
    const cprev = a.reuse ? cache?.st[st] : undefined;
    const prevFile = a.reuse ? await a.stationFile(st) : null;
    // (T1685) and never for a run scaled by the gauge's own reading (`PEAK_MODELS`, COFFEE): its days' ranks follow the river, so
    // a reused block said the morning's place all day. Nor where the flow is not the one it was worked out with (T1853: none, once the
    // reading is too old), for the ranks of the change are the reading's too; nor from a file made in ice, whose change has no ranks
    // (T1903) the last flow it sent: from its record, else what its last file says, for the record starts again each January
    const sent = lastFlow([...prior.get(st)!.daily, ...[...seenBy.get(st)!].map(([d, [lv, q]]) => [d, lv, q])]) ?? prior.get(st)!.lastFlow;
    const onOldOf = (s: Starts | undefined) => oldFlowModels(s ?? { from: 0, flow: {} }, flowNow, sent, nowDay);
    const reuseF = !!(cprev && cprev.fsig === fsigOf(runs, now) && prevFile?.ok && prevFile.forecastsText !== undefined
      && cprev.flow === flowNow && !cprev.iced && String(cprev.old ?? "") === String(onOldOf(cprev.starts)) && (!a.own || cprev.by) && !gotSeries(st) && !PEAK_MODELS.some((m) => runs?.[m]));
    const high = flowNow === null ? null : dayHigh(r.recent, now);   // (T2082) has today's forecast peak been?
    let changed: ReturnType<typeof stationChange>;
    if (reuseF) changed = [{}, null, null] as unknown as ReturnType<typeof stationChange>;
    else if (a.reuse && prevFile?.ok && prevFile.forecastsText !== undefined) {
      // reuse run, but this station has no stored output that stands (new, its cache entry gone, a run scaled by the reading,
      // or a series that came late): its runs WITH series are in its last station file — compute from those
      const fromFile = JSON.parse(prevFile.forecastsText) as Runs;
      const withSer: Runs = {};
      for (const [m, run] of Object.entries(runs || {})) withSer[m] = !run.series && fromFile[m]?.issuedAt === run.issuedAt && fromFile[m]?.series ? { ...run, series: fromFile[m]!.series } : run;
      forecast[st] = withSer;
      changed = stationChange(withSer, now, flowNow, rankDay, high);
    } else changed = stationChange(runs, now, flowNow, rankDay, high);
    const runsNow = forecast[st];
    const per: Record<string, any> = {};
    for (const q of ["discharge", "level"]) {
      const v = q === "level" ? rankedLevel : r.discharge;
      const p = percentileOf(v, bandFor(have[q], rankedAt));
      if (p !== null) per[q] = p;
    }
    if (tC !== null) {
      per.temperatureBand = temperatureBand(tC);
      const pt = percentileOf(tC, (tEnv[st] || {})[String(pent)]);
      if (pt !== null) per.temperature = pt;
    }
    const starts = reuseF ? cprev!.starts : forecastStarts(runsNow, now);
    const far = farModels(starts, now, flowNow);
    const onOld = onOldOf(starts);
    const silent = silentPeaks(runsNow, now, flowNow, rankDay, high);   // (T2113) none in a reused block: no peak model is in one
    const daysRanked = reuseF ? ((cprev!.base.ahead as Record<string, any>) ?? {}) : forecastPercentiles(runsNow, have, now, { discharge: flowNow, level: levelNow }, silent);
    const doubted = [...far, ...offStepModels(daysRanked["1"], flowNow === null ? null : per.discharge ?? null).filter((m) => m in (starts?.flow ?? {}) && !far.includes(m))];
    const ahead = withoutFlowOf(markDaysFar(daysRanked, doubted), onOld);
    const ranked: Record<string, any> = { aheadDays: reuseF ? (cprev!.base.aheadDays ?? null) : forecastDays(runsNow, now, flowNow, rankDay, silent),
      change: markFar(reuseF ? (cprev!.base.change as Record<string, any> | undefined) : changed[2], doubted) };
    const { aheadDays: days, change: idxChange } = onOld.length ? offReading(ranked, (m) => onOld.includes(m)) : ranked;
    const hasRun = reuseF ? cprev!.base.forecast : Object.values(runsNow || {}).some((run) => truthy(run.series));
    const unknown = reuseF ? cprev!.base.changeUnknown === true : !changed[2] && changeUnknown(runsNow, now);
    index[st] = {
      percentile: percentileOf(observed, band),
      parameter: param,
      // (T830) what the reading carries, ranked or not (publish.live_quantities)
      reports: liveQuantities(r.discharge, r.level, offDatum),
      // (T1850) the tide moves its level: an alert on it goes by the average (`obs.json`'s `tidal`), and its form says so
      ...(clim?.tidal?.includes(st) ? { tidal: true } : {}),
      ...per,
      observedAt: r.at,
      ...stampsOf(r),
      ...(tC !== null ? { temperatureC: tC, temperatureAt: tAt } : {}),
      forecast: hasRun,
      // (T1853) empty where a record is there and the reading is too old: no `ahead` at all says "no past years to compare with"
      // (T1904) and for a gauge with a level record alone, whose level forecast is ELF's: there are past years, and no day it can be asked about
      ...(Object.keys(ahead).length || (hasRun && !truthy(flowEnv) && truthy(have.level)) || (truthy(flowEnv) && (!use.flow || onOld.length)) ? { ahead } : {}),
      ...(days ? { aheadDays: days } : {}),
      ...(idxChange ? { change: idxChange } : {}),
      // (T1952) why it has no change: the page says that the flood forecast is late or missing. A reuse run holds no series to tell it from
      ...(!idxChange && (reuseF ? cprev!.base.floodLate : floodLate(runsNow, now)) ? { floodLate: true } : {}),
      // (T2082) nor "no forecast" where one runs that can't tell the way
      ...(!idxChange && unknown ? { changeUnknown: true } : {}),
    };
    // (T1845) the cache keeps the entry without the ice mark: the next run asks again, with its own water temperature
    const plain = index[st] = ageGate(index[st], now);
    index[st] = iceGate(plain, prevStations[st], now, far, nearOf(st), iceToldCurrent(told.get(st), now) ? "ice" : toldOver.has(st) ? "over" : undefined);
    // (T2175) each forecast by itself. Where the joined one was reused its parts stand too: same runs, same day, same flow
    const by: Record<string, Alone> = {};
    const ownRun = a.own?.riffle ? riffleRun(a.own.riffle, st) : null;
    if (a.own) {
      const g: GaugeNow = { now, flow: flowNow, rankNow: flowNow === null ? null : per.discharge ?? null, envelope: truthy(flowEnv) ? flowEnv : undefined, rank: rankDay, high, lastFlow: sent, today: nowDay, level: { now: levelNow === null ? null : rankedLevel, silent: r.level === null || now - Date.parse(r.levelAt ?? r.at) > FLOW_SILENT_DAYS * 24 * HOUR, envelope: truthy(have.level) ? have.level : undefined } };
      if (reuseF) for (const [m, row] of Object.entries(cprev!.by?.rows ?? {})) { if (m in MODELS) by[m] = again(m, row, prevFile!.changeBy?.[m] ?? null, far); }
      else for (const [m, run] of Object.entries(runsNow || {})) if (truthy(run.series)) by[m] = alone(m, run, g);
      if (ownRun) {
        const ours = a.own.riffle!, told = !Object.hasOwn(ours.flow, st) ? aloneLevel(ownRun, g) : ours.ice.has(st) ? aloneInIce(ownRun, g) : alone(OWN_MODEL, ownRun, g);
        by[OWN_MODEL] = ours.unsure.has(st) ? doubtful(told) : told;
      }
      const dam = a.own.riffle && Object.hasOwn(a.own.riffle.dam, st) ? a.own.riffle.dam[st]! : null;
      if (dam) by[OWN_MODEL] = withDam(dam, centreDay, by[OWN_MODEL]);
    }
    const ownShown = ownRun !== null && (!index[st].ice || !!a.own?.riffle?.ice.has(st));
    const changeBy = Object.fromEntries(Object.entries(by).flatMap(([m, { change: c }]) => (c && (m !== OWN_MODEL || ownShown) ? [[m, index[st].ice ? withoutRanks(c) : c]] : [])));
    const seen: Means = new Map(seenBy.get(st)!);
    for (const [k, v] of backfill.get(st) || []) seen.set(k, v);
    const day = todayOf.get(st)!;
    const [y, m] = ym(day);
    const daily = mergeDaily(prior.get(st)!.daily, seen, y, m);
    const lastYear = heldLastYear(prior.get(st)!.daily, daily, y, (clim || {}).recentYears?.[st], levelZeroFrom(clim, st, day));
    const old = dailyGaps(daily, day)[1];
    if (old.length) beyondWindow[st] = dayRuns(old);

    const forecasts: Record<string, any> = {};
    for (const mdl of Object.keys(runsNow || {}).sort()) {
      const run = runsNow![mdl]!;
      forecasts[mdl] = mdl in changed[0] ? { ...run, change: changed[0][mdl] } : run;
    }
    const stChange0 = markFar(reuseF ? (prevFile!.change as Record<string, any> | undefined) : changed[1], doubted);
    // (T1845) its ranks are worked out from the reading, as the index's are
    const stChange = stChange0 && (index[st].ice || onOld.length) ? withoutRanks(stChange0) : stChange0;
    const FC = "\u0000forecasts\u0000";
    let text = JSON.stringify({
      format: GAUGE_FEED_FORMAT,
      minAppVersion: FEED_MIN_APP.gaugeFeed,   // (T676 item 2) every gauge file: the background alert check reads obs alone
      fetchedAt,
      station: st,
      now: { discharge: r.discharge, level: r.level, at: r.at, ...stampsOf(r), percentile: index[st].percentile, parameter: index[st].parameter, ...(index[st].ice ? { ice: true } : {}) },
      recent: r.recent,
      daily,
      ...(lastYear.length ? { lastYear } : {}),
      priorYears: ((clim || {}).recentYears ?? {})[st] ?? null,
      forecasts: reuseF ? FC : forecasts,
      ...(stChange ? { change: stChange } : unknown ? { changeUnknown: true } : {}),
      ...(flowNow === null && sent ? { lastFlow: sent } : {}),
      ...(Object.keys(changeBy).length ? { changeBy } : {}),
      ...(ownShown ? { ownForecasts: { [OWN_MODEL]: { ...ownRun, ...damWords(by[OWN_MODEL]?.row), ...(by[OWN_MODEL]?.own ? { change: by[OWN_MODEL].own } : {}) } } } : {}),
    });
    if (reuseF) text = text.replace(JSON.stringify(FC), () => prevFile!.forecastsText!); // the stored block, verbatim
    await a.shards.put(st, text);
    made.push(st);
    const newRows = (r.recent ?? []).filter((row: any) => now - Date.parse(row[0]) <= OBS_WINDOW_MS);
    if (newRows.length) obs[st] = newRows;
    if (newRows.length && r.level !== null && clim?.tidal?.includes(st)) tidal[st] = rankedLevel === null ? null : pyRound(rankedLevel, 3);
    if (prevFile) delete prevFile.forecastsText;
    prior.delete(st);
    seenBy.delete(st);
    backfill.delete(st);
    const stamps = [newest, ...(reuseF ? [cprev!.newest] : Object.values(changed[0]).map((c: any) => c.issuedAt))].filter((x) => truthy(x)) as string[];
    newest = stamps.length ? stamps.reduce((a2, b2) => (b2 > a2 ? b2 : a2)) : newest;
    if (a.aware) {
      const own = reuseF ? (cprev!.newest ? [cprev!.newest] : []) : (Object.values(changed[0]).map((c: any) => c.issuedAt).filter((x) => truthy(x)) as string[]).sort();
      const { temperatureBand: _b, temperature: _t, temperatureC: _c, temperatureAt: _a, percentile, parameter, observedAt, forecast: fc, ahead: ah, aheadDays: ad, change: ch, floodLate: late, changeUnknown: noWay, ...perQ } = plain;
      const base: Base = { percentile, parameter, per: perQ, observedAt, forecast: fc };
      if (ah !== undefined) base.ahead = ah;
      if (ad !== undefined) base.aheadDays = ad;
      if (ch !== undefined) base.change = ch;
      if (late) base.floodLate = true;
      if (noWay) base.changeUnknown = true;
      const v = validators.get(st) ?? { etag: null, lm: null };
      nextCache.st[st] = {
        ctx: ctxOf(st, use), fsig: fsigOf(runs, now), etag: v.etag, lm: v.lm, reading: { at: r.at, level: r.level, discharge: r.discharge, ...stampsOf(r) }, base, starts, flow: flowNow, ...(onOld.length ? { old: onOld } : {}), ...(index[st].ice ? { iced: true } : {}),
        ...(Object.keys(by).length ? { by: { day: centreDay, ...(by[OWN_MODEL] ? { madeAt: a.own!.riffle!.madeAt } : {}), rows: Object.fromEntries(Object.entries(by).map(([m, x]) => [m, x.row])) } } : {}),
        newest: own.length ? own[own.length - 1]! : null, ...(beyondWindow[st] ? { beyond: beyondWindow[st] } : {}),
      };
    }
  }
  // (T1337) the station files, one conditional write per shard a station changed in
  const shardsWritten = await a.shards.flush();
  log(`  shards   ${shardsWritten} shard object(s) written for ${got.length - unchanged.size} station file(s)`);
  // ROBUSTNESS (owner 2026-10-28, change-aware runs only; the Python drops them): a station asked but not answered this
  // run keeps its last good index entry, marked `stale` (+ `staleSince`), for up to CARRY_MAX_MS of observation age;
  // its station file is untouched and its cache entry kept (next run asks with the same validators).
  const answered = new Set(got.map((r) => r.station));
  const failed = [...a.ids].filter((st) => !answered.has(st)).sort();
  let carried = 0;
  if (a.aware) {
    for (const st of failed) {
      const p = prevStations[st];
      const obs = p && typeof p.observedAt === "string" ? Date.parse(/(Z|[+-]\d\d:?\d\d)$/i.test(p.observedAt) ? p.observedAt : p.observedAt + "Z") : NaN;
      if (!p || !(now - obs < CARRY_MAX_MS)) continue;
      // (T1952) its last row can say that a flood forecast is late which this run got
      const { floodLate: was, changeUnknown: noWay, ...last } = p;
      const late = a.reuse ? was : !p.change && floodLate(forecast[st], now);
      index[st] = ageGate({ ...last, ...(late ? { floodLate: true } : noWay ? { changeUnknown: true } : {}), stale: true, staleSince: p.staleSince ?? fetchedAt }, now);
      if (cache?.st[st]) nextCache.st[st] = cache.st[st]!;
      carried++;
    }
    if (failed.length) log(`  ⚠️  ${failed.length} station(s) not answered; ${carried} kept their last good entry (stale)`);
  }
  // (T550 item 3) RANKS LOST, NOT READINGS: a station whose reading is current, ranked last run and unranked now. Past
  // RANK_DROP_SHARE the envelope this run read is broken or missing stations (a clim.json for another roster), and
  // the last good index stands — an old reading's lost rank (the age gate) is not counted here
  let had = 0, lost = 0;
  if (a.aware)
    for (const [st, e] of Object.entries(index)) {
      const p = prevStations[st];
      if (!p || p.percentile === null || p.percentile === undefined || !readingCurrent(e.observedAt, now)) continue;
      had++;
      if (e.percentile === null && !e.ice) lost++; // (T1845) a cold night takes many ranks at once: that is the ice, not a broken record
    }
  const rankDrop = a.aware && had >= 20 && lost > RANK_DROP_SHARE * had ? { lost, had } : null;
  if (rankDrop) log(`  ⚠️  ${lost} of ${had} stations ranked last run lost their rank with a current reading: index.json kept`);
  const indexKept = (a.aware && got.length === 0) || !!a.partial || rankDrop !== null;
  if (a.aware && !indexKept) await priv.put(STATION_CACHE, JSON.stringify(nextCache));

  let archived: Record<string, any>;
  try {
    archived = await appendRuns(priv, withOwnRuns(forecast, a.riffle), now, new Map(got.map((r) => [r.station, r.discharge])));
  } catch (e) {
    archived = { added: 0, error: String(e) };
  }
  log(`  runs     ${archived.added ?? 0} new run(s) archived for scoring${archived.error ? ` (${archived.error})` : ""}`);

  const staleRelease = Boolean(a.latest && release && a.latest !== release);
  const maintenance = maintenanceNotices({ release, latest: a.latest, drift: a.drift, previous: before, at: fetchedAt, roster: a.roster, checkError: a.latestError ?? null });
  // (T2175) each forecast by itself, from the rows the cache holds (an unchanged or a carried gauge has its last ones). Written before the index that names it
  const offered = a.own && offer(Object.fromEntries(Object.entries(index).map(([st, e]) => {
    const c = nextCache.st[st], far = farModels(c?.starts, now, c?.flow ?? null);
    return [st, Object.fromEntries(rowsNow(c?.by, centreDay, a.own!).flatMap(([m, row]) => { const x = shownRow(m, row, e, now, far); return x ? [[m, x]] : []; }))];
  })));
  // (T2213) what stands above a gauge is a fact of the gauge: told in the index, which a phone keeps, whether or not our own forecast is shown
  const ours = (offered?.models[OWN_MODEL] as { stations: Record<string, { warning?: { by: string } }> } | undefined)?.stations;
  for (const [st, e] of Object.entries(index)) index[st] = withDamAbove(st, e, ours?.[st]);
  if (offered && !indexKept) await feed.put(MODELS_FILE, JSON.stringify({ format: GAUGE_FEED_FORMAT, minAppVersion: FEED_MIN_APP.gaugeFeed, fetchedAt, models: offered.models }), JSON_CT);
  const clear = a.clarity && !indexKept ? await publishClarity(a.clarity, feed, now, log) : undefined;
  if (!indexKept) await feed.put("index.json", JSON.stringify({
    format: GAUGE_FEED_FORMAT,
    minAppVersion: FEED_MIN_APP.gaugeFeed,   // (T676 item 2) the oldest app that reads it
    fetchedAt,
    // T225 follow-up: written ONCE. Python's dict literal names it twice and the second (T52: the newest issue among the
    // runs with a `change` block) silently replaced the first; the app's Forecasts line (T68) means the newest run
    // feed-wide, which is what this is.
    forecastIssuedAt: newestForecastIssue(forecast),
    forecastOldestAt: oldestForecastIssue(forecast, now),   // (T2106) what the app says and judges the forecasts' age by
    hydat: { release, latest: a.latest, stale: staleRelease, ...(a.latestError ? { checkError: a.latestError } : {}) },
    maintenance,
    ...(newest ? { forecastAttribution: ATTRIBUTION } : {}),
    ...(offered ? { models: offered.names } : {}),
    ...(clear?.refs.length ? { clarity: clear.refs } : {}), ...(clear?.places.length ? { clarity_places: clear.places } : {}),
    stations: index,
    ...(a.listed !== null ? { listed: [...a.listed].sort() } : {}),
  }), JSON_CT);
  // (T2201) with the index only: a run that writes none must not use up the word that a gauge's ice is over
  if (!indexKept) await priv.put(ICE_LAST, JSON.stringify(Object.fromEntries(told)), JSON_CT);
  // (T597 item 3) A STATION NOT REWRITTEN THIS RUN (its CSV answered 304, or it was carried) keeps the rows the last
  // obs.json gave it that are still inside the window: a run where every CSV was unchanged wrote an obs.json with 0
  // stations (staging 2026-11-10 03:35Z), and a phone that missed the run before lost those rows
  if (a.aware && !indexKept) {
    const prevObs = await readStored<{ stations?: Record<string, unknown>; tidal?: Record<string, Num> }>(feed, OBS_FILE);
    for (const [st, rows] of Object.entries(prevObs?.stations ?? {})) {
      if (obs[st] || !(st in index) || !Array.isArray(rows)) continue;
      const keep = rows.filter((row: any) => Array.isArray(row) && now - Date.parse(row[0]) <= OBS_WINDOW_MS);
      if (keep.length) obs[st] = keep;
      if (keep.length && prevObs?.tidal && st in prevObs.tidal) tidal[st] = prevObs.tidal[st]!;
    }
  }
  const offRecord = offRecordStations(obs, index, now);
  // (T1845) and, for the alert check too, whose reading ice can lift
  const ice = Object.keys(obs).filter((st) => index[st]?.ice).sort();
  if (!indexKept) await feed.put(OBS_FILE, JSON.stringify({ format: GAUGE_FEED_FORMAT, minAppVersion: FEED_MIN_APP.gaugeFeed, fetchedAt, windowHours: OBS_WINDOW_MS / 3_600_000, stations: obs, offRecord, ice, tidal }), JSON_CT);

  return {
    asked: a.ids.length, answered: got.length, release, stale: staleRelease, latest: a.latest, latestError: a.latestError ?? null, maintenance,
    withPercentile: Object.values(index).filter((v) => v.percentile !== null).length,
    oldReadings: Object.values(index).filter((v) => !readingCurrent(v.observedAt, now)).length,
    ...(refused.length ? { refused } : {}),
    ...(a.own ? { models: { names: offered?.names ?? [] } } : {}),
    ...(clear ? { clarity: { files: clear.refs.length, ...(clear.places.length ? { places: true as const } : {}), ...(clear.refused.length ? { refused: clear.refused } : {}) } } : {}),
    ...(a.riffle && !a.riffle.riffle ? { riffleRefused: a.riffle.why } : {}),
    temperatures,
    iceTold: { marked: [...told.values()].filter((at) => iceToldCurrent(at, now)).length, unread: read.size > 0 && got.length > 0 && toldNow.answered.size === 0 },
    archive: { asked: deferred ? 0 : gappy.length, filled, ...(deferred ? { deferred } : {}) },
    runArchive: archived,
    stationFiles: made.sort(),
    shardsWritten,
    gapsBeyondWindow: beyondWindow,
    ...(a.aware ? { failed, carried, indexKept } : {}),
    ...(rankDrop ? { rankDrop } : {}),
  };
}
