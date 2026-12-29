/**
 * A spot: what was true at one point on one day.
 *
 * The distinction that shapes everything else here — a spot is a RECORD, not a view. The
 * gauge reading and the weather are copied in at capture time and never recomputed.
 * Re-deriving them later would quietly rewrite history: the note "took two on a bead" would
 * sit under the wrong conditions forever.
 *
 * It is also the only user-authored data in the app, and the only thing that cannot be
 * re-downloaded. THE RULE THAT MATTERS MOST: spots live in a SEPARATE store from the release. The release is
 * replaced wholesale on every update (staging -> verify -> atomic swap), and anything stored inside it is destroyed
 * by an update; a person's notes and photographs must never share a file with data that gets swapped out. No
 * cross-device sync (decided) — but "no sync" is not "no backup": losing a phone must not silently lose years of
 * notes, so export/import is a requirement, not a nicety. A spot binds to `item_id` (durable across a rebuild,
 * 99.88%), never a `section_id` (94%).
 */
import { latLon, type FrozenTrace, type ShownQuantity } from "@app/core";
import type { PanelAnswer } from "../panel";
import type { ItemId, Panel } from "../index";

/** Weather at the moment of capture. Every field nullable: a spot with no forecast is fine. */
/**
 * One hour's readings.
 *
 * Deliberately the fields that CHANGE over three hours and mean something to a person
 * standing in a river. Wind direction is not here: it belongs to the visit, not to the
 * trend, and three compass bearings in a row read as noise.
 */
export interface WeatherSample {
  /** Hour label, e.g. "2026-08-30T08:00". Null only if the source omitted it. */
  at: string | null;
  tempC: number | null;
  cloudPct: number | null;
  pressureHpa: number | null;
  humidityPct: number | null;
  /**
   * (T1317 B) Millimetres in the hour ENDING at `at` of rain (Open-Meteo's hourly rain and showers, each the sum of
   * the preceding hour; on a visit saved before T2036 `precipitation`, which counts melted snow too). 0 is a reading: a dry hour. Absent on a visit saved before 0.11.0 — never recorded, a blank cell
   * for ever (`./readings`); null: the service sent no value for the hour.
   */
  rainMm?: number | null;
  /** (T1317 B) The 10 m wind at `at`, km/h. Absent: a visit saved before 0.11.0; null: the service sent none. */
  windKph?: number | null;
}

export interface WeatherWindow {
  before: WeatherSample | null;
  at: WeatherSample | null;
  after: WeatherSample | null;
  /**
   * (T1317 review) A refresh filled an hour that had not passed when the visit was saved (`./refresh` `fillWindow`).
   * Absent: every sample as read at the save.
   */
  filledIn?: true;
}

export interface SpotWeather {
  tempC: number | null;
  windKph: number | null;
  windDir: number | null;
  /** Millimetres in the previous three hours. */
  rain3h: number | null;
  pressureHpa: number | null;
  /** WMO code, so the renderer picks the word and the icon, not the fetcher. */
  code: number | null;
  /**
   * The three hours around the visit — an hour before, the hour itself, an hour after.
   *
   * A WINDOW, NOT A VALUE, because the level answers the wrong question. What matters is
   * the CHANGE: a falling barometer with the cloud thickening is a different afternoon from
   * a rising one with the same 60% overhead, and a single reading at 09:00 cannot tell them
   * apart. Fish move on the change.
   *
   * Null when no window could be fetched. Any individual sample may also be null — the
   * first hour the archive returns for a day has no predecessor — and a null sample must
   * render as unknown, never as its neighbour's value.
   *
   * (T1317 review) From 0.11.0 the samples are the whole hour NEAREST the visit − 1 h, the visit and the visit + 1 h
   * (`weather.ts` `windowHours`), and an hour not yet over when it was read is null (never the forecast's figure), filled
   * by a refresh once it has passed. An older window is on the visit's own hour and either side, its hour after often a
   * forecast; it is never filled into.
   */
  window: WeatherWindow | null;
  /** When this was observed. Null means it was never fetched — NOT "now". */
  at: string | null;
  /**
   * True when the reading was filled in after the fact — pinned offline, backfilled once
   * there was a signal. A backdated value is still honest; pretending it was live is not.
   */
  backfilled?: boolean;
  /**
   * (T2086) Only on weather with no value at the visit's hour: the archive was asked long after it should have had the day, and
   * had nothing. Settled, never asked again. Weather with no value and no `none` is still to come: a refresh asks for it again.
   */
  none?: true;
}

/** The gauge reading as it stood that day. */
export interface SpotReading {
  station: string | null;
  discharge: number | null;
  level: number | null;
  /**
   * Which quantity the reading shows and `percentile` is about, as the feed declared it (T106). Absent on a spot
   * saved before then: core's `shownParameter` reads that as discharge, which is what such a spot always showed.
   */
  parameter?: ShownQuantity | null;
  /** Where that sat against this station's own record. */
  percentile: number | null;
  at: string | null;
  backfilled?: boolean;
}

/**
 * One day of the week before a visit, from Open-Meteo's DAILY series (S1).
 *
 * Every field nullable, and a day the service did not return is a day of nulls — never its neighbour's values. A day
 * with EVERY field null is one the service did not have yet (Open-Meteo has every past day in the end): a refresh asks
 * for it again (`leadUpPendingDays`). A day with any value is kept as captured, for ever.
 */
export interface DailyWeather {
  /** The LOCAL day, "2026-08-29". */
  date: string;
  maxC: number | null;
  minC: number | null;
  /** Millimetres of rain, without snow (T2036); on a visit saved before, all precipitation, melted snow too. */
  precipMm: number | null;
  /** The day's strongest 10 m wind, km/h. */
  windMaxKph: number | null;
  /** Open-Meteo's daily WMO code: the most significant weather of the day. The words pick from it. */
  code: number | null;
  /**
   * (T1317 B) The day's mean cloud cover, % (Open-Meteo `cloud_cover_mean`). Absent on a day saved before 0.11.0 — never
   * recorded, a blank cell for ever, and not a reason to ask for the day again (`weatherDayPending`); null: not sent.
   */
  cloudPct?: number | null;
  /** (T1317 B) The day's mean sea-level pressure, hPa (`pressure_msl_mean`). Absent / null as `cloudPct`. */
  pressureHpa?: number | null;
}

/** (T1317 B) One observation of the live feed: when the station took it (as the feed wrote it), and the flow, m³/s. */
export interface FlowSample {
  at: string;
  /** m³/s. 0 is a reading. */
  discharge: number;
}

/**
 * (T1317 B) THE FLOW IN THE HOUR BEFORE, AT AND AFTER THE VISIT, from the lead station's live series (the feed's
 * `recent`, 30-minute steps): for each of `visitedAt` − 1 h, `visitedAt`, `visitedAt` + 1 h, the observation nearest it
 * within `FLOW_SAMPLE_SLACK_MS`, and ONLY when that instant lies inside the series (between its first and last
 * observation). An instant outside it — a backdated visit older than the feed's window, or an hour after a visit saved
 * at the water, which has not happened yet — is null: never a guess, never interpolated, never the day's mean.
 * Discharge only: a level never stands in for a flow.
 */
export interface FlowHours {
  station: string;
  before: FlowSample | null;
  at: FlowSample | null;
  after: FlowSample | null;
  /**
   * An hour was filled in by a refresh after the visit was saved (`./refresh` `fillFlowHours`): typically the hour after
   * a visit saved at the water, which had not happened yet. Each sample still carries the feed's own time.
   */
  backfilled?: true;
}

/** Where a day's mean sat in the station's envelope: a percentile (0–1), or which side of the envelope it fell off. */
export type DayPlace = number | "below" | "above";

/**
 * One day of the matched station's daily means (S1). A day the feed has no mean for stays null — and says which null:
 *
 *   `none: true`  the feed had been published past the day and held nothing for it, or does not carry the station at
 *                 all: asked, and nothing there. Settled; never asked again.
 *   no `none`     the day was not over, or not published yet, when the feed was written: still to come. A refresh asks
 *                 for it again — and so for a week saved before `none` existed (owner bug 2026-10-22).
 */
export interface DailyGauge {
  date: string;
  /** m³/s */
  discharge: number | null;
  /** m */
  level: number | null;
  /** Against the bundle's envelope for that day of the year; null where there is no envelope or no value. */
  dischargePlace: DayPlace | null;
  levelPlace: DayPlace | null;
  /** Only on a day with no mean that will not get one (above). */
  none?: true;
  /** (T2116) Beside `none`: the archive may still publish the day; when it was asked last (ms). Asked again now and then (`archiveDue`). */
  unpublished?: number;
}

/**
 * THE WEEK BEFORE THE VISIT, frozen with the rest of the spot (S1).
 *
 * The visit's own hour says what the sky and the river were doing; a week says how they GOT there — three dry days
 * and a falling river is a different afternoon from the same reading the day after a storm.
 */
export interface LeadUp {
  /** Seven days, oldest first. Null when the weather could not be fetched (offline): a refresh retries it. */
  weather: DailyWeather[] | null;
  /** The station the gauge days are from; null when no gauge speaks for the water (nothing to retry). */
  station: string | null;
  /** Seven days, oldest first; null when the station's days could not be read (a refresh retries it). */
  gauge: DailyGauge[] | null;
  /** Filled in after the visit was saved. */
  backfilled?: boolean;
  /**
   * WHICH half a refresh filled in, so the strip says "filled in afterwards" only under the row it is true of: a
   * refresh that fills the gauge's last three days did not touch the weather (owner bug 2026-10-22). Absent on a
   * week filled before this existed, where `backfilled` speaks for both halves, as it always did.
   */
  filledIn?: { weather?: true; gauge?: true };
  /**
   * Which quantity the station's feed declared when the gauge days were read (T106 review), frozen beside them. The
   * strip shows the spot reading's declared quantity, and this one where the reading declares none: a spot saved
   * offline keeps a reading with nothing in it, and its days are filled in later by a refresh. Absent on a week read
   * before this existed, or when the declaration could not be read.
   */
  parameter?: ShownQuantity | null;
}

/**
 * THE VISIT DAY'S FLOW, FROM THE DAY'S RECORD (T170) — for a spot whose reading was not taken on that day (saved later
 * for an earlier day, or with no reading at all). Filled by a refresh or by "Get the flow for that day", never over a
 * reading taken on the day (`readingIsTheDays`). DISCHARGE ONLY: a level never stands in for a flow.
 *
 *   filled         the day's daily mean, where it came from, and its place in the station's envelope for that day
 *   none           asked, and there is none: the station measures no flow (`no-discharge`), or its record holds nothing
 *                  for that day (`no-record`). Settled; not asked again by a refresh.
 *   not-published  past the feed's record and not yet in HYDAT: asked again by every refresh and on request.
 */
export type DayFlow =
  | { state: "filled"; station: string; date: string;
      /** m³/s, the day's mean. */
      discharge: number;
      /** 0–1 against the station's envelope for that day (core `percentileInBand`, the feed's ranking); null: no envelope. */
      percentile: number | null;
      place: DayPlace | null;
      /** `feed`: ECCC's daily means as the feed keeps them (this year, provisional); `hydat`: HYDAT's published daily mean. */
      source: "feed" | "hydat";
      /** When it was filled (device time). */
      filledAt: number }
  | { state: "none"; station: string; date: string; why: "no-discharge" | "no-record"; askedAt: number;
      /** (T1701) stored since a day HYDAT has not reached yet is told apart from one with no record; absent: asked once more */
      settled?: true }
  | { state: "not-published"; station: string; date: string; askedAt: number };

/**
 * (T1317, owner 2026-11-30: "B: rewrite once into spot + visits list") A SAVED SPOT: the place and what the person wrote
 * about it, and EVERY visit, the first included. Stored this way since 0.11.0 (`spots-v2.spots`); a spot written by an
 * older app is converted once (`./migrate` `convertSpots`), its old file never changed.
 */
export interface Spot {
  id: string;
  /** When the spot was made. Bookkeeping — not when the person was at the water (that is each visit's `visitedAt`). */
  createdAt: number;
  updatedAt: number;

  /** Always stored. Works for the 97.6% of water with no registry item at all. */
  lat: number;
  lon: number;

  /**
   * The water the user picked: the durable id (99.88% across a rebuild), null for unnamed water, which is the ordinary
   * case. NO SECTION ID (owner decision 2026-10-20, AGENTS 5): a section id must never leave the bundle. Spots saved
   * with a `section` lose it in the conversion (`./migrate`).
   */
  item: ItemId | null;
  /** What the water was called when it was pinned. Kept even if the registry renames it. */
  waterName: string | null;

  /** May be empty. `spotLabel()` decides what to show; never render this raw. */
  title: string;
  /**
   * THE SPOT'S OWN DESCRIPTION (owner 2026-11-30: "spot should have its own descript with parking etc seperate from
   * visit"): how to get there, where to stand. A spot from an older app has its first visit's notes here ("Move into
   * the description"). May be empty.
   */
  about: string;
  /** (T310) WHERE TO PARK, optional: the spot's own fact, shared by every visit. Absent: none recorded. */
  parking?: { lat: number; lon: number };
  /** (T1334) The folder it is in (`./folders`), or null: "Not in a folder". */
  folder: string | null;
  /**
   * EVERY visit, the first included, oldest first by `visitedAt`. MAY BE EMPTY (owner 2026-11-30, T1317 E: "user adds spot
   * seperate from visits"): a spot saved with "Skip: spot only", or whose last visit was removed, is a spot with no visit.
   * Everything the spot is (place, water, name, about, parking, folder, its dates) is on the spot, never read from a visit.
   */
  visits: Visit[];
  /** (T1317) How a visit added later reads this spot's water, on a spot with no visit of its own to read it through. */
  gauge?: SpotGauge;
  /** What the conversion found on an older app's spot and could not place (a key no app of ours wrote), kept verbatim. */
  kept?: Record<string, unknown>;
}

/**
 * ONE VISIT: a day at the spot. The record is FROZEN at capture (the water, the weather, the week before, the trip day's
 * flow and panel) and never recomputed; the notes, photos, stars and clarity are the person's own.
 */
export interface Visit {
  /** Its photos are filed under this id (`./photos`): a visit converted from an older app keeps the id they used. */
  id: string;
  /**
   * When they were actually there, which is the only date the record's contents are about. SEPARATE FROM `createdAt`
   * because they are routinely days apart: a visit typed up the following week from a photograph.
   */
  visitedAt: number;
  /** When this visit was recorded (bookkeeping). */
  createdAt: number;
  notes: string;
  /**
   * RELATIVE references to the visit's photographs, "photos/<visit id>-<n>.<ext>" (S1, `./photos`). Relative, never a
   * `file://` path: an app's document directory moves between installs and OS updates.
   */
  photos: string[];

  /** Frozen at capture. Null where the app could not know — never faked. */
  reading: SpotReading | null;
  weather: SpotWeather | null;
  /** The route to the gauge as it stood: its facts and reach count, never its section handles. */
  trace: FrozenTrace | null;
  /**
   * THE ESTIMATE, EXACTLY AS THE APP SHOWED IT — frozen: the donor panel, its weights, its interval and its words, from
   * the same `answerFrom` the map and the sheet run. Null for water nothing can speak for (and very old spots).
   */
  panel: PanelAnswer | null;
  /**
   * (T819 item 3 → T823) THE "SMALL NEXT TO ITS GAUGE" WARNING, frozen with the estimate: the release's sentence (meta
   * `small_water_text`). Absent: no warning. Never composed by the app.
   */
  smallWater?: string;
  /** The week before the visit (S1). Absent: not recorded, and a refresh fills it in. */
  leadUp?: LeadUp | null;
  /** The visit day's flow from the day's record (T170); absent until asked, and on a visit whose reading is the day's. */
  dayFlow?: DayFlow | null;
  /**
   * (T1317 B) The flow in the hour before, at and after the visit, from the live feed (`FlowHours`). Absent: a visit saved
   * before 0.11.0, or none of the three hours lay inside the feed's window when it was saved.
   */
  flowHours?: FlowHours;
  /** WHICH DAY `panel` IS OF, for a visit recorded after its day (Q161). Absent: `panel` was read live on the day. */
  panelDay?: PanelDay | null;
  /** (T1927) `panel` was read more than an hour after the visit and could not be read again: kept for its list of gauges, never shown. */
  panelLate?: true;
  /** How good the day was: 1 … core `RATING.max`; null: not rated. */
  rating: number | null;
  /** (T1317 F) How clear the water was: 1 … core `CLARITY.max` (five drops, core's words); null: not said. */
  clarity: number | null;
  /**
   * The regulation answer a spot froze before 2026-09-23 (the app carried regulations then). Carried by the conversion
   * so nothing a person's phone holds is thrown away; nothing reads it.
   */
  regulation?: unknown;
  /** What the conversion found on an older app's visit and could not place, kept verbatim (`./migrate`); nothing reads it. */
  visitKept?: Record<string, unknown>;
}

/**
 * (T1317, "Skip: spot only") HOW A VISIT READS A SPOT'S WATER when the spot has no visit to read it through. A new visit to
 * a saved spot is read through what the spot's first visit froze (`./visits` `captureVisit`): a spot keeps no section
 * (AGENTS 5), so a spot saved with no visit freezes the same facts here, from the water tapped when it was saved; and the
 * last visit removed leaves its own here. Station ids, catchments and the frozen route only: no section, no reading of
 * any day. Absent on a spot saved with its visit, and on every spot an older app wrote.
 */
export interface SpotGauge {
  /** The gauge panel's members (the speaker the map and the sheet read), read again on each visit's day; null: none speaks. */
  members: Panel | null;
  /** The lead station, whose reading a visit takes; null: none. */
  station: string | null;
  /** The route to the gauge as it stood, without its section handles. */
  trace: FrozenTrace | null;
  /** The release's "small next to its gauge" sentence for that lead (T823), carried to each visit; absent: no warning. */
  smallWater?: string;
}

/** The spot's own facts: everything but its visits. */
export type SpotFacts = Omit<Spot, "visits" | "createdAt">;

/**
 * A SPOT READ AS ONE OF ITS VISITS: the spot's facts with that visit's record laid over them (`./visits` `visitSpot`),
 * and which visit it is. Everything written for one day's record — the record's words, the week before, the trip day's
 * flow and panel, the refresh, "Like your visit?" — reads this. Never stored as it is: `withVisit` writes it back.
 */
export type VisitSpot = SpotFacts & Omit<Visit, "id"> & { visitId: string };

/**
 * THE TRIP DAY'S GAUGE PANEL (Q161). `day`: `panel` is the section's panel with each member's DAILY MEAN that day, from
 * its record (`flowOnDay`, ranked with core `percentileInBand`), never a reading taken on the day the spot was saved.
 * `pending`: some member's day could not be read yet (offline, or the day not over) — `panel` is null and `members` is
 * the panel to read again (station ids and catchments only: a spot keeps no section, AGENTS 5); a refresh fills it.
 */
export type PanelDay =
  /** `unpublished` (T2116): no gauge had a flow that day and the archive may still publish one; when it was asked last (ms), and whom to ask:
   *  the panel shown has no weights then, and so not which gauge leads */
  | { state: "day"; date: string; unpublished?: { at: number; members: Panel } }
  | { state: "pending"; date: string; members: Panel };

/** Where spots live. One file on a phone, browser storage on the web. */
export interface SpotStore {
  list(): Promise<Spot[]>;
  get(id: string): Promise<Spot | null>;
  put(spot: Spot): Promise<void>;
  remove(id: string): Promise<void>;
}

/**
 * What to call a spot on screen.
 *
 * ONE function, because the list, the detail screen and the map pin must agree — and the
 * fallback chain is a judgement, not a formatting detail: the water it is on is a better
 * name than a coordinate, and a coordinate is a better name than "Untitled", which tells
 * a person nothing and takes up the same room.
 */
export function spotLabel(spot: Pick<Spot, "title" | "waterName" | "lat" | "lon">): string {
  if (spot.title.trim() !== "") return spot.title.trim();
  if (spot.waterName) return spot.waterName;
  return latLon(spot);
}

/** True when the spot has no name of its own — the prompt to add one is worth showing. */
export const isUntitled = (spot: Pick<Spot, "title">): boolean => spot.title.trim() === "";
