/**
 * Filling in what a spot could not know when it was made.
 *
 * A spot pinned with no signal has `weather: null` and possibly no reading. That is the
 * honest record — but it should not stay that way forever, and the app should say so
 * rather than leaving a person to wonder whether the blank is a bug.
 *
 * Both halves are here: a predicate the UI uses to show "needs refresh", and the fill
 * itself, which asks for the values AS OF THE DAY THE SPOT WAS MADE. Fetching today's
 * weather for a spot from last October would be worse than the blank.
 *
 * S1: the WEEK BEFORE the visit is refreshed the same way — its weather and its station's daily means, each only if
 * it is missing, and marked as filled in. A spot saved before the lead-up existed has none, and gets one.
 *
 * AND DAY BY DAY (owner bug 2026-10-22: "the refresh for week before isn't working"). A week saved before its sources
 * had caught up holds days still to come — the feed not yet published past them, a day the weather service did not
 * send. Those were frozen as if recorded, so the refresh never asked again and the spot was never offered one. Now each
 * such day is asked for again, and only it is filled (`fillDays`): a day the spot holds is never overwritten.
 */
import { leadUpDays, localDate, now as clockNow, recordOfOtherDay } from "@app/core";
import type { WaterSource } from "../index";
import type { DailyGauge, FlowHours, LeadUp, Spot, SpotWeather, Visit, VisitSpot, WeatherWindow } from "./model";
import { FEED_REACH_MS, FLOW_SAMPLE_SLACK_MS, flowHoursFor, type CaptureInput, type WeatherSource } from "./capture";
import { toKeep } from "./fastFail";
import { fillSamples, PAST_HOURS_REACH_MS, sampleHolds, weatherPending, windowHours } from "./weather";
import { archiveDue, declaredQuantity, fillDays, gaugeDayPending, leadUpMissing, leadUpUnread, weatherDayPending, weekGauge, weekWeather,
         type FeedIndex } from "./leadup";
import { DAY_FLOW_WORDS, DAY_PANEL_WORDS, LEAD_UP_WORDS } from "./words";
import { dayFlowAskable, dayFlowStation, dayPanelDue, fillDayFlow, fillDayPanel, liveFillable, needsDayFlow, needsDayPanel, noRecordUnsettled, readingIsTheDays, visitDay,
         type HydatDaily, type LiveIndex } from "./dayFlow";
import { fillLive, hourSettleable, settleHour } from "./hourFlow";
import { rereadVisitRecord, spotVisits, visitSpot, withVisit } from "./visits";

/**
 * Is anything on this spot still unknown, and worth another try? T294: on ANY of its visits — each visit is a record
 * of its own day, refreshed the same way (`./visits`).
 */
export function needsRefresh(spot: Spot | VisitSpot): boolean {
  if ("visitId" in spot) return needsRefreshVisit(spot);          // a spot read as one visit: that visit
  return spotVisits(spot).some((v) => needsRefreshVisit(visitSpot(spot, v.id)));
}

/** One visit (a spot read as that visit). */
function needsRefreshVisit(spot: VisitSpot): boolean {
  // A gauge reading that was never available is not the same as one that cannot exist:
  // a spot on water no station speaks for has `reading: null` forever, and asking again
  // will never change it. The weather, and the week before, are retryable.
  // T170: and the visit day's flow, when the reading is not the day's and it has never been asked for
  // Q161: and the trip day's gauge panel, when it is still to read or was read on the day the spot was saved
  return weatherPending(spot.weather) || leadUpMissing(leadUpOf(spot)) || needsDayFlow(spot) || needsDayPanel(spot);
}

/**
 * (T1701) The week a visit holds, with the station the spot keeps where the week names none: a visit from a share link was filled
 * before it was known here, and its week said "no gauge speaks for this water" for good. The same object when nothing is laid on.
 */
function leadUpOf(spot: VisitSpot): LeadUp | null {
  const had = spot.leadUp ?? null, station = spot.gauge?.station;
  return had && had.station === null && station ? { ...had, station } : had;
}

/**
 * (T1701) THE VISIT'S DAY WAS CHANGED WITH NO LINE, so its record is still of the day it had (core `recordOfOtherDay`): read again
 * when online, as "Read the day again" does. Never a visit whose reading was taken on its day: that reading is kept.
 */
const ofOtherDay = (v: VisitSpot): boolean => recordOfOtherDay(v) !== null && !readingIsTheDays(v);

/**
 * One line for the UI. Null when there is nothing outstanding. T294: a spot read as one visit (`visitSpot`) is that
 * visit's; a whole spot, its first visit that has something outstanding.
 */
export function refreshReason(spot: Spot | VisitSpot): string | null {
  if ("visitId" in spot) return visitReason(spot);
  for (const v of spotVisits(spot)) {
    const why = visitReason(visitSpot(spot, v.id));
    if (why) return why;
  }
  return null;
}

function visitReason(spot: VisitSpot): string | null {
  if (weatherPending(spot.weather)) return "No weather was recorded — it can be filled in from the day this was pinned.";
  if (leadUpUnread(leadUpOf(spot))) return LEAD_UP_WORDS.notRecorded;
  if (leadUpMissing(leadUpOf(spot))) return LEAD_UP_WORDS.someDaysPending;
  if (needsDayFlow(spot)) return DAY_FLOW_WORDS.notRecorded;
  if (needsDayPanel(spot)) return DAY_PANEL_WORDS.notRecorded;
  return null;
}

/**
 * Fetch what is missing, as of the spot's own date. Returns the same object when there is
 * nothing to do, so a caller can skip the write.
 *
 * `source` reads the station's daily means for the week before; without it, that half is left to be asked again.
 * `feed` (the live index) tells a station the feed does not carry from a feed that could not be reached.
 * `history` (T170): HYDAT and the device's online word, for the visit day's own flow (`fillDayFlow`): asked for a spot
 * whose reading is not the day's, and again while HYDAT has not published the day.
 */
export async function refreshSpot<S extends Spot | VisitSpot>(spot: S, weather: WeatherSource, source?: WaterSource,
                                  feed?: FeedIndex,
                                  history?: { hydat?: HydatDaily; online?: () => boolean }): Promise<S> {
  if (source) ({ source, feed } = toKeep(source, feed));   // (T1951)
  // a spot read as one visit (a capture's draft): that visit
  if ("visitId" in spot) return await refreshVisit(spot, weather, source, feed, history) as S;
  // T294: every visit, each as of its own day, written back to that visit alone
  let next: Spot = spot;
  for (const v of spotVisits(spot)) {
    if (source && ofOtherDay(visitSpot(next, v.id))) {
      const read = await rereadVisitRecord(next, v.id, { source, weather, feed: feed as CaptureInput["feed"], history, visitedAt: v.visitedAt });
      if (read.ok) next = read.spot;                    // not read: the old record stays, and the page says whose day it is
    }
    const before = visitSpot(next, v.id);
    const after = await refreshVisit(before, weather, source, feed, history);
    if (after !== before) next = withVisit(next, v.id, after);
  }
  return next === spot ? spot : { ...next, updatedAt: clockNow() } as S;
}

/** One visit (a spot read as that visit), as of its own day. */
async function refreshVisit(spot: VisitSpot, weather: WeatherSource, source?: WaterSource,
                            feed?: FeedIndex,
                            history?: { hydat?: HydatDaily; online?: () => boolean }): Promise<VisitSpot> {
  if (!needsRefreshVisit(spot) && !dayFlowAskable(spot) && !(source && flowHoursFillable(spot)) && !flowHoursOfOtherDay(spot)
      && !windowFillable(spot) && !(source && hourSettleable(spot)) && !(source && archiveAskable(spot))) return spot;
  let next = spot;
  if (flowHoursOfOtherDay(spot)) {
    // (T1701) hours kept from the day the visit had before its day was changed: this day's while the feed still holds them, else none
    const { flowHours: old, ...rest } = next;
    const got = source ? await flowHoursFor(source, old!.station, spot.visitedAt, clockNow()) : null;
    next = got ? { ...rest, flowHours: got } : rest;
  }
  const askSky = weatherPending(spot.weather);
  if (askSky) {
    // `visitedAt`, never `createdAt`: a spot typed up a week later must be backfilled with
    // the weather of the day at the water, not of the evening at the kitchen table.
    const got = await weather.at(spot.lat, spot.lon, new Date(spot.visitedAt));
    // still no answer: leave the record honest. (T2086) An hour the record does hold a value for stays (a record saved empty
    // at the visit's hour alone); a window of before 0.11.0 is on other hours, so it is kept as it is
    const had = spot.weather?.window ?? null;
    const kept = had && [had.before, had.at, had.after].some(sampleHolds) ? (windowOf0110(had) ? fillSamples(had, got?.window ?? null) : had) : null;
    if (got) next = { ...next, weather: kept ? { ...got, window: kept } : got };
  }
  if (leadUpMissing(leadUpOf(spot)) || weekDue(spot, clockNow())) {
    const filled = await fillLeadUp(spot, weather, source, feed);
    if (filled) next = { ...next, leadUp: filled };
  }
  if (source && liveFillable(next)) {
    // (T314) SAVED OFFLINE, STILL ITS DAY: the gauges read live now are that day's (marked filled in); first, so a
    // reading of the day settles the day's flow and panel below
    next = await fillLive(next, source, feed as LiveIndex | undefined);
  }
  if (source && dayFlowAskable(next)) {
    // THE DAY'S OWN FLOW (T170), through the one read; a reading taken on the day is never touched (`dayFlowAskable`)
    const got = await fillDayFlow(next, { source, ...history });
    if (got.spot !== next) next = { ...next, dayFlow: got.spot.dayFlow };
  }
  if (source && (needsDayPanel(next) || dayPanelDue(next, clockNow()))) {
    // THE TRIP DAY'S PANEL (Q161), through the same one read: a spot saved before it, or added offline, is refilled
    // for its own day; a reading taken on the trip day is never touched (`needsDayPanel`)
    next = await fillDayPanel(next, { source, ...history });
  }
  if (source && flowHoursFillable(next)) {
    // (T1317 B) the hour after a visit saved at the water, which had not happened yet (and any hour the feed had not
    // published): only an empty cell, only from a real observation
    const flowHours = await fillFlowHours(next.flowHours!, source, next.visitedAt);
    if (flowHours !== next.flowHours) next = { ...next, flowHours };
  }
  // (T1927) a reading of another hour than the visit's, with the hour's own flow in the record: put right
  if (source) next = await settleHour(next, source);
  if (!askSky && windowFillable(next)) {   // (T2086) not twice in one refresh: the ask above read the same hours
    // (T1317 review) an hour of the weather window that had not passed when the visit was saved: only an empty one
    const window = await fillWindow(next.weather!.window!, weather, next);
    if (window !== next.weather!.window) next = { ...next, weather: { ...next.weather!, window } };
  }
  return next === spot ? spot : { ...next, updatedAt: clockNow() };
}

const HOUR_MS = 3600_000;

/**
 * (T1317 review) WHAT A RECONNECT REFRESH IS FOR: `needsRefresh` (which the page says a reason for), or an empty hour of
 * a visit's flow or weather that can now be filled — which needs no reason line: it is a blank cell filling itself in.
 */
export function spotWantsRefresh(spot: Spot | VisitSpot, now: number = clockNow()): boolean {
  if (needsRefresh(spot)) return true;
  const visits: VisitSpot[] = "visitId" in spot ? [spot] : spot.visits.map((v) => visitSpot(spot, v.id));
  return visits.some((v) => flowHoursFillable(v, now) || windowFillable(v, now) || flowHoursOfOtherDay(v) || ofOtherDay(v)
    || noRecordUnsettled(v) || hourSettleable(v) || archiveAskable(v, now));
}

/**
 * (T1317 review) A WEATHER WINDOW OF 0.11.0 OR LATER (its samples carry `rainMm`), told apart from an older one: an older
 * window is laid on other hours (the visit's own and either side) and kept its forecast hour after, so it is never
 * filled into.
 */
const windowOf0110 = (w: WeatherWindow): boolean => [w.before, w.at, w.after].some((x) => !!x && "rainMm" in x);

/**
 * (T1317 review) Is an hour of the visit's weather window still to fill? Only an EMPTY sample of a 0.11.0 window whose
 * hour had not passed when the visit was saved (`createdAt`: a sample read then is null rather than the forecast's), has
 * passed now, and is within `FEED_REACH_MS` of now (after that a sample still missing is one the service does not
 * have, and is left blank). (T2086) Or a sample saved with no value in it, an hour the archive had not reached: while the
 * forecast endpoint still reaches back to it (`PAST_HOURS_REACH_MS`).
 */
export function windowFillable(v: Pick<Visit, "visitedAt" | "createdAt" | "weather">, now: number = clockNow()): boolean {
  const w = v.weather?.window;
  if (!w || !windowOf0110(w)) return false;
  const hours = windowHours(v.visitedAt);
  return [w.before, w.at, w.after].some((x, k) =>
    hours[k]! <= now && (x === null ? hours[k]! > v.createdAt && now - hours[k]! <= FEED_REACH_MS
      : !sampleHolds(x) && now - hours[k]! <= PAST_HOURS_REACH_MS));
}

/** The window's empty samples filled from the same read a capture makes; a stored sample is never overwritten. */
async function fillWindow(had: WeatherWindow, weather: WeatherSource, v: VisitSpot): Promise<WeatherWindow> {
  const got: SpotWeather | null = await weather.at(v.lat, v.lon, new Date(v.visitedAt));
  const filled = fillSamples(had, got?.window ?? null);   // (T2086) an answer with no values fills nothing
  return filled === had ? had : { ...filled, filledIn: true };
}

/**
 * (T1317 B) Is an hour of the visit's flow still worth asking the live feed for? Only on a visit that HAS `flowHours`
 * (saved by 0.11.0 or later with at least one hour inside the window): a visit without them — saved before 0.11.0, or
 * with no hour in the window — cannot be told from the record to have been saved at the water, and is left alone. An
 * empty hour is asked for once it has passed and while the feed still reaches it; never a stored one.
 */
export function flowHoursFillable(v: Pick<Visit, "visitedAt"> & { flowHours?: FlowHours }, now: number = clockNow()): boolean {
  const fh = v.flowHours;
  if (!fh) return false;
  return ([[fh.before, -1], [fh.at, 0], [fh.after, 1]] as const).some(([cell, k]) => {
    const t = v.visitedAt + k * HOUR_MS;
    return cell === null && t <= now && now - t <= FEED_REACH_MS;
  });
}

/**
 * (T1701) Are the visit's stored flow hours of ANOTHER day than the visit's? A visit whose day was changed before T1701 kept them.
 * By each sample's own time, back at the visit's instant, with the capture's slack (a visit a minute from midnight is not one).
 */
export function flowHoursOfOtherDay(v: Pick<Visit, "visitedAt"> & { flowHours?: FlowHours }): boolean {
  const fh = v.flowHours;
  if (!fh) return false;
  return ([[fh.before, -1], [fh.at, 0], [fh.after, 1]] as const).some(([cell, k]) => {
    const t = cell?.at ? Date.parse(cell.at) - k * HOUR_MS : NaN;
    return Number.isFinite(t) && Math.abs(t - v.visitedAt) > FLOW_SAMPLE_SLACK_MS && localDate(t) !== visitDay(v);
  });
}

/**
 * (T1317 B) The visit's empty hours filled from the live series, by the capture's own rule (`flowHoursIn`: the nearest
 * observation within a quarter hour, inside the series' observed span). A stored hour is never overwritten; the same
 * object back when nothing was learned.
 */
async function fillFlowHours(had: FlowHours, source: WaterSource, visitedAt: number): Promise<FlowHours> {
  const got = await flowHoursFor(source, had.station, visitedAt, clockNow());
  if (!got) return had;
  const before = had.before ?? got.before, at = had.at ?? got.at, after = had.after ?? got.after;
  if (before === had.before && at === had.at && after === had.after) return had;
  return { ...had, before, at, after, backfilled: true };
}

/** (T2116) A day of the week the archive may have by now. */
const weekDue = (v: VisitSpot, now: number): boolean => leadUpOf(v)?.gauge?.some((d) => archiveDue(d.unpublished, now)) ?? false;
/** (T2116) Is anything of the visit worth asking the archive for again? Every two weeks for two years, with no line and no button on the page. */
const archiveAskable = (v: VisitSpot, now: number = clockNow()): boolean => dayPanelDue(v, now) || weekDue(v, now);

const anyValue = (d: DailyGauge): boolean => d.discharge !== null || d.level !== null;

/** The week before, with only its missing halves and days fetched; null when nothing new was learned. */
async function fillLeadUp(spot: VisitSpot, weather: WeatherSource, source?: WaterSource,
                          feed?: FeedIndex): Promise<LeadUp | null> {
  const had = leadUpOf(spot);
  const days = leadUpDays(spot.visitedAt);
  // The station the spot recorded: a spot keeps no section (AGENTS 5), so it cannot be looked up again.
  const station = had ? had.station : dayFlowStation(spot);
  const hw = had?.weather ?? null, hg = had?.gauge ?? null;
  const w = hw && !hw.some(weatherDayPending) ? hw
    : fillDays(hw, await weekWeather(weather, spot.lat, spot.lon, days), weatherDayPending);
  const now = clockNow(), waits = (d: DailyGauge) => gaugeDayPending(d) || archiveDue(d.unpublished, now);
  const g = !station || !source || (hg && !hg.some(waits)) ? hg
    : fillDays(hg, await weekGauge(source, station, days, feed, now), waits);
  // (T2116) the archive asked again and still without the day is no filling in
  const gained = g !== hg && (!hg || !g || g.some((d, i) => anyValue(d) && !anyValue(hg[i]!)) || !hg.some((d) => d.unpublished));
  if (had && w === hw && g === hg) return null;
  if (!had && w === null && g === null) return null;
  if (had && w === hw && !gained) return { ...had, gauge: g };
  // which half this refresh filled, added to any an earlier one did: each row says "filled in" only if it was
  const filledIn = { ...had?.filledIn, ...(w !== hw ? { weather: true as const } : {}),
                     ...(gained ? { gauge: true as const } : {}) };
  // the declared quantity beside days this refresh read (T106 review): a spot saved offline has none on its reading
  const parameter = had?.parameter ?? (g && g !== hg && station && source ? await declaredQuantity(source, station) : null);
  return { weather: w, station, gauge: g, backfilled: true, filledIn, ...(parameter ? { parameter } : {}) };
}
