/**
 * (T1927, owner 2026-12-25, bug r73-season-1) THE WATER AT THE VISIT'S HOUR. A visit of 8:00 written down at 21:30 took the gauges as they
 * read at 21:30, while its own table held the flow of 8:00. A visit more than an hour old (`isLate`) is read from the same gauges' series of the
 * last 72 hours instead: the reading nearest the visit, at most an hour from it. No such reading: none is kept, and the day's mean fills it
 * later (`fillDayFlow`), as for a visit saved with no signal. A visit saved before this is put right from the hour its table holds
 * (`settleHour`), and drawn right until then (`atItsHour`).
 */
import { localDate, now as clockNow, percentileInBand, readingCurrentNow, reported, shownParameter } from "@app/core";
import type { Panel, Parameter, Series, StationId, WaterSource } from "../index";
import { panelFor, type answerFrom, type PanelAnswer } from "../panel";
import { livePanel, liveFillable, panelFilled, panelOfAnswer, readingIsTheDays, visitDay, type LiveIndex } from "./dayFlow";
import { dayIn, declaredQuantity } from "./leadup";
import type { SpotReading, VisitSpot } from "./model";

const HOUR_MS = 3600_000;

/** A reading further than this from the visit is not the water the visit had. */
export const LATE_MS = HOUR_MS;

/** How far back the feed's live series reaches (the publisher's "72 h fine"): an hour older than this is never in it. */
export const FEED_REACH_MS = 72 * HOUR_MS;

/**
 * (T1317 B) How far an observation may sit from the instant it stands for: a quarter hour, half the feed's 30-minute
 * step, so each instant inside the series has at most one nearest observation on each side and a gap is a gap.
 */
export const FLOW_SAMPLE_SLACK_MS = 15 * 60_000;

/** Is a gauge read now too late to be the water of a visit at this time? */
export const isLate = (visitedAt: number, now: number): boolean => now - visitedAt > LATE_MS;

const noReading = (station: string): SpotReading => ({ station, discharge: null, level: null, percentile: null, at: null });

/** The observation nearest the visit, at most `LATE_MS` from it; a day's average (`fineFrom`, T1684) is no hour's reading. */
export function nearestTo(series: Pick<Series, "at" | "values" | "fineFrom"> | null, visitedAt: number): { at: string; value: number } | null {
  let best: { at: string; value: number; off: number } | null = null;
  series?.at.forEach((at, i) => {
    const value = series.values[i], off = Math.abs(Date.parse(at) - visitedAt);
    if (i < (series.fineFrom ?? 0) || typeof value !== "number" || !Number.isFinite(value) || !(off <= LATE_MS)) return;
    if (!best || off < best.off) best = { at, value, off };
  });
  return best && { at: (best as { at: string }).at, value: (best as { value: number }).value };
}

type HourValue = { at: string; value: number; rank: number | null; ice?: true };
/** `unread`: the feed did not answer, so it is asked again; `none`: it answered, and holds nothing near the visit. */
type HourRead = HourValue | "unread" | "none";

/** Where a value stands in the station's envelope for that day; null: it has none. Rejects when the envelope could not be read. */
async function rankOn(source: WaterSource, station: string, q: Parameter, day: string, value: number): Promise<number | null> {
  const year = await source.gaugeSeries(station as StationId, "year", q);
  return year ? percentileInBand(value, dayIn(year.value, day).band) : null;
}

/** (T2116) Does the feed mark the gauge with ice, on the visit's own day? Then no hour of that day is ranked, as today's reading is not (T1845).
 *  "unread": it could not be asked, so nothing is ranked yet and it is asked again. */
async function icy(source: WaterSource, station: string, visitedAt: number): Promise<boolean | "unread"> {
  if (localDate(visitedAt) !== localDate(clockNow())) return false;
  const got = await source.gaugeNow(station as StationId);
  return got ? got.value.ice === true : "unread";
}

/** One gauge at the visit's hour, in one quantity. */
function gaugeAt(source: WaterSource, station: string, q: Parameter, visitedAt: number): Promise<HourRead> {
  const read = async (): Promise<HourRead> => {
    if (!(await source.gaugeParameters(station as StationId)).includes(q)) return "none";
    const got = await source.gaugeSeries(station as StationId, "72h", q);
    if (!got || got.fetchedAt === null) return "unread";          // no answer in time, or the feed not reached
    const near = got.value.parameter === q ? nearestTo(got.value, visitedAt) : null;
    const ice = near ? await icy(source, station, visitedAt) : false;
    if (ice === "unread") return ice;
    if (near && ice) return { ...near, rank: null, ice: true };
    return near ? { ...near, rank: await rankOn(source, station, q, localDate(visitedAt), near.value) } : "none";
  };
  return read().catch(reported("unread" as const));
}

/** The lead station's reading at the visit's hour, in the quantity its feed declares; a reading of nulls where there is none. */
export async function readingAtHour(source: WaterSource, station: string, visitedAt: number): Promise<SpotReading> {
  const q = await declaredQuantity(source, station);
  const got = q ? await gaugeAt(source, station, q, visitedAt) : "unread";
  return typeof got === "string" ? noReading(station)
    : { station, discharge: null, level: null, [q!]: got.value, parameter: q, percentile: got.rank, at: got.at };
}

/**
 * The section's panel with each gauge at the visit's hour, answered by the same `answerFrom`. A gauge with no reading near it is silent.
 * `unread` while any gauge did not answer: a panel of half its gauges would name another gauge, and is never frozen (as `panelOnDay`).
 * `none`: all answered and not one has a reading near the hour.
 */
export async function panelAtHour(panel: Panel, source: WaterSource, visitedAt: number): Promise<PanelAnswer | "unread" | "none"> {
  panel = panelFor(panel, "discharge");
  const read = await Promise.all(panel.members.map((m) => gaugeAt(source, m.station, "discharge", visitedAt)));
  if (read.includes("unread")) return "unread";
  // the index ranks each quantity: `discharge` is the place of the flow, not the flow (as `dayIndex` has it)
  const stations: Record<string, { percentile: number | null; discharge?: number; parameter: "discharge"; ice?: true }> = {};
  panel.members.forEach((m, i) => {
    const r = read[i]!;
    if (typeof r !== "string" && r.ice) stations[m.station] = { percentile: null, parameter: "discharge", ice: true };
    else if (typeof r !== "string" && r.rank !== null) stations[m.station] = { percentile: r.rank, discharge: r.rank, parameter: "discharge" };
  });
  return read.every((r) => r === "none") ? "none" : livePanel(panel, { stations } as Parameters<typeof answerFrom>[1]) ?? "none";
}

/**
 * A SAVED VISIT WHOSE READING IS OF ANOTHER HOUR, with the flow of its own hour in its record (`flowHours.at`, the same gauge): the hour's
 * sample, else null. Discharge only, as those hours are.
 */
function hourHeld(v: VisitSpot): { at: string; discharge: number } | null {
  const r = v.reading, h = v.flowHours?.at;
  if (!r || !h || shownParameter(r) !== "discharge" || r.discharge === null || v.flowHours!.station !== r.station) return null;
  const t = r.at ? Date.parse(r.at) : NaN;
  return readingIsTheDays(v) && Math.abs(t - v.visitedAt) > LATE_MS && Math.abs(Date.parse(h.at) - v.visitedAt) <= FLOW_SAMPLE_SLACK_MS ? h : null;
}

/** Is there a reading to put right from the visit's own hours? */
export const hourSettleable = (v: VisitSpot): boolean => hourHeld(v) !== null;

const withHour = (v: VisitSpot, h: { at: string; discharge: number }, percentile: number | null): VisitSpot => ({
  ...v, reading: { station: v.reading!.station, discharge: h.discharge, level: null, parameter: "discharge", percentile, at: h.at, backfilled: true } });

/** The visit as it is drawn: the flow of its own hour where it holds one, its place for the time of year not known until `settleHour`. */
export function atItsHour(v: VisitSpot): VisitSpot {
  const h = hourHeld(v);
  return h ? { ...withHour(v, h, null), ...(v.panel ? { panelLate: true as const } : {}) } : v;
}

/**
 * The stored visit put right (a refresh): the reading of its hour with its place for the time of year, and the gauge panel of that hour
 * while the feed holds it. After that the panel is kept for its list of gauges (a new visit is read through it) and marked `panelLate`, so
 * it is not shown. The same visit back, to be asked again, while the envelope or (inside the 72 hours) one of the gauges cannot be read.
 */
export async function settleHour(v: VisitSpot, source: WaterSource, now: number = clockNow()): Promise<VisitSpot> {
  const h = hourHeld(v);
  if (!h) return v;
  const station = v.reading!.station!;
  const rank = await icy(source, station, v.visitedAt).then((ice) => (ice === "unread" ? undefined : ice ? null : rankOn(source, station, "discharge", visitDay(v), h.discharge))).catch(reported(undefined));
  if (rank === undefined) return v;
  const next = withHour(v, h, rank);
  if (!v.panel) return next;
  const panel = now - v.visitedAt <= FEED_REACH_MS ? await panelAtHour(panelOfAnswer(v.panel), source, v.visitedAt) : "none";
  if (panel === "unread") return v;
  return panel === "none" ? { ...next, panelLate: true } : { ...next, panel };
}

/**
 * Read a same-day spot's gauges (T314: saved with no signal): the pending panel, and the lead station's reading when it was taken on the visit
 * day (marked filled in). Live within the hour of the visit, else at its hour. The same spot back when nothing could be read.
 */
export async function fillLive(spot: VisitSpot, source: WaterSource, feed: LiveIndex | undefined, now: number = clockNow()): Promise<VisitSpot> {
  if (!liveFillable(spot, now)) return spot;
  const late = isLate(spot.visitedAt, now);
  let next = spot;
  if (spot.panelDay?.state === "pending" && (late || feed)) {
    const { members } = spot.panelDay;
    const idx = late ? null : await feed!.index().catch(() => null);
    const panel = late ? await panelAtHour(members, source, spot.visitedAt) : idx ? livePanel(members, idx) : null;
    if (panel && typeof panel !== "string") next = panelFilled(next, panel);
  }
  const station = spot.reading?.station;
  if (station && !readingIsTheDays(spot)) {
    const live = async (): Promise<SpotReading | null> => {
      const got = (await source.gaugeNow(station as StationId).catch(() => null))?.value;
      // (T2116) as the save itself: a gauge silent for hours has no reading of this visit, and the day's mean fills it later
      return got && readingCurrentNow(got.at, now) ? { station, discharge: got.discharge, level: got.level, parameter: got.parameter, percentile: got.percentile ?? null, at: got.at } : null;
    };
    const got = late ? await readingAtHour(source, station, spot.visitedAt) : await live();
    const t = got?.at ? Date.parse(got.at) : NaN;
    if (got && Number.isFinite(t) && localDate(t) === visitDay(spot) && (got.discharge !== null || got.level !== null))
      next = { ...next, reading: { ...got, backfilled: true } };
  }
  return next === spot ? spot : { ...next, updatedAt: now };
}
