/**
 * (T2196, owner 2027-01-01: "We want minimal words with as much data conveyed as possible without overwhelming") THE WORDS of the river page and
 * the gauge page: what the water does now, in the next days and over the past year. As jasij saw them on the picked pictures; each is a proposal
 * until these pages are approved.
 */
import { MONTHS } from "./calendar.generated";
import { MONTHS as FULL_MONTHS, type Standing } from "./flow";
import { bandShort } from "./standing";
import { BELOW_DAM } from "./damWords";
import type { ClarityStep } from "./riverClarity";

const lower = (s: Standing): string => (bandShort(s) ?? "").toLowerCase();
/** "early January": a normal range belongs to a time of year, so the page names it */
export function partOfMonth(day: string): string {
  const [, m, d] = day.split("-").map(Number) as [number, number, number];
  return `${d <= 10 ? "early" : d <= 20 ? "mid" : "late"} ${FULL_MONTHS[m - 1]}`;
}

export const OUTLOOK_WORDS = {
  flow: "Flow", level: "Level", clarity: "Clarity", beta: "BETA",
  nextDays: "Next days", lastDays: "Last 3 days",
  /** when the gauge was read: "Measured today, 14:20 PT" */
  measuredAt: (when: string): string => `Measured ${when}`, today: "today", chart: "Chart", table: "Table", show: "Show as",
  measured: "Measured", forecast: "Forecast", now: "Now", day: "Day",
  normalFor: (day: string): string => `Normal for ${partOfMonth(day)}`,
  low: "Low", high: "High",
  /** the strip: what is coming and when ("Rising fast: very high Wed") */
  rising: (up: boolean, to: Standing, when: string): string => `${up ? "Rising fast" : "Dropping fast"}: ${lower(to)} ${when}`,
  /** (jasij 2027-01-02) the same where how high it will be is not known */
  risingUnknown: (when: string): string => `Rising fast ${when}`,
  /** (jasij 2027-01-02) the row of the table for the rest of today */
  todayRow: "Today",
  /** (jasij 2027-01-02, "A: empty drop, dash for not known") both clear steps are one word and one empty drop, as on the map */
  steps: ["Clear", "Clear", "Stained", "Dirty"] as Readonly<Record<ClarityStep, string>>,
  noStep: "–",
  pastYear: "Past year", year: "Year",
  normalThatWeek: "Normal for that week", to: (lo: string, hi: string): string => `${lo} to ${hi}`,
  range: (lo: string, hi: string): string => (lo === hi ? lo : `${lo}–${hi}`),
  /** a day's words from its lowest to its highest: "Normal to high" */
  span: (from: Standing, to: Standing): string => { const a = bandShort(from) ?? "–", b = bandShort(to) ?? "–"; return a === b ? b : `${a} to ${b.toLowerCase()}`; },
  /** (jasij 2027-01-01, "B: warning and a wide range") a gauge below a dam or a lake weir; the strip only where the dam model gives a chance of 60 % or more */
  belowDam: BELOW_DAM, belowWeir: "Below a lake weir. Flow is partly controlled.",
  /** the forecast picked does not run at this gauge; another one stands in */
  notHere: (model: string): string => `${model} has no forecast here.`,
  bigRise: (by: string): string => `Big rise likely by ${by}`, damControls: "The dam controls the flow",
  /** below a dam: how high and how low it may go */
  upTo: (value: string): string => `could reach ${value}`,
  downTo: (value: string): string => `down to ${value}`,
  date: (day: string): string => { const [y, m, d] = day.split("-").map(Number) as [number, number, number]; return `${MONTHS[m - 1]} ${d}, ${y}`; },
  earlier: "Earlier", later: "Later",
  pickDay: "Pick a day of the year",
  noForecast: "No forecast for this gauge",
  /** the fold that holds the plain chart: level, earlier years, each forecast by its own name */
  detailed: "Detailed chart",
  /** (T2213) at a gauge the tide moves the big number is the average its word is about, and the level of this minute has its own line */
  levelNowIs: (reading: string, unit: string): string => `Level now: ${reading} ${unit}`,
  flowNow: "Flow now", levelNow: "Level now", clarityNow: "Clarity now",
  normalIs: (lo: string, hi: string, unit: string, day: string): string => `Normal for ${partOfMonth(day)}: ${lo}\u2060–\u2060${hi}\u00a0${unit}`,
  moreFromGauge: "More from this gauge",
  basedOn: "What this is based on",
  /** a water with no gauge of its own: words, never numbers */
  noGauge: "No gauge here",
  noneAhead: "No forecast here yet",
  estimate: "An estimate, so there are no numbers",
  nowAndNext: "Now and next days",
  mostLikely: "Flow, most likely",
  couldBe: (others: readonly Standing[]): string => `could be ${others.map(lower).join(" or ")}`,
  noEstimate: "No forecast",
  bestGauge: "Best gauge to check",
  away: (about: string, way: "up" | "down" | null): string => `${about.charAt(0).toUpperCase()}${about.slice(1)} ${way === "up" ? "upstream" : way === "down" ? "downstream" : "away"}`,
  /** what stays true of a water's flow on any day: the web page that is built ahead holds this and no live word */
  gauge: "River gauge", controlled: "Flow at this gauge is controlled upstream.", byMonth: "Normal flow at this gauge, by month",
  /** a chart, aloud */
  nextDaysAloud: (now: string, coming: string | null): string => `Now ${now}.${coming ? ` ${coming}.` : ""}`,
  dayAloud: (day: string, word: string, value: string | null, clarity: string | null, rises = false): string =>
    `${day}: ${[word, rises ? "rising" : null, value, clarity ? `water ${clarity}` : null].filter(Boolean).join(", ")}`,
  /** `normal`: the range of that week, which a reader sees beside the day and a screen reader would miss */
  yearAloud: (date: string, word: string | null, value: string, normal: string | null): string => `${date}: ${word ? `${word}, ` : ""}${value}${normal ? `. Normal for that week: ${normal}` : ""}`,
} as const;
