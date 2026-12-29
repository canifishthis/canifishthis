/**
 * A SPOT'S VISITS (T294; T1317 stored shape): `spot.visits` holds EVERY visit, the first included, oldest first.
 *
 * EVERY VISIT READS AS A SPOT. `visitSpot` lays one visit's record over the spot's facts, so everything written for one
 * day's record — the record's words, the week before, the trip day's flow and panel, the refresh, "Like your visit?" —
 * reads any visit unchanged, and `withVisit` writes what it changed back to that visit alone. The spot's own facts
 * (place, water, name, about, parking, folder) are shared by every visit and are never written through a visit.
 *
 * A SPOT MAY HAVE NO VISIT (T1317 E, "Skip: spot only"; or its last visit removed). Such a spot has nothing to be read as:
 * `latestVisitId` is null and `visitSpot` refuses it, so every reader asks `spot.visits.length` first and says what is true
 * of a spot with no visit (no day, no reading, no flow), never a made-up one.
 */
import { fastPorts } from "./fastFail";
import { isClarity, isRating, leadUpDays, localDate, readingCurrentNow, reported, reportFailure, now as clockNow } from "@app/core";
import type { Spot, SpotFacts, SpotGauge, Visit, VisitSpot } from "./model";
import { leadUpFor } from "./leadup";
import { capturePanelOnDay, dayFlowStation, fillDayFlow, livePanel, panelOfAnswer, pendingPanel, type DayFlowPorts } from "./dayFlow";
import { isLate, panelAtHour, readingAtHour } from "./hourFlow";
import { flowHoursFor, type CaptureInput, type WeatherSource } from "./capture";

/** The fields that are one visit's record (all of `Visit` but its id). Everything else on a spot belongs to the spot. */
export const VISIT_FIELDS = ["visitedAt", "createdAt", "notes", "photos", "reading", "weather", "trace", "panel",
                             "smallWater", "leadUp", "dayFlow", "flowHours", "panelDay", "panelLate", "rating", "clarity",
                             "regulation", "visitKept"] as const;

/** The spot's own facts, out of a stored spot or a spot read as a visit. */
export const SPOT_FACTS = ["id", "updatedAt", "lat", "lon", "item", "waterName", "title", "about", "parking",
                           "folder", "gauge", "kept"] as const;

type Loose = Record<string, unknown>;

/** Which visit a spot is read as: its `visitId` when it is a `VisitSpot`, else the latest (a spot with no visit: refused, as `visitSpot`). */
export const visitIdOf = (spot: Spot | VisitSpot): string => ("visitId" in spot ? spot.visitId : visitSpot(spot, null).visitId);

/**
 * Change one visit's record through a function written for one visit (a fill, a refresh), and write it back. A visit
 * removed meanwhile (the last one too, T1317 E) is left alone, as `withVisit` leaves it: never read as another visit.
 */
export async function onVisit(spot: Spot, id: string, change: (visit: VisitSpot) => Promise<VisitSpot>): Promise<Spot> {
  if (!spot.visits.some((v) => v.id === id)) return spot;
  const before = visitSpot(spot, id);
  const after = await change(before);
  return after === before ? spot : withVisit(spot, before.visitId, after);
}

const byVisitedAt = (a: Visit, b: Visit) => a.visitedAt - b.visitedAt;

/** Every visit, oldest first. */
export function spotVisits(spot: Spot): Visit[] {
  return [...spot.visits].sort(byVisitedAt);
}

/** The most recent visit's id: the one a spot opens on. Null: the spot has no visit. */
export const latestVisitId = (spot: Spot): string | null => spotVisits(spot).at(-1)?.id ?? null;

/** The spot's own facts, without any visit. */
export function factsOf(spot: Spot | VisitSpot): SpotFacts {
  const f = {} as Loose;
  for (const k of SPOT_FACTS) if (k in spot && (spot as unknown as Loose)[k] !== undefined) f[k] = (spot as unknown as Loose)[k];
  return f as unknown as SpotFacts;
}

/**
 * One visit read as a spot: the spot's facts with that visit's record. An unknown id (removed meanwhile): the latest. A spot
 * with NO visit has none to be read as: refused (a caller's fault, never a made-up visit), so ask `spot.visits.length` first.
 */
export function visitSpot(spot: Spot, id: string | null | undefined): VisitSpot {
  const latest = latestVisitId(spot);
  if (latest === null) throw new Error(`visitSpot: spot ${spot.id} has no visit to be read as`);
  const v = spot.visits.find((x) => x.id === id) ?? spot.visits.find((x) => x.id === latest)!;
  const { id: visitId, ...record } = v;
  return { ...factsOf(spot), ...record, visitId };
}

/** The visit's record out of a spot read as that visit (what a refresh or an edit changed). */
function recordOf(s: VisitSpot): Omit<Visit, "id"> {
  const r = { rating: isRating(s.rating) ? s.rating : null, clarity: isClarity(s.clarity) ? s.clarity : null } as Loose;
  for (const k of VISIT_FIELDS) {
    if (k === "rating" || k === "clarity") continue;
    if (k in s && (s as unknown as Loose)[k] !== undefined) r[k] = (s as unknown as Loose)[k];
  }
  return r as unknown as Omit<Visit, "id">;
}

/** A spot of one visit, from that visit read as a spot (a capture's draft): the facts, and the record as visit 1. */
export function spotOf(v: VisitSpot): Spot {
  return { ...factsOf(v), createdAt: v.createdAt, visits: [{ id: v.visitId, ...recordOf(v) }] };
}

/**
 * Write a visit back: `changed` is the spot read as visit `id` (`visitSpot`) after a change to its record. Only the
 * record is taken from it; the spot's own facts are `spot`'s. A visit removed meanwhile is never brought back.
 */
export function withVisit(spot: Spot, id: string, changed: VisitSpot): Spot {
  const i = spot.visits.findIndex((v) => v.id === id);
  if (i < 0) return spot;
  const visits = [...spot.visits];
  visits[i] = { id, ...recordOf(changed) };
  return { ...spot, visits: visits.sort(byVisitedAt) };
}

/**
 * (T1658) ONE VISIT OF `edited` ONTO THE SPOT AS IT IS NOW. A save that waits for the day's readings holds an old copy of the spot:
 * only the visit it edited is written, so another visit's notes and photos saved meanwhile stay. A visit removed meanwhile stays removed.
 */
export function withVisitOf(now: Spot, edited: Spot, id: string, at: number = clockNow()): Spot {
  if (!now.visits.some((v) => v.id === id)) return now;
  return { ...withVisit(now, id, visitSpot(edited, id)), updatedAt: at };
}

/** A visit's rating changed (null clears it). */
export function rateVisit(spot: Spot, id: string, rating: number | null, now: number = clockNow()): Spot {
  const r = isRating(rating) ? rating : null;
  return { ...withVisit(spot, id, { ...visitSpot(spot, id), rating: r }), updatedAt: now };
}

/** A new visit added (kept oldest first). (T1700) One with the same id is replaced: a save tried again never adds the visit twice. */
export function addVisit(spot: Spot, visit: Visit, now: number = clockNow()): Spot {
  return { ...spot, visits: [...spot.visits.filter((v) => v.id !== visit.id), visit].sort(byVisitedAt), updatedAt: now };
}

/**
 * One visit removed. (T1317 E: "user adds spot seperate from visits") THE LAST ONE TOO: the spot stays, with no visit, and
 * keeps what a visit added later reads its water through (`gaugeOf` that visit), unless it holds that already.
 */
export function removeVisit(spot: Spot, id: string, now: number = clockNow()): Spot {
  if (!spot.visits.some((v) => v.id === id)) return spot;
  const visits = spot.visits.filter((v) => v.id !== id);
  const gauge = visits.length === 0 && !spot.gauge ? { gauge: gaugeOf(visitSpot(spot, id)) } : {};
  return { ...spot, ...gauge, visits, updatedAt: now };
}

/**
 * (T1317) WHAT A VISIT READS THE WATER THROUGH, out of a visit (a capture's read, or the last visit removed): its panel's
 * members (the frozen answer's, else those still waiting to be read), its lead station, its route and its warning.
 */
export function gaugeOf(v: VisitSpot): SpotGauge {
  const members = v.panelDay?.state === "day" && v.panelDay.unpublished ? v.panelDay.unpublished.members : v.panel ? panelOfAnswer(v.panel) : v.panelDay?.state === "pending" ? v.panelDay.members : null;
  return { members, station: dayFlowStation(v), trace: v.trace ?? null, ...(v.smallWater ? { smallWater: v.smallWater } : {}) };
}

/**
 * (T1317, "Skip: spot only") A SPOT WITH NO VISIT, out of a capture's read (`captureSpot`): the spot's facts and when it was
 * made, no visit, and what a later visit reads the water through (`gaugeOf`). Nothing of the read's day is kept: no reading,
 * weather, week or flow (they were the visit's, and there is none).
 */
export function spotOnly(read: VisitSpot): Spot {
  return { ...factsOf(read), createdAt: read.createdAt, gauge: gaugeOf(read), visits: [] };
}

export interface CaptureVisitInput {
  source: CaptureInput["source"];
  weather?: WeatherSource;
  feed?: CaptureInput["feed"];
  history?: Omit<DayFlowPorts, "source">;
  /** When they were there; defaults to now. */
  visitedAt?: number;
  now?: number;
  id?: () => string;
}

/**
 * A NEW VISIT TO A SAVED SPOT, read the way a spot is captured (`captureSpot`) — but a spot keeps no section (AGENTS 5),
 * so the water is read through what the spot froze: its gauge panel's members (`panelOfAnswer`), its lead station, and
 * its route to the gauge (the same point, the same route). A visit today reads the live feed; an earlier day reads that
 * day's record (`flowOnDay`, Q161), offline saved as pending and filled by a refresh. Nothing invented: what could not
 * be read is null, and said.
 */
export async function captureVisit(spot: Spot, raw: CaptureVisitInput): Promise<Visit> {
  // (T307) offline the network asks are not made, flaky they are cut short; the reconnect refresh fills the rest
  const input: CaptureVisitInput = { ...raw, ...fastPorts(raw, raw.history?.online) } as CaptureVisitInput;
  const now = input.now ?? clockNow();
  const visitedAt = input.visitedAt ?? now;
  const earlier = localDate(visitedAt) < localDate(now);
  const late = !earlier && isLate(visitedAt, now);     // (T1927) over an hour ago: the gauges at that hour, not now
  const ports: DayFlowPorts = { source: input.source, ...input.history };
  // the water is read through what the spot keeps for it (a spot saved with no visit, `gauge`; it wins over any visit added
  // since, so every later visit reads the same water), else through the visit made with the spot (the earliest recorded),
  // by the same `gaugeOf`: its panel's members (a panel still pending offline included), its lead, its route, its warning
  const made = [...spot.visits].sort((a, b) => a.createdAt - b.createdAt)[0];
  const first: SpotGauge = spot.gauge !== undefined
    ? (isGauge(spot.gauge) ? spot.gauge : unread(spot, "its kept gauge is not one this app wrote"))
    : made ? gaugeOf(visitSpot(spot, made.id)) : unread(spot, "it has no visit and no gauge");
  const station = first.station;
  const members = first.members ?? undefined;
  const at = { lat: spot.lat, lon: spot.lon };

  const panelled = await (async (): Promise<Pick<Visit, "panel" | "panelDay">> => {
    try {
      if (earlier) return await capturePanelOnDay(members, localDate(visitedAt), ports);
      if (!members || !input.feed) return { panel: null };
      const then = late ? await panelAtHour(members, input.source, visitedAt) : null;
      if (then) return typeof then === "string" ? pendingPanel(members, localDate(visitedAt)) : { panel: then };
      // (T314) the index unreadable (offline): the members kept pending, read by a refresh
      const idx = await input.feed.index().then((i) => i ?? null, reported(null));
      return idx ? { panel: livePanel(members, idx) } : pendingPanel(members, localDate(visitedAt));
    } catch (e) {
      reportFailure(e);                                           // (T368 Q7) reported unless offline
      return { panel: null };                                     // a visit must save; a missing estimate is the smaller loss
    }
  })();
  const [reading, weather, leadUp, flowHours] = await Promise.all([
    earlier || !station ? Promise.resolve(station ? { station, discharge: null, level: null, percentile: null, at: null } : null)
      : late ? readingAtHour(input.source, station, visitedAt) : readingNow(input.source, station, now),
    (input.weather?.at(at.lat, at.lon, new Date(visitedAt)) ?? Promise.resolve(null)).catch(reported(null)),
    leadUpFor(input.source, input.weather, at, station, leadUpDays(visitedAt), input.feed),
    // (T1317 B) the hour before, at and after, only where the live feed still holds them
    flowHoursFor(input.source, station, visitedAt, now),
  ]);
  const visit: Visit = {
    id: input.id?.() ?? `visit_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: now, visitedAt, rating: null, clarity: null, notes: "", photos: [],
    reading, weather, trace: first.trace ?? null, leadUp, ...panelled,
    // the same speaker's estimate, so the same warning (the page showed the spot's on every visit before T1317)
    ...(first.smallWater ? { smallWater: first.smallWater } : {}),
    ...(flowHours ? { flowHours } : {}),
  };
  if (!earlier) return visit;
  // the trip day's own flow, through the one fill a refresh and "Get the flow for that day" use
  const { id: visitId, ...record } = visit;
  const filled = (await fillDayFlow({ ...factsOf(spot), ...record, visitId }, ports, now)).spot;
  return filled.dayFlow ? { ...visit, dayFlow: filled.dayFlow } : visit;
}

/**
 * A `gauge` as this app writes it (`gaugeOf`): a station that is text or null, members null or a panel's list, a route null
 * or an object, a warning absent or text. Anything else is not read as "no gauge speaks here" (`unread`).
 */
const isGauge = (g: unknown): g is SpotGauge => {
  if (typeof g !== "object" || g === null) return false;
  const x = g as Record<string, unknown>;
  const members = x.members as { members?: unknown } | null | undefined;
  return (x.station === null || typeof x.station === "string")
    && (members === null || (typeof members === "object" && Array.isArray(members?.members)))
    && (x.trace === null || typeof x.trace === "object")
    && (x.smallWater === undefined || typeof x.smallWater === "string");
};

/**
 * A spot whose water cannot be read for a new visit (no visit and no `gauge`, or a `gauge` none of ours wrote: `spotOnly`
 * and `removeVisit` keep a good one): the visit holds no gauge, and that is REPORTED, never passed as "no gauge speaks
 * here" without a word.
 */
const unread = (spot: Spot, why: string): SpotGauge => {
  reportFailure(new Error(`captureVisit: spot ${spot.id}: ${why}, so the new visit's gauge could not be read`));
  return { members: null, station: null, trace: null };
};

/** The lead station's reading now; nothing read is a reading of nulls (the station is still the one that speaks). */
async function readingNow(source: CaptureInput["source"], station: string, now: number): Promise<Visit["reading"]> {
  try {
    const got = await source.gaugeNow(station as Parameters<typeof source.gaugeNow>[0]);
    // (T1205) not current by the clock (a kept copy, offline): not frozen as this visit's conditions
    if (!got || !readingCurrentNow(got.value.at, now)) return { station, discharge: null, level: null, percentile: null, at: null };
    return { station, discharge: got.value.discharge, level: got.value.level, parameter: got.value.parameter,
             percentile: got.value.percentile ?? null, at: got.value.at ?? null };
  } catch (e) {
    reportFailure(e);                                             // (T368 Q7) reported unless offline
    return { station, discharge: null, level: null, percentile: null, at: null };
  }
}

/** the fields of a visit that are the record of its day */
const REREAD_FIELDS = ["reading", "weather", "panel", "panelDay", "panelLate", "leadUp", "smallWater", "flowHours"] as const;

/**
 * (T1317 review) A VISIT'S DAY WAS CHANGED: read the record again for the new day, through the same capture a backdated visit uses
 * (`captureVisit`: the archive's weather and week, the day's gauge mean from HYDAT or the feed). The visit keeps its id, notes, photos
 * and ratings; only the record (reading, weather, week, panel, flow) is replaced. `ok` false: nothing of the weather could be read
 * (offline, or no source), so the OLD record is kept with the new day and the caller says so: the page then hides what is of the old day.
 */
export async function rereadVisitRecord(spot: Spot, id: string, input: CaptureVisitInput & { visitedAt: number }): Promise<{ spot: Spot; ok: boolean }> {
  const got = await captureVisit(spot, input);
  const ok = got.weather !== null || (got.leadUp?.weather ?? null) !== null;
  const was = visitSpot(spot, id);
  if (!ok) return { spot: withVisit(spot, id, { ...was, visitedAt: input.visitedAt }), ok };
  // the record's fields, taken whole from the read (a field the read did not find is cleared, never kept from the old day)
  const record = Object.fromEntries(REREAD_FIELDS.map((k) => [k, (got as unknown as Loose)[k]]).filter(([, v]) => v !== undefined));
  const rest = Object.fromEntries(Object.entries(was).filter(([k]) => !(REREAD_FIELDS as readonly string[]).includes(k)));
  return { spot: withVisit(spot, id, { ...rest, ...record, visitedAt: input.visitedAt, dayFlow: got.dayFlow ?? null } as VisitSpot), ok };
}

/**
 * (T1658) THE READ'S RECORD ONTO THE SPOT AS IT IS NOW. A read takes seconds, and the spot can be edited while it runs: only the
 * record of the day is taken from `read` (`rereadVisitRecord`'s spot), so notes, photos and ratings saved meanwhile stay. The spot is
 * returned as it is when the visit was removed, or moved to another day, while the read ran.
 */
export function withRereadRecord(now: Spot, read: Spot, id: string, visitedAt: number): Spot {
  const v = now.visits.find((x) => x.id === id), got = read.visits.find((x) => x.id === id);
  if (!v || !got || v.visitedAt !== visitedAt) return now;
  const fields: readonly string[] = [...REREAD_FIELDS, "dayFlow"];
  const keep = Object.entries(v).filter(([k]) => !fields.includes(k)), take = Object.entries(got).filter(([k]) => fields.includes(k));
  // (T1701) a new `updatedAt`, so a refresh that began before this read does not write its older copy over it
  return { ...now, updatedAt: Math.max(clockNow(), now.updatedAt + 1), visits: now.visits.map((x) => (x === v ? Object.fromEntries([...keep, ...take]) as unknown as Visit : x)) };
}
