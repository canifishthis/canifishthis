/**
 * (T1317 B) A VISIT'S READINGS FOR THE ONE TABLE: the week before, day by day, then the hour before / at / after the
 * visit, for each row — flow, air, rain, wind, cloud, pressure. Owner 2026-11-29: "the spots conditions should have in
 * the weather table also the flow data. This table should also contain the 1 hr before/after and now."
 *
 * PURE, and ONLY WHAT THE RECORD HOLDS. Every cell is a number or null; null is a blank cell — never recorded (a visit
 * saved before 0.11.0 has no hourly rain, wind or flow and no daily cloud or pressure), or not known when it was saved.
 * 0 is a reading (a dry day, a calm hour), never a blank. Nothing is filled from a neighbour, interpolated, or copied
 * from a day into an hour; the composing of cells into a table (and its words) is core's.
 *
 * Where each cell comes from:
 *   flow      days: the station's daily mean (`leadUp.gauge[].discharge`); hours: `flowHours` (the live feed)
 *   air       days: max and min (`leadUp.weather[]`); hours: the weather window's `tempC`
 *   rain      days: `precipMm`; hours: the window's `rainMm` (the hour ending at the sample)
 *   wind      days: the day's strongest wind (`windMaxKph`); hours: the window's `windKph`
 *   cloud     days: the day's mean (`cloudPct`); hours: the window's `cloudPct`
 *   pressure  days: the day's mean (`pressureHpa`); hours: the window's `pressureHpa`
 * The hours are the record's own: the weather window's three samples and `flowHours`' three; the visit's single
 * `reading` and `weather` instants are NOT laid into a column (they are of the moment the visit was saved, which for a
 * visit typed up later is not the visit's hour).
 */
import { leadUpDays } from "@app/core";
import type { Visit, WeatherSample } from "./model";

/** The three hours around the visit. */
export interface HourCells {
  before: number | null;
  at: number | null;
  after: number | null;
}

/** One row: a value per day of the week before (oldest first, aligned to `VisitReadings.days`), then the hours. */
export interface ReadingRow extends HourCells {
  week: (number | null)[];
}

/** The air row: each day has its max and its min; an hour has one temperature. */
export interface AirRow extends HourCells {
  week: { maxC: number | null; minC: number | null }[];
}

export interface VisitReadings {
  /** The week before the visit, B.C.'s days, oldest first (core `leadUpDays`): the columns of every row's `week`. */
  days: string[];
  /**
   * The three hour columns, epoch ms: the visit − 1 h, the visit, the visit + 1 h. The flow is the feed's observation
   * nearest each (within a quarter hour, `FlowSample.at`); the weather the whole hour nearest each (`weather.ts`
   * `windowHours`; its rain the hour ending then).
   */
  hours: [number, number, number];
  /** m³/s, discharge only. */
  flow: ReadingRow;
  /** °C. */
  air: AirRow;
  /** mm. */
  rain: ReadingRow;
  /** km/h. */
  wind: ReadingRow;
  /** %. */
  cloud: ReadingRow;
  /** hPa. */
  pressure: ReadingRow;
}

const HOUR_MS = 3600_000;

/** A stored number as a cell: absent, null, or not a finite number is a blank; 0 stays 0. */
const cell = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** The record a visit's readings are read from: any visit, or a spot read as one (`VisitSpot`). */
export type ReadingsRecord = Pick<Visit, "visitedAt" | "weather" | "leadUp"> & Partial<Pick<Visit, "flowHours">>;

/** The visit's readings, row by row (above). Pure; reads an old visit and a new one alike. */
export function visitReadings(v: ReadingsRecord): VisitReadings {
  const days = leadUpDays(v.visitedAt);
  const wDay = (d: string) => v.leadUp?.weather?.find((x) => x.date === d);
  const gDay = (d: string) => v.leadUp?.gauge?.find((x) => x.date === d);
  const win = v.weather?.window ?? null;
  const hours = (pick: (s: WeatherSample) => unknown): HourCells => ({
    before: win?.before ? cell(pick(win.before)) : null,
    at: win?.at ? cell(pick(win.at)) : null,
    after: win?.after ? cell(pick(win.after)) : null,
  });
  const fh = v.flowHours;
  return {
    days,
    hours: [v.visitedAt - HOUR_MS, v.visitedAt, v.visitedAt + HOUR_MS],
    flow: {
      week: days.map((d) => cell(gDay(d)?.discharge)),
      before: cell(fh?.before?.discharge), at: cell(fh?.at?.discharge), after: cell(fh?.after?.discharge),
    },
    air: { week: days.map((d) => ({ maxC: cell(wDay(d)?.maxC), minC: cell(wDay(d)?.minC) })), ...hours((s) => s.tempC) },
    rain: { week: days.map((d) => cell(wDay(d)?.precipMm)), ...hours((s) => s.rainMm) },
    wind: { week: days.map((d) => cell(wDay(d)?.windMaxKph)), ...hours((s) => s.windKph) },
    cloud: { week: days.map((d) => cell(wDay(d)?.cloudPct)), ...hours((s) => s.cloudPct) },
    pressure: { week: days.map((d) => cell(wDay(d)?.pressureHpa)), ...hours((s) => s.pressureHpa) },
  };
}
