/**
 * (T1317, owner 2026-11-30: "the spots conditions should have in the weather table also the flow data. This table should
 * also contain the 1 hr before/after and now. It will then be stable to see all dates. But will start by showing the far
 * right with hour before and after and now.") THE ONE TABLE of a visit's page, built from the visit's FROZEN RECORD.
 *
 * Days across (the week before, oldest first), then the hour before / at / after; the rows are Flow, Air, Rain, Wind,
 * Cloud and Pressure. THE RULE: a cell the record does not hold is BLANK ("" here; the page draws it empty and says "not
 * recorded" aloud), never a neighbour's value and never a guess. The record holds today: the week's daily air, rain and wind
 * and the daily flow (`leadUp`), the three hours' air, cloud and pressure (`weather.window`), the wind at the visit's hour
 * (`weather.windKph`) and the flow at it when the reading was taken on the day. Hourly rain and wind, daily cloud and
 * pressure and hourly flow come from `readings` (T1317 step 4); an old visit that holds none of them leaves those cells blank.
 *
 * PURE and structural: it reads the few fields it names, so any stored visit (or a spot read as one) is accepted.
 */
import { bcFields, bcWeekdayAbbr, leadUpDays, pad2 } from "./day";
import { SPOT_PAGE_WORDS } from "./spotPageWords";
import { figure } from "./standing";
import { weatherCell, weatherMark, type Units } from "./units";

interface DayAir { date: string; maxC: number | null; minC: number | null; precipMm: number | null; windMaxKph: number | null }
interface DayFlowCell { date: string; discharge: number | null }
interface HourSample { tempC: number | null; cloudPct: number | null; pressureHpa: number | null }

/** What the table reads of a visit's record. */
export interface TableRecord {
  visitedAt: number;
  weather: { tempC: number | null; windKph: number | null; pressureHpa: number | null;
             window: { before: HourSample | null; at: HourSample | null; after: HourSample | null } | null } | null;
  leadUp?: { weather: readonly DayAir[] | null; gauge: readonly DayFlowCell[] | null } | null;
  /** the flow at the visit's hour in m³/s, only when the record holds one for that hour (a reading taken on the day) */
  flowAt?: number | null;
  /**
   * (T1317 step 4) the record's readings row by row, handed in by the ui layer from `visitReadings` (core cannot import data):
   * the week's daily cloud and pressure and the three hours' rain, wind and flow. Absent, those cells are blank.
   */
  readings?: TableReadings | null;
}

/** One reading row of `visitReadings`: a value per day of the week (aligned to `days`), then the three hours; null = not held. */
export interface ReadingsRow { week: readonly (number | null)[]; before: number | null; at: number | null; after: number | null }
export interface TableReadings {
  days: readonly string[];
  /** epoch ms: the visit - 1 h, the visit, the visit + 1 h (the hour columns' times) */
  hours: readonly [number, number, number];
  flow: ReadingsRow; rain: ReadingsRow; wind: ReadingsRow; cloud: ReadingsRow; pressure: ReadingsRow;
}

export type HourKey = "before" | "at" | "after";
export interface TableCol {
  key: string;
  /** "Mon 25" for a day, "7:30" for an hour */
  head: string;
  /** the day's full name aloud ("Monday 25"), or the hour's ("7:30, the hour of the visit") */
  said: string;
  group: "day" | "hour";
  /** the visit's own hour: highlighted */
  at: boolean;
}
export interface TableRow {
  key: string;
  label: string;
  unit: string;
  /** one text per column, "" = blank */
  cells: readonly string[];
  /** one spoken label per column: "Rain, Mon 25: 8 mm" or "Rain, Mon 25: not recorded" */
  said: readonly string[];
}
export interface VisitTable {
  cols: readonly TableCol[];
  rows: readonly TableRow[];
  /** where the table is when it opens: scrolled to the far right, on the hours */
  opensAt: "end";
  /** how many day columns precede the hours */
  days: number;
}

const round0 = (v: number | null | undefined): string => (v === null || v === undefined || !Number.isFinite(v) ? "" : String(Math.round(v)));

/** A readings row's cell for a day of the week, as text ("" when the record holds none). */
const weekOf = (r: TableRecord, row: "cloud" | "pressure", date: string): string => {
  const i = r.readings?.days.indexOf(date) ?? -1;
  return i < 0 ? "" : round0(r.readings![row].week[i]);
};
/** A readings row's cell for an hour ("" when the record holds none). */
const hourOf = (r: TableRecord, row: "flow" | "rain" | "wind", h: HourKey): number | null => r.readings?.[row][h] ?? null;

/** Each row's day cell: from that day's air or flow entry of the week before (null: the record has none). */
const ROW = SPOT_PAGE_WORDS.visit.rows;
const DAY_CELLS: readonly { key: string; label: string; unit: string;
                            of: (r: TableRecord, date: string, u: Units) => string }[] = [
  { key: "flow", ...ROW.flow,
    of: (r, d) => { const g = r.leadUp?.gauge?.find((x) => x.date === d)?.discharge; return g === null || g === undefined ? "" : figure(g); } },
  { key: "air", ...ROW.air,
    of: (r, d, u) => { const w = r.leadUp?.weather?.find((x) => x.date === d);
                       return w && w.maxC !== null && w.minC !== null ? `${weatherCell("air", w.maxC, u)}/${weatherCell("air", w.minC, u)}` : ""; } },
  { key: "rain", ...ROW.rain, of: (r, d, u) => weatherCell("rain", r.leadUp?.weather?.find((x) => x.date === d)?.precipMm, u) },
  { key: "wind", ...ROW.wind, of: (r, d, u) => weatherCell("wind", r.leadUp?.weather?.find((x) => x.date === d)?.windMaxKph, u) },
  // the day's mean cloud and pressure (T1317 step 4): blank on a visit saved before they were kept
  { key: "cloud", ...ROW.cloud, of: (r, d) => weekOf(r, "cloud", d) },
  { key: "pressure", ...ROW.pressure, of: (r, d) => weekOf(r, "pressure", d) },
];

/** Each row's hour cell: before / at / after the visit. The visit's own hour also has the observation at capture. */
const HOUR_CELLS: Record<string, (r: TableRecord, h: HourKey, u: Units) => string> = {
  // the feed's hour (`flowHours`), else the reading taken on the day for the visit's own hour; never a day's mean
  flow: (r, h) => { const v = hourOf(r, "flow", h) ?? (h === "at" ? r.flowAt ?? null : null); return v === null ? "" : figure(v); },
  air: (r, h, u) => weatherCell("air", r.weather?.window?.[h]?.tempC ?? (h === "at" ? r.weather?.tempC : null), u),
  rain: (r, h, u) => weatherCell("rain", hourOf(r, "rain", h), u),
  wind: (r, h, u) => weatherCell("wind", hourOf(r, "wind", h) ?? (h === "at" ? r.weather?.windKph : null), u),
  cloud: (r, h) => round0(r.weather?.window?.[h]?.cloudPct),
  pressure: (r, h) => round0(r.weather?.window?.[h]?.pressureHpa ?? (h === "at" ? r.weather?.pressureHpa : null)),
};

const HOUR = 3_600_000;

/** "7:30" on the B.C. clock, 24 hours */
const clock = (ms: number): string => { const f = bcFields(ms); return `${f.hour}:${pad2(f.minute)}`; };

/** The visit's table. Seven days, then three hours; every row has a cell under every column. */
export function visitTable(r: TableRecord, opts: { hours?: boolean; /** (T1458) air, rain and wind in °F, in, mph */ units?: Units } = {}): VisitTable {
  const u = opts.units ?? "metric";
  const W = SPOT_PAGE_WORDS.visit;
  const dates = leadUpDays(r.visitedAt);
  const cols: TableCol[] = [
    ...dates.map((d): TableCol => {
      const ms = Date.parse(`${d}T20:00:00Z`);     // a day's weekday is read at noon-ish UTC: no zone moves the date
      const dayNo = String(Number(d.slice(8, 10)));
      return { key: d, head: `${bcWeekdayAbbr(ms)} ${dayNo}`, said: `${bcWeekdayAbbr(ms)} ${dayNo}`, group: "day", at: false };
    }),
    ...([["before", -1], ["at", 0], ["after", 1]] as const).map(([k, n]): TableCol => {
      const t = clock(r.readings ? r.readings.hours[n + 1]! : r.visitedAt + n * HOUR);
      return { key: k, head: t, said: k === "at" ? `${t}, the visit` : k === "before" ? `${t}, the hour before` : `${t}, the hour after`,
               group: "hour", at: k === "at" };
    }),
  ];
  // (T1317 review) the hours are of the day the record was read for: where that is not the visit's day they are not drawn
  const hours = opts.hours ?? true;
  if (!hours) cols.splice(dates.length);
  const rows = DAY_CELLS.map((row): TableRow => {
    const cells = [...dates.map((d) => row.of(r, d, u)), ...(hours ? (["before", "at", "after"] as const).map((h) => HOUR_CELLS[row.key]!(r, h, u)) : [])];
    const unit = row.key === "air" || row.key === "rain" || row.key === "wind" ? weatherMark(row.key, u) : row.unit;
    return { key: row.key, label: row.label, unit, cells,
             said: cells.map((c, i) => `${row.label}, ${cols[i]!.said}: ${c === "" ? W.notRecorded : `${c} ${unit}`}`) };
  });
  return { cols, rows, opensAt: "end", days: dates.length };
}
