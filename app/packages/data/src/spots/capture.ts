/**
 * Assembling a spot from what the app can find out, right now.
 *
 * Platform-free and side-effect-free: it is handed the sources, so the same function runs
 * in a test with fakes and on a phone with a network.
 *
 * NOTHING HERE INVENTS A VALUE. Each source may fail or be absent, and each failure lands
 * as a null on the record rather than a zero or a guess — the screen then says "not known",
 * which is the truth, and a later backfill can fill it in and mark itself as backfilled.
 */
import { freezeTrace, leadUpDays, localDate, readingCurrentNow, reported, reportFailure, type FrozenTrace, now as clockNow } from "@app/core";
import { answerFrom } from "../panel";
import { leadOver, smallWaterText, speakerFor, speaks, type Speaker } from "../standing";
import type { ItemId, WaterSource, SectionId, Series, StationId } from "../index";
import type { DailyWeather, FlowHours, FlowSample, SpotReading, SpotWeather, Visit, VisitSpot } from "./model";
import { leadUpFor } from "./leadup";
import { capturePanelOnDay, fillDayFlow, livePanel, pendingPanel, type DayFlowPorts } from "./dayFlow";
import { FEED_REACH_MS, FLOW_SAMPLE_SLACK_MS, isLate, panelAtHour, readingAtHour } from "./hourFlow";
import type { WeatherAhead } from "./likeVisit";
import { fastPorts } from "./fastFail";

/**
 * Weather, from wherever weather comes from.
 *
 * A PORT, not an implementation. There is no weather service wired into this app yet, so
 * the default returns null and the spot records that it does not know. Naming the shape now
 * means the screen, the record and the backfill are all written against the real thing.
 */
export interface WeatherSource {
  at(lat: number, lon: number, when: Date): Promise<SpotWeather | null>;
  /**
   * S1: the DAILY weather for these local days ("2026-08-23" …), for the week before a visit. Null when it could not
   * be fetched. Optional: a source without it records no lead-up weather, said as unknown.
   */
  days?(lat: number, lon: number, days: readonly string[]): Promise<DailyWeather[] | null>;
  /**
   * T51: the forecast for the coming days (with the past days the rain window needs), for "Like your visit?". Null
   * when it could not be fetched. Optional: a source without it scores the coming days on flow alone.
   */
  ahead?(lat: number, lon: number): Promise<WeatherAhead | null>;
}

/** The honest default: no service, so no weather, said out loud. */
export const noWeather: WeatherSource = { at: async () => null };

export interface CaptureInput {
  source: WaterSource;
  weather?: WeatherSource;
  at: { lat: number; lon: number };
  item: ItemId | null;
  /**
   * The reach tapped, used ONLY to look up the reading, the trace and the estimate while
   * capturing. It is never stored on the spot (AGENTS 5).
   */
  section: SectionId | null;
  waterName: string | null;
  title: string;
  /**
   * When the person was at the water. Defaults to now.
   *
   * THE ONLY DATE THIS FUNCTION TAKES, and it replaced a separate `on: PlainDate`. Two date
   * inputs is two dates that can disagree — and they did: the test that caught this passed
   * `on: 2026-08-30` alongside a `now` in August 2025, and nothing complained, because each
   * value was used for something different. Weather and gauge reading are claims about one
   * instant, so they take one instant.
   */
  visitedAt?: number;
  /** The live index, so the estimate can be frozen as the reader saw it. */
  feed?: { index(): Promise<Parameters<typeof answerFrom>[1]> };
  /**
   * Q161: HYDAT and the device's online word, for a trip on an EARLIER day than today — its gauges are read from that
   * day's record (`flowOnDay`), never from the live feed. Absent: the feed's own daily series only; older days wait.
   */
  history?: Omit<DayFlowPorts, "source">;
  now?: number;
  id?: () => string;
}

type LeadRows = ReturnType<typeof answerFrom>["rows"];

/** The estimate as the app had it, or null when there is no feed or no panel. (T1927) `atHour`: the visit was over an hour ago, so its gauges at that hour. */
async function panelFor(source: WaterSource, section: SectionId | null, feed: CaptureInput["feed"],
                        date: string, atHour: number | null): Promise<Pick<Visit, "panel" | "panelDay"> & { levelRows?: LeadRows; leadRows?: LeadRows }> {
  if (!feed || !section) return { panel: null };
  try {
    const [panels, idx] = await Promise.all([source.panelsFor([section]),
                                             feed.index().then((i) => i ?? null, reported(null))]);
    const members = panels.get(section);
    // (T314) the index unreadable (offline): the panel's members are kept, and a refresh reads them
    if (!idx) return pendingPanel(members, date);
    // Only a real answer is worth freezing: "no panel" is not a fact about that day, it is
    // a fact about the app, and it would read as one on a spot opened a year later.
    // (T586, T580 F9) the level answer's rows too, kept only to choose the lead the sheet chooses (`leadOver`); never frozen
    if (members && atHour !== null) {
      const panel = await panelAtHour(members, source, atHour);
      // not whole yet: kept pending, and the lead is chosen as the sheet chooses it now, never from half the gauges
      return { ...(typeof panel === "string" ? pendingPanel(members, date) : { panel }), leadRows: livePanel(members, idx)?.rows ?? [],
               levelRows: answerFrom(members, idx, "level").rows };
    }
    return { panel: members ? livePanel(members, idx) : null, ...(members ? { levelRows: answerFrom(members, idx, "level").rows } : {}) };
  } catch (e) {
    // A spot must save. A missing estimate is a smaller loss than a lost record. (T368 Q7) Reported unless offline.
    reportFailure(e);
    return { panel: null };
  }
}

/**
 * A NEW SPOT, read as its one visit (T1317): the spot's facts and its first visit's record, the visit's id the spot's (its
 * photos are filed under it, as a first visit's always were). `spotOf` (`./visits`) makes the stored spot of it.
 */
export async function captureSpot(raw: CaptureInput): Promise<VisitSpot> {
  // (T307) offline the network asks are not made, flaky they are cut short: the spot saves with what the device holds
  const input: CaptureInput = { ...raw, ...fastPorts(raw, raw.history?.online) } as CaptureInput;
  const { source, at, item, section, waterName } = input;
  const now = input.now ?? clockNow();
  const visitedAt = input.visitedAt ?? now;
  /*
   * THE TRIP'S DAY, NOT THE SAVE'S (owner 2026-10-24, Q161: "it should save the date that you set as the time of trip
   * in the add a spot"). A trip on an earlier day than today is recorded from THAT day's record — the lead gauge's
   * daily mean (`fillDayFlow`) and the section's panel with every member's daily mean that day (`capturePanelOnDay`),
   * both through the one history read (`flowOnDay`) — and never from the live feed, which is today's river. Offline or
   * the day not over: saved as pending, filled by a refresh. A trip today is read live, or (T1927) at its own hour when that
   * was more than an hour ago.
   */
  const earlier = localDate(visitedAt) < localDate(now);
  const late = !earlier && isLate(visitedAt, now);
  const ports: DayFlowPorts = { source, ...input.history };

  // In parallel where nothing depends on anything: this runs while a person is looking at a "saving" spinner, and
  // round trips in series are longer to look at.
  const sky = (input.weather ?? noWeather).at(at.lat, at.lon, new Date(visitedAt));
  const [speaker, panelled] = await Promise.all([
    // WHO SPEAKS (T105): the speaker the map colours by and the sheet reads, `speakerFor`. A failed lookup fails the
    // capture (a spot must not freeze "no gauge speaks here" because a read failed).
    speakerOf(source, section),
    // THE ANSWER THE APP WAS SHOWING, through the same function the map and the sheet use.
    // Without a feed there is nothing to freeze and the spot keeps only the reading.
    // An earlier trip day: the same panel, each member's daily mean that day (Q161).
    earlier ? panelOnTripDay(source, section, localDate(visitedAt), ports)
            : panelFor(source, section, input.feed, localDate(visitedAt), late ? visitedAt : null),
  ]);
  const { panel, levelRows, leadRows, ...onDay } = panelled as typeof panelled & { levelRows?: LeadRows; leadRows?: LeadRows };     // `panelDay` only on an earlier trip day (Q161)
  // THE SHEET'S STATION (`sheetLead`): never the station `section_gauge` matched to the reach unless it speaks here, so
  // a saved spot cannot quote a gauge the sheet refused (T105 review).
  // (T586, T580 F9) ONE LEAD per water and day, chosen in FLOW as the sheet chooses it (`leadOver`): what the angler was looking
  // at (Flow or Level) never picks it, so the frozen flow estimate and the lead agree; the level ranking only where no gauge answers in flow.
  const lead = leadOver(speaker, { discharge: panel?.rows ?? leadRows ?? [], level: levelRows ?? [] }, null).lead;
  // (T819 item 3, owner 2026-11-16) THE SPOT'S GAUGE IS THE NETWORK THE MAP COLOURS WITH: this speaker's lead, as the
  // sheet's, so a spot never says what the map and the sheet do not. A lead far bigger than the water still speaks, with
  // a warning (owner: "Allow, with a warning"); WHEN and the sentence are Python's (T823: `Panel.small`, the release's
  // `small_water_text`, through `smallWaterText`), frozen below; no ratio or threshold in TS.
  const smallText = smallWaterText(speaker, lead);
  const [reading, trace, weather, leadUp, flowHours] = await Promise.all([
    // an earlier trip day holds no live reading: its flow is that day's record (`dayFlow`, below)
    earlier ? Promise.resolve(lead ? { station: lead, discharge: null, level: null, percentile: null, at: null } : null)
            : late && lead ? readingAtHour(source, lead, visitedAt) : readingFor(source, lead, now),
    traceFor(source, section, speaker),
    sky,
    // S1: the seven days before the visit — daily weather and the station's daily means.
    leadUpFor(source, input.weather, at, lead, leadUpDays(visitedAt), input.feed),
    // (T1317 B) the hour before, at and after the visit, only where the live feed still holds them
    flowHoursFor(source, lead, visitedAt, now),
  ]);

  const id = input.id?.() ?? `spot_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const spot: VisitSpot = {
    panel,
    ...onDay,
    id, visitId: id,
    createdAt: now, updatedAt: now, visitedAt,
    lat: at.lat, lon: at.lon,
    item, waterName,
    // May be "". A spot without a title is a perfectly good spot — it has a place, a
    // date and what the water was doing — and "Untitled spot" is a placeholder pretending
    // to be a name. The list falls back to the water or the coordinates, which are true.
    title: input.title || waterName || "",
    about: "", folder: null,
    notes: "", photos: [], rating: null, clarity: null,
    reading, weather, trace, leadUp,
    // the warning, frozen with the estimate it is about (T823)
    ...(smallText ? { smallWater: smallText } : {}),
    ...(flowHours ? { flowHours } : {}),
  };
  // the trip day's own flow, through the one fill a refresh and "Get the flow for that day" use; offline: asked later
  return earlier ? (await fillDayFlow(spot, ports, now)).spot : spot;
}

const HOUR_MS = 3600_000;

export { FEED_REACH_MS, FLOW_SAMPLE_SLACK_MS };

/**
 * (T1317 B) THE FLOW AN HOUR BEFORE, AT AND AN HOUR AFTER `visitedAt`, out of a station's live series (`FlowHours`).
 * Pure. For each instant: the observation carrying a flow nearest it (the earlier on a tie) within
 * `FLOW_SAMPLE_SLACK_MS`, and only when the instant lies between the series' first and last observation that carries a
 * flow — outside it the feed does not know, and the hour is null. Null when none of the three is known, or the series is
 * not discharge (a level never stands in for a flow).
 */
export function flowHoursIn(series: Pick<Series, "at" | "values" | "parameter" | "fineFrom"> | null, station: string,
                            visitedAt: number): FlowHours | null {
  if (!series || series.parameter !== "discharge") return null;
  const obs = series.at.flatMap((at, i) => {
    if (i < (series.fineFrom ?? 0)) return [];   // (T1684) a day's average is no hour's reading
    const t = Date.parse(at), v = series.values[i];
    return Number.isFinite(t) && typeof v === "number" && Number.isFinite(v) ? [{ at, t, v }] : [];
  });
  if (!obs.length) return null;
  const first = Math.min(...obs.map((o) => o.t)), last = Math.max(...obs.map((o) => o.t));
  const hour = (target: number): FlowSample | null => {
    if (target < first || target > last) return null;     // outside the live feed's window: not known, never guessed
    let best: (typeof obs)[number] | null = null;
    for (const o of obs) {
      const d = Math.abs(o.t - target);
      if (d > FLOW_SAMPLE_SLACK_MS) continue;
      const bd = best ? Math.abs(best.t - target) : Infinity;
      if (d < bd || (d === bd && best && o.t < best.t)) best = o;
    }
    return best ? { at: best.at, discharge: best.v } : null;
  };
  const before = hour(visitedAt - HOUR_MS), at = hour(visitedAt), after = hour(visitedAt + HOUR_MS);
  return before || at || after ? { station, before, at, after } : null;
}

/**
 * (T1317 B) The lead station's flow around the visit, from the live feed's series (`flowHoursIn`).
 *
 * (T1317 review) WHILE THE FEED CAN STILL HOLD THE VISIT'S HOURS (the hour after no older than `FEED_REACH_MS`), the
 * answer is always kept, empty hours and all: a visit saved at the water has no hour after yet and often no hour at
 * either (the feed lags its stations), and a read that failed, timed out or found nothing leaves the same empty hours —
 * a refresh fills each once the feed holds it (`./refresh`). Null only with no station, or a visit older than that.
 */
export async function flowHoursFor(source: WaterSource, station: string | null, visitedAt: number,
                                   now: number = clockNow()): Promise<FlowHours | null> {
  if (!station) return null;
  const empty: FlowHours = { station, before: null, at: null, after: null };
  // (T1317 review) a station that measures no flow will never fill an hour: no empty hours for it. Its quantities are
  // the release's (`gaugeParameters`); when they cannot be read (reported unless offline) or the release lists none
  // for it (unknown, not "no flow"), the hours are kept, as for any unread hour.
  const flowless = await Promise.resolve().then(() => source.gaugeParameters(station as StationId))
    .then((p) => p.length > 0 && !p.includes("discharge"), reported(false));
  const reachable = !flowless && now - (visitedAt + HOUR_MS) <= FEED_REACH_MS;
  try {
    const got = await source.gaugeSeries(station as StationId, "72h", "discharge");
    return flowHoursIn(got?.value ?? null, station, visitedAt) ?? (reachable ? empty : null);
  } catch (e) {
    reportFailure(e);   // (T368 Q7) reported unless offline; the visit saves, its hours left for a refresh
    return reachable ? empty : null;
  }
}

/** The section's panel with each member's daily mean on the trip day (Q161); a failed lookup freezes no panel. */
async function panelOnTripDay(source: WaterSource, section: SectionId | null, date: string, ports: DayFlowPorts):
  Promise<Pick<Visit, "panel" | "panelDay">> {
  if (!section) return { panel: null };
  try {
    const panels = await source.panelsFor([section]);
    return await capturePanelOnDay(panels.get(section), date, ports);
  } catch (e) {
    // A spot must save. A missing estimate is a smaller loss than a lost record. (T368 Q7) Reported unless offline.
    reportFailure(e);
    return { panel: null };
  }
}

/** Who speaks for the reach (`speakerFor`, T105): its panel, else the station in its lake, else nobody. */
async function speakerOf(source: WaterSource, section: SectionId | null): Promise<Speaker | null> {
  if (!section) return null;
  const [panels, lakes] = await Promise.all([source.panelsFor([section]), source.lakeStationsFor([section])]);
  return speakerFor(panels.get(section), lakes.get(section));
}

/** The lead station's reading. No station (nothing speaks for the water) is the refusal: no reading at all. */
async function readingFor(source: WaterSource, station: StationId | null, now: number):
  Promise<SpotReading | null> {
  // NO SPEAKER IS THE REFUSAL. Recording a number anyway would freeze a wrong answer into a saved spot permanently,
  // and a spot is forever.
  if (!station) return null;
  const got = await source.gaugeNow(station);
  // (T1205) a reading not current by the clock (an offline phone's kept copy) is not frozen into a spot as the conditions of this visit
  if (!got || !readingCurrentNow(got.value.at, now)) return { station, discharge: null, level: null,
                     percentile: null, at: null };
  return {
    station,
    discharge: got.value.discharge,
    level: got.value.level,
    parameter: got.value.parameter,
    percentile: got.value.percentile ?? null,
    at: got.value.at ?? null,
  };
}

async function traceFor(source: WaterSource, section: SectionId | null, speaker: Speaker | null):
  Promise<FrozenTrace | null> {
  if (!section) return null;
  const link = await source.gaugeForSection(section);
  // THE MATCH RECORD, only for a station that speaks here — as the sheet shows it (T105).
  if (!link || !speaks(speaker, link.station))
    return { station: null, stationName: null, trust: null, reaches: 0,
             metres: null, reachMagnitude: null, gaugeMagnitude: null,
             lon: null, lat: null };
  // FROZEN WITHOUT ITS HANDLES: the walk's section ids name reaches of this atlas only.
  return freezeTrace({
    station: link.station, stationName: link.name, trust: link.trust,
    path: await source.traceToGauge(section),
    metres: link.metres ?? null,
    rel: link.rel ?? null,
    reachMagnitude: link.reachMagnitude || null,
    gaugeMagnitude: link.gaugeMagnitude || null,
    // FROZEN WITH THE REST OF THE SPOT. The station does not move, but a spot pinned
    // before this field existed carries null and draws no route — which is the truth about
    // what was recorded, not a failure to load.
    lon: link.lon,
    lat: link.lat,
  });
}
