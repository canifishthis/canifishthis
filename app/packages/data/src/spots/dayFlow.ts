/**
 * THE VISIT DAY'S FLOW, FROM THE DAY'S RECORD (T170).
 *
 * owner 2026-10-23: "spots should be able to get historical flow on a day with a refresh and have option to get it";
 * "we could add in a way to access hydat for specific date measures when online?". A spot saved later for an earlier
 * day froze TODAY's gauge reading (capture reads the live feed whatever the visit time), and one pinned offline froze
 * none. This fills the visit day's DAILY MEAN instead, from the station's record of that day:
 *
 *   1. the feed's own daily series (`WaterSource.gaugeSeries(station, "year", "discharge")`): this year's daily means as
 *      ECCC published them (provisional), and the last complete HYDAT years the feed carries (`priorYears`);
 *    2. older or missing, WHEN ONLINE: that station's HYDAT daily means from OUR data host (`storedHydat`, T274: R2
 *      `feeds/hydat/<station>.json`, built from the HYDAT release by pipeline/gauges/feed/hydat_daily.py). The device
 *      makes no request to ECCC (it used to ask GeoMet; owner 2026-10-29: "we should have it stored").
 *
 * Ranked against the SAME envelope the app ranks every reading with (the series' band for that day of the year, core
 * `percentileInBand` — the feed's `percentile_of`). DISCHARGE ONLY: a station that measures no flow, or a day whose
 * record holds a level and no flow, gives NO flow — a level never stands in (decisions.md, "Gauges and flow").
 *
 * ONE READ: `flowOnDay` is the only function that asks either source for a past day's flow; the refresh and the
 * spot's "Get the flow for that day" both go through `fillDayFlow`, which asks it. A reading taken ON the visit day is
 * never replaced (`readingIsTheDays`).
 */
import { trimTrailingSlashes, isEnvironment, lakeDamped, offlineAs, localDate, percentileInBand, placeInBand, now as clockNow, loadOnceBy } from "@app/core";
import type { Panel, PanelMember, WaterSource, StationId } from "../index";
import { answerFrom, panelFor, type PanelAnswer } from "../panel";
import { toKeep } from "./fastFail";
import { archiveDue, archiveMayCome, dayIn } from "./leadup";
import { stripRoutes } from "./migrate";
import type { DayFlow, VisitSpot } from "./model";

/** What HYDAT says about a station on a day: its daily mean (either value may be blank); a later record only (no
 *  record that day); or nothing on or after it (not published yet). */
export type HydatDay =
  | { kind: "day"; discharge: number | null; level: number | null }
  | { kind: "later"; next: string }
  | { kind: "none" };

/** HYDAT's daily mean for one station on one day. Rejects when the source cannot be reached. */
export interface HydatDaily { day(station: string, date: string): Promise<HydatDay> }

/** One station's stored daily means (`hydat-daily/1`, pipeline/gauges/feed/hydat_daily.py): a 366-slot array per year. */
interface StoredDaily { format: string; from: number; q: (number | null)[][] }

/** (T994 finding 12) The file's format, an integer `from` and `q` as an array of arrays are checked, as every feed's is
 *  (T676): a drifted file is a named, reported failure, not "no record that day" for every gauge. */
export function parseHydatDaily(raw: unknown, station = "?"): StoredDaily {
  const d = raw as Partial<StoredDaily> | null;
  if (!d || typeof d !== "object" || d.format !== "hydat-daily/1")
    throw new Error(`HYDAT daily means ${station}: format ${JSON.stringify(d?.format)} is not hydat-daily/1`);
  if (!Number.isInteger(d.from) || !Array.isArray(d.q) || !d.q.every(Array.isArray))
    throw new Error(`HYDAT daily means ${station}: from is not an integer or q is not an array of arrays`);
  return d as StoredDaily;
}

/** Day-of-year slot in a fixed leap year, so Feb 29 is slot 59 in every year. */
const slotOf = (month: number, day: number) =>
  Math.round((Date.UTC(2000, month - 1, day) - Date.UTC(2000, 0, 1)) / 86_400_000);

/**
 * (T274) HYDAT's daily means from OUR data host: `<feedBase>/<station>.json` (R2 `feeds/hydat/`), one small file per
 * station, kept for the session. No request leaves for ECCC. The file holds flow only (a level never stands in) and the
 * newest 30 years: a day before it is "later" (no record), a day after its last is "none" (not published yet), a
 * station with no file is "none". A fetch failure rejects (the caller says offline).
 */
export function storedHydat(feedBase: string, fetchFn: typeof fetch = fetch): HydatDaily {
  const base = trimTrailingSlashes(feedBase);
  const files = loadOnceBy<string, StoredDaily | null>();
  const load = (station: string) => files.get(station, () =>
    fetchFn(`${base}/${encodeURIComponent(station)}.json`).then(async (res) => {
      if (res.status === 404 || res.status === 403) return null;
      if (!res.ok) throw new Error(`HYDAT daily means: HTTP ${res.status}`);
      return parseHydatDaily(await res.json(), station);
    }));
  return {
    async day(station, date) {
      const doc = await load(station);
      if (!doc || !Array.isArray(doc.q) || !doc.q.length) return { kind: "none" };
      const y = Number(date.slice(0, 4));
      const row = doc.q[y - doc.from];
      if (y < doc.from) return { kind: "later", next: `${doc.from}-01-01` };
      if (!row) return { kind: "none" };
      const slot = slotOf(Number(date.slice(5, 7)), Number(date.slice(8, 10)));
      const v = row[slot];
      if (typeof v === "number") return { kind: "day", discharge: v, level: null };
      // (T1701) HYDAT publishes a year in parts: past the last day of its last year it has said nothing yet, so not "no record"
      if (y === doc.from + doc.q.length - 1 && !row.slice(slot).some((x) => typeof x === "number")) return { kind: "none" };
      return { kind: "day", discharge: null, level: null };
    },
  };
}

/** The answer for one station on one day. */
export type DayFlowAnswer =
  | { kind: "flow"; discharge: number; percentile: number | null; place: ReturnType<typeof placeInBand>;
      source: "feed" | "hydat" }
  | { kind: "no-discharge" }      // the station, or that day's record, holds no flow
  | { kind: "no-record" }         // HYDAT has the station past that day and nothing on it
  | { kind: "not-published" }     // past the feed's record and not in HYDAT yet
  | { kind: "pending" }           // the day is not over in the feed yet
  | { kind: "offline" };          // a source it needed could not be reached: asked again later

export interface DayFlowPorts {
  source: WaterSource;
  /** HYDAT's daily means from our data host (`storedHydat`); absent: older days wait (said as offline). */
  hydat?: HydatDaily;
  /** The device's word on being online; `true` where it cannot say. */
  online?: () => boolean;
}

/** THE ONE READ (T170): a station's discharge on a day — the feed's record first, then HYDAT when online. */
export async function flowOnDay(station: string, date: string, ports: DayFlowPorts): Promise<DayFlowAnswer> {
  const id = station as StationId;
  const { source } = ports;
  let params: readonly string[];
  // (T368, owner 2026-11-04: offline is the only state with a fallback) a bundle read that fails is a failure (thrown);
  // only the line being down reads as "offline"
  try { params = await source.gaugeParameters(id); } catch (e) { if (isEnvironment(e)) return { kind: "offline" }; throw e; }
  if (!params.includes("discharge")) return { kind: "no-discharge" };
  let unread = false;
  const got = await source.gaugeSeries(id, "year", "discharge").catch((e) => { unread = true; return offlineAs(null)(e); });   // offline: the envelope unknown
  const series = got?.value ?? null;
  const day = dayIn(series, date);                     // the envelope for the day, whether or not the feed was read
  const ranked = (v: number, from: "feed" | "hydat"): DayFlowAnswer =>
    ({ kind: "flow", discharge: v, percentile: percentileInBand(v, day.band), place: placeInBand(v, day.band),
       source: from });
  // (T1701) the phone's kept copy (`feed/history`) stands in for a feed that was not reached: it may hold part of the days, so
  // nothing is settled from it
  if (got && got.fetchedAt !== null && !got.kept && series) {
    // a day on or after the day the feed was written is not over in its record (S1's rule): never freeze a morning
    if (date >= localDate(got.fetchedAt)) return { kind: "pending" };
    if (day.v !== null) return ranked(day.v, day.fed ? "feed" : "hydat");
  }
  if (!ports.hydat || (ports.online && !ports.online())) return { kind: "offline" };
  let h: HydatDay;
  try { h = await ports.hydat.day(station, date); } catch (e) { if (isEnvironment(e)) return { kind: "offline" }; throw e; }
  // (T1701) neither has it, but the feed itself was not read: asked again, never settled as a day nobody has published
  if (h.kind === "none") return unread || got?.kept ? { kind: "offline" } : { kind: "not-published" };
  if (h.kind === "later") return { kind: "no-record" };
  if (h.discharge !== null) return ranked(h.discharge, "hydat");
  return h.level !== null ? { kind: "no-discharge" } : { kind: "no-record" };
}

/**
 * The station a spot's flow is from: the one the visit recorded (a spot keeps no section, AGENTS 5), else the one the spot keeps
 * (`gauge`, T1701: a visit that came with a share link records no station of its own, and the spot knows it).
 */
export const dayFlowStation = (spot: VisitSpot): string | null =>
  spot.reading?.station ?? spot.leadUp?.station ?? spot.trace?.station ?? spot.gauge?.station ?? null;

/** The visit's own local day. */
export const visitDay = (spot: Pick<VisitSpot, "visitedAt">): string => localDate(spot.visitedAt);

/**
 * Was the spot's reading taken ON the visit day? Its own observation time (else, unreadable, when the spot was saved)
 * on the visit's local day, with a value in it. Such a reading is the day's record and is never replaced.
 */
export function readingIsTheDays(spot: VisitSpot): boolean {
  const r = spot.reading;
  if (!r || (r.discharge === null && r.level === null)) return false;
  const t = r.at ? Date.parse(r.at) : NaN;
  return localDate(Number.isFinite(t) ? t : spot.createdAt) === visitDay(spot);
}

/** (T1701) The stored flow of the VISIT'S day; null when the record is of the day the visit had before its day was changed. */
export const dayFlowOf = (spot: Pick<VisitSpot, "visitedAt" | "dayFlow">): DayFlow | null =>
  spot.dayFlow && spot.dayFlow.date === visitDay(spot) ? spot.dayFlow : null;

/**
 * (T1701) The reading held is another day's: the visit was moved after it was taken. By half a day, so a visit just past midnight
 * keeps the reading of the hour before.
 */
export function readingOfOtherDay(spot: VisitSpot): boolean {
  const r = spot.reading;
  if (!r || (r.discharge === null && r.level === null) || readingIsTheDays(spot)) return false;
  const t = r.at ? Date.parse(r.at) : NaN;
  return Number.isFinite(t) && Math.abs(t - spot.visitedAt) > 12 * 3_600_000;
}

/** (T1701) A "no record" stored before HYDAT's part years were told apart (no `settled`): to be asked once more. */
export const noRecordUnsettled = (spot: VisitSpot): boolean => {
  const df = dayFlowOf(spot);
  return !!dayFlowStation(spot) && !readingIsTheDays(spot) && df?.state === "none" && df.why === "no-record" && !df.settled;
};

/** A spot whose visit day's flow has never been asked for, and should be: it has a station and no reading of the day. */
export function needsDayFlow(spot: VisitSpot): boolean {
  return !!dayFlowStation(spot) && !readingIsTheDays(spot) && !dayFlowOf(spot);
}

/**
 * Worth asking (again): never asked, or asked before HYDAT had the day. A settled answer is not asked again; a "no record" stored
 * before T1701 (no `settled` on it) is, once: a day HYDAT had not reached yet in a part-published year was stored as one.
 */
export function dayFlowAskable(spot: VisitSpot): boolean {
  if (!dayFlowStation(spot) || readingIsTheDays(spot)) return false;
  const df = dayFlowOf(spot);
  return !df || df.state === "not-published" || noRecordUnsettled(spot);
}

/**
 * Ask for the visit day's flow and lay the answer on the spot: the same spot back when nothing is learned (offline,
 * the day not over) or nothing may be asked (a reading of the day, no station). `now` stamps the record.
 */
export async function fillDayFlow(spot: VisitSpot, ports: DayFlowPorts, now: number = clockNow()):
  Promise<{ spot: VisitSpot; answer: DayFlowAnswer | null }> {
  const station = dayFlowStation(spot);
  if (!station || !dayFlowAskable(spot)) return { spot, answer: null };
  const date = visitDay(spot);
  const answer = await flowOnDay(station, date, { ...ports, source: toKeep(ports.source, undefined).source });   // (T1951)
  const rec: DayFlow | null =
    answer.kind === "flow" ? { state: "filled", station, date, discharge: answer.discharge,
                               percentile: answer.percentile, place: answer.place, source: answer.source,
                               filledAt: now }
    : answer.kind === "no-discharge" || answer.kind === "no-record"
      ? { state: "none", station, date, why: answer.kind, askedAt: now, ...(answer.kind === "no-record" ? { settled: true as const } : {}) }
    : answer.kind === "not-published" ? { state: "not-published", station, date, askedAt: now }
    : null;
  return { spot: rec ? { ...spot, dayFlow: rec, updatedAt: now } : spot, answer };
}

/* ---- Q161: the TRIP DAY's gauge panel ---------------------------------------------------------------------------- */
/*
 * owner 2026-10-24: "it should save the date that you set as the time of trip in the add a spot". A spot added for an
 * earlier day froze the panel as the gauges read when it was SAVED — labelled so (T170), but still not the trip's. Now
 * the panel of a spot whose trip day is earlier than its save day is the section's panel (its member set as now) with
 * each member's DAILY MEAN that day, through the one read (`flowOnDay`: discharge only, ranked with core
 * `percentileInBand`), and answered by the same `answerFrom` the map and the sheet use. A spot added the day of the
 * trip is read live, as always. Nothing here reads a save-day reading for an earlier trip day.
 */

/** The trip's local day is before the day the spot was saved. */
export const isBackdated = (spot: Pick<VisitSpot, "visitedAt" | "createdAt">): boolean =>
  visitDay(spot) < localDate(spot.createdAt);

/** A day's answers as the index `answerFrom` reads: each member with a ranked flow that day, nothing for the rest. */
function dayIndex(members: readonly PanelMember[], answers: readonly DayFlowAnswer[]): Parameters<typeof answerFrom>[1] {
  const stations: Record<string, { percentile: number; discharge: number; parameter: "discharge" }> = {};
  members.forEach((m, i) => {
    const a = answers[i];
    // a day's answer, not a donor's state (that is core's `donorState`, over the rows `answerFrom` makes of this)
    const p = a?.kind === "flow" ? a.percentile : null;
    if (p !== null) stations[m.station] = { percentile: p, discharge: p, parameter: "discharge" };
  });
  return { stations };
}

/**
 * THE PANEL ON A DAY: every member's flow that day (`flowOnDay`), then `answerFrom` over them. `pending` when any member
 * could not be read yet (offline, or the day not over in its record): a panel half made of another day is never
 * frozen. A member with no flow that day (level only, no record, not published) is silent in it, as a quiet gauge is. (T2116)
 * `unpublished`: none has a flow, and the archive may still publish one of them.
 */
export async function panelOnDay(panel: Panel, date: string, ports: DayFlowPorts):
  Promise<{ state: "day"; answer: PanelAnswer; unpublished?: true } | { state: "pending" }> {
  panel = panelFor(panel, "discharge");
  const answers = await Promise.all(panel.members.map((m) => flowOnDay(m.station, date, ports)));
  if (answers.some((a) => a.kind === "offline" || a.kind === "pending")) return { state: "pending" };
  const later = answers.some((a) => a.kind === "not-published") && !answers.some((a) => a.kind === "flow") && archiveMayCome(date, clockNow());
  return { state: "day", answer: frozen(panel, answerFrom(panel, dayIndex(panel.members, answers), "discharge")), ...(later ? { unpublished: true as const } : {}) };
}

/**
 * A panel back out of a frozen answer — for a spot saved before Q161 (its section is not kept, AGENTS 5): each row's
 * station, side, catchment, record and the two flags. Who leads: the ranks the rows keep (`frozen`), else the member whose
 * frozen share was raised above its plain one (core `leadShares`) led, and keeps leading.
 */
export function panelOfAnswer(p: PanelAnswer): Panel {
  const kept = p.rows.some((r) => r.lead);
  // the members the frozen answer counted (weight over 0): a quiet or stood-back one weighed nothing
  // (T296) with the through-lake rule applied as the answer was: a damped member's share is not a lead's
  const plain = lakeDamped(p.rows.map((r) => (!(r.weight > 0) || !r.factors ? 0
    : r.factors.share * r.factors.role * r.factors.record)), p.rows.map((r) => r.throughLake === true),
    p.rows.map(() => 0)).weights;
  const total = plain.reduce((a, w) => a + w, 0);
  const led = total > 0 ? p.rows.findIndex((r, i) => r.weight > plain[i]! / total + 1e-9) : -1;
  return { areaKm2: p.areaKm2,
           members: p.rows.map((r, i) => ({ station: r.station, role: r.role, areaKm2: r.areaKm2,
                                            // the frozen answer is a flow panel: its rows carry the discharge
                                            // record, and the day's panel is read in discharge only
                                            years: { discharge: r.years, level: 0 }, regulated: r.regulated,
                                            sameRiver: r.sameRiver, ...(kept ? (r.lead ? { lead: r.lead } : {}) : i === led ? { lead: 1 } : {}),
                                            ...(r.throughLake ? { throughLake: true as const } : {}),
                                            ...(r.near !== undefined ? { near: r.near } : {}) })), ...(p.alone ? { alone: true as const } : {}) };
}

/**
 * AN ANSWER AS A VISIT KEEPS IT: no routes, and (T2146) each gauge's lead rank where the shares do not give it back. With every
 * gauge in ice no share is over 0, and a gauge that answered alone has no raised share: the next visit put another gauge first.
 */
function frozen(panel: Panel, got: PanelAnswer): PanelAnswer {
  const answer = stripRoutes(got), ranks = new Map(panel.members.map((m) => [m.station, m.lead ?? 0]));
  if (panelOfAnswer(answer).members.every((m) => (m.lead ?? 0) === (ranks.get(m.station) ?? 0))) return answer;
  return { ...answer, rows: answer.rows.map((r) => (ranks.get(r.station) ? { ...r, lead: ranks.get(r.station)! } : r)) };
}

/**
 * The trip day's panel for a spot being added for an earlier day: `{panel, panelDay}` for the record. No panel for the
 * section: nothing to freeze. A member that could not be read: `pending`, with the members to read again.
 */
export async function capturePanelOnDay(panel: Panel | undefined, date: string, ports: DayFlowPorts):
  Promise<Pick<VisitSpot, "panel" | "panelDay">> {
  if (!panel) return { panel: null };
  panel = panelFor(panel, "discharge");         // (T2143) a visit is kept in flow: with the gauges that answer it
  const got = await panelOnDay(panel, date, ports);
  return got.state === "day" ? { panel: got.answer, panelDay: { state: "day", date, ...(got.unpublished ? { unpublished: { at: clockNow(), members: panel } } : {}) } }
    : { panel: null, panelDay: { state: "pending", date, members: panel } };
}

/**
 * A spot whose panel is not of its trip day, and could be: a backdated spot with its panel still to read (`pending`),
 * or one saved before Q161 holding a panel read when it was saved. Never a spot whose reading is the trip day's own.
 */
export function needsDayPanel(spot: VisitSpot): boolean {
  // (T314) a spot saved OFFLINE on its own day holds its members pending too (`pendingPanel`): filled live that day
  // (`fillLive`), from the day's record after it
  // (T1927) also when its reading was had and one of its gauges was not
  if (spot.panelDay?.state === "pending") return true;
  if (readingIsTheDays(spot)) return false;
  // (T1701) read for the day the visit had before its day was changed: this day's is still to read
  if (spot.panelDay) return spot.panelDay.date !== visitDay(spot) && !!spot.panel;
  return (isBackdated(spot) || readingOfOtherDay(spot)) && !!spot.panel;
}

/** (T2116) A trip day's panel with no flow in it that the archive may have by now (`archiveDue`). */
export const dayPanelDue = (spot: VisitSpot, now: number): boolean =>
  spot.panelDay?.state === "day" && spot.panelDay.date === visitDay(spot) && !!spot.panel && !readingIsTheDays(spot) && archiveDue(spot.panelDay.unpublished?.at, now);

/** Read the trip day's panel onto a spot that needs it (`needsDayPanel`); the same spot back when nothing is learned. */
export async function fillDayPanel(spot: VisitSpot, ports: DayFlowPorts, now: number = clockNow()): Promise<VisitSpot> {
  const due = dayPanelDue(spot, now);
  if (!needsDayPanel(spot) && !due) return spot;
  const date = visitDay(spot);
  const members = spot.panelDay?.state === "pending" ? spot.panelDay.members
    : (due && spot.panelDay?.state === "day" && spot.panelDay.unpublished?.members) || panelOfAnswer(spot.panel!);
  const got = await panelOnDay(members, date, ports);
  if (got.state === "day") return { ...spot, panel: got.answer, panelDay: { state: "day", date, ...(got.unpublished ? { unpublished: { at: now, members } } : {}) }, updatedAt: now };
  if (due) return spot;
  // still not readable: a spot saved before Q161 is marked pending (its save-day panel is never shown for the trip)
  return spot.panelDay?.state === "pending" ? spot : { ...spot, panelDay: { state: "pending", date, members }, updatedAt: now };
}

/**
 * WHAT "What the water was doing" SHOWS for a saved spot (decided here, drawn by `SpotScreen`):
 *   live     saved on its trip day (or its reading is the trip day's own): its panel and reading as read then;
 *   day      a backdated spot whose panel is the trip day's — each gauge's daily mean that day;
 *   pending  a backdated spot whose trip-day panel is still to read (or was read for the day it had before its day was
 *            changed, T1701): its save-day panel and reading are not shown;
 *   flow     a backdated spot with no panel: the gauge's own flow that day is under "Flow that day".
 */
export function savedGauges(spot: VisitSpot): "live" | "day" | "pending" | "flow" {
  if (readingIsTheDays(spot)) return spot.panelDay?.state === "day" && spot.panelDay.date === visitDay(spot) ? "day" : "live";
  if (spot.panelDay?.state === "day" && spot.panel) return spot.panelDay.date === visitDay(spot) ? "day" : "pending";
  if (spot.panelDay?.state === "pending") return "pending";      // (T314) a same-day spot saved offline too
  if (!isBackdated(spot) && !readingOfOtherDay(spot)) return "live";
  return spot.panel ? "pending" : "flow";
}

/* ---- T314: a spot saved OFFLINE on its own day ---------------------------------------------------------------------- */
/*
 * owner 2026-10-31 ("the refresh for spot data isn't working"): a spot saved with no signal kept its station but no
 * reading and, the feed's index unreachable, no panel — and nothing ever asked again. Its weather and week before
 * filled; its gauges never did (the day's flow is "not over" all that day, and the panel was not even kept). Now the
 * capture keeps the panel's MEMBERS pending (`pendingPanel`, on-device), and a refresh on the visit day reads them and
 * the lead station LIVE (`fillLive`), marked filled in; after the day, the day's record fills them (`fillDayPanel`,
 * `fillDayFlow`), as for a backdated spot.
 */

/** The live index the capture freezes the estimate from (`httpFeed().index()`); null when it could not be read. */
export interface LiveIndex { index(): Promise<Parameters<typeof answerFrom>[1] | null> }

/** A panel answered over the live index: only a real answer is frozen (a "no panel" is a fact about the app). */
export function livePanel(members: Panel, idx: Parameters<typeof answerFrom>[1]): PanelAnswer | null {
  members = panelFor(members, "discharge");
  const got = answerFrom(members, idx, "discharge");
  return got.answer.ok || got.rows.length ? frozen(members, got) : null;
}

/** A visit whose pending panel was read (T314): the panel, no longer pending. */
export function panelFilled(spot: VisitSpot, panel: PanelAnswer): VisitSpot {
  const { panelDay: _, ...rest } = spot;
  return { ...rest, panel };
}

/** The section's panel, its index unreadable (offline): its members kept to read again, never an empty answer. */
export const pendingPanel = (whole: Panel | undefined, date: string): Pick<VisitSpot, "panel" | "panelDay"> => {
  const members = whole && panelFor(whole, "discharge");
  return members && members.members.length ? { panel: null, panelDay: { state: "pending", date, members } } : { panel: null };
};

/** Saved on its own day, which is still today, with gauges still to read: a live read now is that day's. */
export function liveFillable(spot: VisitSpot, now: number = clockNow()): boolean {
  if (isBackdated(spot) || visitDay(spot) !== localDate(now)) return false;
  return spot.panelDay?.state === "pending" || !readingIsTheDays(spot) && !!spot.reading?.station;
}
