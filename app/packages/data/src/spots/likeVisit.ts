/**
 * "Like your visit?" (T51): the inputs to core's `likeDay`, gathered — the visit's from the spot's FROZEN record, the
 * coming days' from the live feed and the Open-Meteo forecast — and the last fetched forecast kept, so the strip works
 * offline and says how old it is.
 *
 * THE FEED IS READ, NEVER RE-FETCHED. The coming days' flow is the feed index's own percentiles (now, and the `ahead`
 * block the Conditions horizons read), through `reading` — the one function the map and the panel read a station's
 * percentile with. The index is the same cached object every other surface asks for.
 *
 * STATION AGAINST STATION. The visit's flow is the spot's own gauge's DISCHARGE percentile that day (its row in the
 * frozen donor panel, which was asked in discharge; else its reading when that reading was a discharge only), and
 * each coming day's is the same station's. A level is never read here (decisions.md, "Gauges and flow").
 *
 * EVERY FORECAST DAY HAS ITS OWN FLOW (T171). The feed ranks each of the next ten days (`aheadDays`: the day's mean,
 * the model per day by the publisher's one rule), so +2 and +4 carry flow like the rest. A day NO model reaches has no
 * flow and is scored on the weather alone, said — never filled from a neighbour. A day ELF made carries its model, and
 * the strip says it is a low-water forecast. A feed from before T171 (no `aheadDays`) is read at its four horizons, as
 * T51 did, until it is republished.
 */
import { bcHour, bcNow, recordOfOtherDay, reported, DAY_HORIZONS, LIKE_RAIN_DAYS, shiftDay, wallIso, type LikeConditions } from "@app/core";
import { spotReadingFigure } from "./words";
import { dayFlowOf, dayFlowStation, readingIsTheDays } from "./dayFlow";
import { atItsHour } from "./hourFlow";
import { reading } from "../panel";
import { windowHours } from "./weather";
import type { VisitSpot } from "./model";

/** The forecast the coming days' weather is read from: daily rain (with the past days the rain window needs) and
 *  hourly air, wind and cloud, each on the PLACE's local clock ("2026-10-24", "2026-10-24T09:00"). */
export interface WeatherAhead {
  days: { date: string; precipMm: number | null }[];
  hours: { at: string; tempC: number | null; windKph: number | null; cloudPct: number | null;
           /** absent on a forecast cached before T284 */ pressureHpa?: number | null }[];
}

/** The station rows `reading` reads, as the feed's index carries them. */
type IndexRow = Parameters<typeof reading>[0];
export interface LikeIndex { fetchedAt?: string; stations: Readonly<Record<string, IndexRow>> }

/** What was last fetched for one spot, each half with when it was fetched: the weather by the device's clock, the flow by its index's own time (T2030). */
export interface LikeFetched {
  weather: WeatherAhead | null;
  weatherAt: number | null;
  /** The station's discharge percentile by LOCAL day, for the days the feed ranks (today, and each forecast day). */
  flow: Record<string, number | null> | null;
  /** Which model forecast each day's `flow` (T171), and whether it is the low-water model; absent on an older cache. */
  flowModels?: Record<string, FlowModel> | null;
  flowAt: number | null;
  /**
   * The local day `flow`'s reading NOW (horizon 0) is for — the index's own day, which is not always the device's
   * today (a feed published yesterday, a cache fetched yesterday). Only that day's flow is "now"; every other day's
   * is a forecast. Null when no flow was fetched; absent on a cache from before this was kept (read as a forecast).
   */
  flowNow?: string | null;
}

/** The model behind a forecast day's flow (T171): its name as the feed carries it, and `lowWater` when it is ELF's. */
export interface FlowModel { model: string; lowWater?: true; /** (T2117) the feed marks its flow as starting far from the reading */ far?: true; /** and the two flood forecasts of the day stand apart */ apart?: true }

export const NOTHING_FETCHED: LikeFetched =
  { weather: null, weatherAt: null, flow: null, flowAt: null, flowNow: null };

/** The station the visit's flow is from, and the coming days' too. */
export const likeStation = (spot: VisitSpot): string | null => dayFlowStation(spot);

/**
 * The visit's hour of day, local: "09:00". The weather is compared at this hour. (T2036) The whole hour nearest the visit, as its
 * table and box (`windowHours`): 8:45 is 09:00. After 23:30 it stays 23:00, the last hour of the visit's own day.
 */
export function visitHour(spot: Pick<VisitSpot, "visitedAt">): string {
  return `${String(Math.max(bcHour(spot.visitedAt), bcHour(windowHours(spot.visitedAt)[1]))).padStart(2, "0")}:00`;   // (owner 2026-11-04) the B.C. hour, as everywhere
}

/** The visit's conditions, from the frozen record only. */
export function visitConditions(visit: VisitSpot): LikeConditions {
  const spot = atItsHour(visit);   // (T1927)
  const station = likeStation(spot);
  // (T1927) never a panel of another time than the reading: the evening's, or one filled in later as the whole day's mean
  const row = station && !spot.panelLate && spot.panelDay?.state !== "day" ? spot.panel?.rows.find((r) => r.station === station) : undefined;
  const r = spot.reading;
  // the panel was asked in discharge (capture.ts `panelFor`); a bare reading's percentile is a flow only when the
  // reading shows a discharge (core `shownParameter` through `spotReadingFigure`, T106) — a legacy spot that declares
  // nothing and holds only a level ranked that level, never a flow
  const taken = row?.percentile ?? (r && spotReadingFigure(r)?.quantity === "discharge" ? r.percentile : null);
  // THE VISIT DAY'S FLOW (T170): the frozen reading only when it was taken ON that day; else the day's own record,
  // filled in (`dayFlow`), else none — never the reading of the day the spot happened to be saved on
  const df = dayFlowOf(spot);
  const flow = readingIsTheDays(spot) ? taken : df?.state === "filled" ? df.percentile : null;
  // (T1701) a record of the day the visit had before its day was changed says nothing of this day: not recorded, as the page says
  const other = recordOfOtherDay(spot) !== null;
  const w = other ? null : spot.weather;
  const lead = other ? null : spot.leadUp?.weather ?? null;
  const last = lead ? lead.slice(-LIKE_RAIN_DAYS) : [];
  const rain = last.length === LIKE_RAIN_DAYS && last.every((d) => d.precipMm !== null)
    ? last.reduce((s, d) => s + d.precipMm!, 0) : null;
  return {
    flow,
    tempC: w?.window?.at?.tempC ?? w?.tempC ?? null,
    rainMm: rain,
    windKph: w?.window?.at?.windKph ?? w?.windKph ?? null,
    cloudPct: w?.window?.at?.cloudPct ?? null,
    pressureHpa: w?.window?.at?.pressureHpa ?? w?.pressureHpa ?? null,
  };
}

/**
 * THE ONE READ OF A STATION'S COMING FLOW for the strip: its discharge percentile now, keyed by the index's own day
 * (`fetchedAt`; the device's day when it carries none), and each forecast day's — `aheadDays` keyed by its own dates
 * (T171), else, on a feed from before it, the four horizons counted from now. With the model behind each forecast
 * day. Null when the station is not in the index — the feed does not carry it.
 */
export function flowAhead(index: LikeIndex, station: string, now: number):
  { flow: Record<string, number | null>; models: Record<string, FlowModel> } | null {
  const row = index.stations[station];
  if (!row) return null;
  const base = indexDay(index, now);
  const days = row.aheadDays;
  if (!days) {
    const today = bcNow(now);   // (T1689) the index's days ahead count from now (`ageIndex`), not from when it was published
    return { flow: { [wallIso(today)]: null, [wallIso(base)]: reading(row, "discharge", 0),
                     ...Object.fromEntries(DAY_HORIZONS.filter((h) => h > 0).map((h) => [wallIso(shiftDay(today, h)),
                                                               reading(row, "discharge", h)])) }, models: {} };
  }
  const flow: Record<string, number | null> = { [wallIso(base)]: reading(row, "discharge", 0) };
  const models: Record<string, FlowModel> = {};
  const low = new Set(days.lowWater ?? []);
  // (T2117) the mark is on the days of `ahead`, by the models that made them: it holds for each day of those models
  const far = new Set(Object.values(row.ahead ?? {}).flatMap((d) => (d.far && d.model ? [d.model] : [])));
  const apart = new Set(Object.entries(row.ahead ?? {}).flatMap(([n, d]) => (d.apart ? [wallIso(shiftDay(bcNow(now), Number(n)))] : [])));
  const [y, m, d] = days.from.split("-").map(Number) as [number, number, number];
  days.discharge.forEach((p, i) => {
    const date = wallIso(new Date(y, m - 1, d + i));
    // the index's own day keeps its READING: `from` is the Centre's (PST) tomorrow, which in the hour after local
    // midnight (PDT) is the reader's today — a forecast never stands in for the reading "now" (review)
    if (date in flow) return;
    flow[date] = p ?? null;
    const by = days.model[i];
    if (p != null && by) models[date] = { model: by, ...(low.has(i) ? { lowWater: true as const } : {}), ...(far.has(by) ? { far: true as const } : {}),
                                               ...(apart.has(date) ? { apart: true as const } : {}) };
  });
  return { flow, models };
}

/** The B.C. day the index's horizons count from (a wall-clock date): its own `fetchedAt`, else now. */
function indexDay(index: LikeIndex, now: number): Date {
  return bcNow(indexTime(index) ?? now);
}

/** When the index was fetched (its own `fetchedAt`); null: it does not say. */
function indexTime(index: LikeIndex): number | null {
  const t = index.fetchedAt ? Date.parse(index.fetchedAt) : NaN;
  return Number.isFinite(t) ? t : null;
}

/** The coming days' conditions, out of what was last fetched; a day it does not reach is a day of nulls. */
export function comingConditions(f: LikeFetched, days: readonly string[], hour: string):
  (LikeConditions & { date: string })[] {
  const rainOf = (date: string): number | null => {
    if (!f.weather) return null;
    const before = Array.from({ length: LIKE_RAIN_DAYS }, (_, i) => {
      const [y, m, d] = date.split("-").map(Number) as [number, number, number];
      return wallIso(new Date(y, m - 1, d - LIKE_RAIN_DAYS + i));
    });
    const got = before.map((b) => f.weather!.days.find((x) => x.date === b)?.precipMm ?? null);
    return got.every((v) => v !== null) ? got.reduce((s, v) => s + v!, 0) : null;
  };
  // (T1989, owner 2026-12-25 "Only the weather") a day no forecast reaches has no flow, as the river's own page says ("No estimate"):
  // never today's reading again, which called a day great while a flood came
  return days.map((date) => {
    const h = f.weather?.hours.find((x) => x.at === `${date}T${hour}`);
    const by = f.flowModels?.[date];
    return { date, flow: f.flow?.[date] ?? null,
             ...(by ? { flowModel: by.model, flowLowWater: !!by.lowWater, ...(by.far ? { flowFar: true } : {}), ...(by.apart ? { flowApart: true } : {}) } : {}),
             tempC: h?.tempC ?? null, rainMm: rainOf(date), windKph: h?.windKph ?? null, cloudPct: h?.cloudPct ?? null,
             pressureHpa: h?.pressureHpa ?? null };
  });
}

/** The ports a fetch needs. Both optional: a missing one leaves its half as last fetched. */
export interface LikeSources {
  weather?: { ahead?(lat: number, lon: number): Promise<WeatherAhead | null> };
  /** `toKeep` (T1951): the forecast is kept as fetched now, so a saved index never stands in */
  feed?: { index(): Promise<LikeIndex | null>; toKeep?(): { index(): Promise<LikeIndex | null> } };
}

/**
 * Fetch both halves and lay them over what was last fetched: a half that could not be fetched keeps its last copy
 * and its age, and `offline` says the try failed. A spot with no station has no flow half to fetch.
 */
export async function fetchLike(spot: VisitSpot, had: LikeFetched, src: LikeSources, now: number):
  Promise<{ fetched: LikeFetched; offline: boolean }> {
  const station = likeStation(spot);
  const [w, idx] = await Promise.all([
    src.weather?.ahead ? src.weather.ahead(spot.lat, spot.lon).catch(reported(null)) : Promise.resolve(null),
    station && src.feed ? (src.feed.toKeep?.() ?? src.feed).index().catch(reported(null)) : Promise.resolve(null),   // (T368) shown offline; reported unless offline
  ]);
  const flowAsked = !!(station && src.feed);
  const ahead = idx && station ? flowAhead(idx, station, now) : undefined;
  const flow = ahead === undefined ? undefined : ahead?.flow ?? null;
  const fetched: LikeFetched = {
    weather: w ?? had.weather, weatherAt: w ? now : had.weatherAt,
    flow: flow !== undefined ? flow : had.flow,
    ...(ahead === undefined ? (had.flowModels !== undefined ? { flowModels: had.flowModels } : {})
      : { flowModels: ahead?.models ?? null }),
    // (T2030) the index's own time, not the time of this read: with no signal it is the saved one, and a flow of three days ago was said to
    // be "checked just now". Never later than now (a phone whose clock is behind)
    flowAt: flow !== undefined ? Math.min(indexTime(idx!) ?? now, now) : had.flowAt,
    flowNow: flow === undefined ? had.flowNow ?? null : flow ? wallIso(indexDay(idx!, now)) : null,
  };
  return { fetched, offline: (!!src.weather?.ahead && !w) || (flowAsked && !idx) };
}

/**
 * The last fetched forecasts, one small JSON map by spot id, kept on the device (`openLikeStore`). Unreadable reads
 * as nothing fetched; a refused write is shrugged off — it is a cache, not a record.
 */
export interface LikeStore { read(): string | null; write(text: string): void }

export function readLike(store: LikeStore | undefined, id: string): LikeFetched {
  try {
    const all = JSON.parse(store?.read() ?? "{}") as Record<string, LikeFetched>;
    return all[id] ?? NOTHING_FETCHED;
  } catch {
    return NOTHING_FETCHED;
  }
}

export function writeLike(store: LikeStore | undefined, id: string, f: LikeFetched): void {
  if (!store) return;
  try {
    let all: Record<string, LikeFetched> = {};
    try { all = JSON.parse(store.read() ?? "{}") as Record<string, LikeFetched>; } catch { /* a bad cache is replaced */ }
    all[id] = f;
    store.write(JSON.stringify(all));
  } catch { /* a cache */ }
}
