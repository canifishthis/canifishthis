/**
 * (T1317 review) WHICH DAY A VISIT'S FROZEN RECORD IS OF. A visit's day can be changed after it was recorded; the record (the
 * water, the weather, the week before) is of the day it was read for, and showing it as "this visit's" would put another day's
 * hours and readings under the new day. Pure: read from the record's own dates, so it holds after a reload.
 */
import { bcMidnight, isIsoDay, leadUpDays, localDate } from "./day";

const DAY = 86_400_000;

/** The day ("YYYY-MM-DD") the record is of when that is NOT the visit's day; null when it is the visit's (or says nothing). */
export function recordOfOtherDay(r: { visitedAt: number; weather?: { at: string | null } | null;
                                      leadUp?: { weather: readonly { date: string }[] | null; gauge?: readonly { date: string }[] | null } | null }): string | null {
  const week = r.leadUp?.weather?.length ? r.leadUp.weather : r.leadUp?.gauge;   // (T1701) either half names the day
  if (week && week.length) {
    // the week ends the day before the visit: its last date names the day the record was read for
    const last = week[week.length - 1]!.date;
    return last === leadUpDays(r.visitedAt).at(-1) ? null : localDate(bcMidnight(last) + DAY + DAY / 2);
  }
  // the weather is asked for with no zone, so its time is UTC (T1701: read as B.C.'s, an evening visit's was the next day's)
  const at = r.weather?.at;
  if (!at || !isIsoDay(at.slice(0, 10))) return null;
  const t = Date.parse(/T\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(at) ? `${at}Z` : at);
  if (!Number.isFinite(t)) return null;
  const day = localDate(t);
  return day === localDate(r.visitedAt) ? null : day;
}
