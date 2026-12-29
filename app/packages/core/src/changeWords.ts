/**
 * (T1824) THE EXPECTED CHANGE IN PLAIN WORDS, for a reader whose first language is not English (owner 2026-12-23: "the text here is very long
 * maybe we should make it smaller and collapsed and have it open", and of the first short lines "confusing way to say it. everythign should be
 * written as if esl is using it"). One short sentence stands on the page (his pick of 2026-12-23); what it leaves out is in the fold under it.
 * A ratio to today's flow is said as water: "about 60% more water than today", never "1.6×" or "60% of today's flow".
 */
import { CHANGE_POLICY, STEADY_RATIO, changeKind, comparedDay, rises, changeRatio, isoDayNumber, round5, saidDir, type ChangeEnd, type RunChange, type SourceChange } from "./change";
import { MONTHS, WEEKDAY_NAMES, confidenceSentence, nearbyGauges, standing } from "./flow";
import { standingHeadline } from "./standing";
import { interval, type Estimate } from "./trust";

export const CHANGE_WORDS = {
  /** the fold under the short line */
  more: "More details",
  little: "The river stays about the same.",
  /** whose forecast it is, where one model alone makes it */
  model: (m: string) => `This is the ${m} forecast.`,
  /** the joined line's name in the chart's key, beside each forecast's own */
  joined: "Both together",
} as const;

/** How much water a ratio to today is: "60% more", "3 times as much", "the same". `water`: said with its noun, "60% more water". */
function amount(r: number, water = false): string {
  const w = water ? " water" : "";
  if (r >= 100) return `more than 100 times as much${w}`;
  if (r >= CHANGE_POLICY.riseRatio) return `${r < 20 ? Math.round(r) : round5(r)} times as much${w}`;
  if (r >= 1.025) return `${round5((r - 1) * 100)}% more${w}`;
  if (r > 0.975) return `the same${w}`;
  return `${Math.min(95, round5((1 - r) * 100))}% less${w}`;
}

/** "about 60% more than today", "about 3 times as much water as today", "about the same as today"; `when`: "today", "now" or `comparedDay`'s "on 25 Dec" */
export function waterThanToday(r: number, water = false, when = "today"): string {
  const said = r > 1 / STEADY_RATIO && r < STEADY_RATIO ? amount(1, water) : amount(r, water);
  return `${r >= 100 ? "" : "about "}${said} ${/% (more|less)/.test(said) ? "than" : "as"} ${when}`;
}

/** "today", "tomorrow", "on Friday" within the week, "on Friday, January 1" further out; `by` for "by Friday" */
function dayWords(iso: string, today: string, before: "on" | "by"): string {
  const n = isoDayNumber(iso) - isoDayNumber(today);
  const [, m, d] = iso.split("-").map(Number) as [number, number, number];
  const day = n === 0 ? "today" : n === 1 ? "tomorrow" : `${WEEKDAY_NAMES[new Date(isoDayNumber(iso) * 86_400_000).getUTCDay()]}${n > 1 && n < 7 ? "" : `, ${MONTHS[m - 1]} ${d}`}`;
  return n === 0 || n === 1 ? (before === "by" ? `by ${day}` : day) : `${before} ${day}`;
}

/**
 * (T1862) The headline where a big rise comes before a big fall: "A big rise by Sunday, then a fall". The rise is said first because it comes
 * first; "A big fall expected" alone hid the flood before it.
 */
export function riseThenFall(day: string, today: string): string {
  return `A big rise ${dayWords(day, today, day === today ? "on" : "by")}, then a fall`;
}

const cap = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;

/**
 * (T1903) Whether forecasts that reach `last` stop before the ten days the page speaks of. The tenth day itself is often a part day that no
 * forecast fills, so one that reaches the ninth is the whole of them.
 */
export const changeStopsShort = (last: string, today: string): boolean => isoDayNumber(last) - isoDayNumber(today) < CHANGE_POLICY.days - 1;

/**
 * (T1956) Nothing of this forecast is still to come: its last day is past, or each end it is said by is. An old one that says "on Monday the river
 * has the most water" on the Wednesday after is not told at all.
 */
export const changePast = (c: RunChange, today: string): boolean =>
  (c.days[c.days.length - 1]?.[0] ?? today) < today || (endsOf(c).length > 0 && toCome(c, today).length === 0);

const toCome = (c: RunChange, today: string) => endsOf(c).filter(({ end }) => end.day >= today);

/** The ends a run is said by, in the order they come: its highest, its lowest, or both. */
function endsOf(c: RunChange): readonly { readonly high: boolean; readonly end: ChangeEnd }[] {
  const dir = saidDir(c), high = { high: true, end: c.peak }, low = { high: false, end: c.trough };
  return dir === "steady" ? [] : dir === "rise" ? [high] : dir === "fall" ? [low]
    : isoDayNumber(c.peak.day) <= isoDayNumber(c.trough.day) ? [high, low] : [low, high];
}

/**
 * (T1903) A day whose water goes from far under today to far over it: its lowest and its highest, as ratios to today; null for any other day.
 * "On Saturday the river has the most water. On Saturday the river has the least water." cannot both be read as true, and "about 90% less" alone
 * hid that the same day also goes higher than today.
 */
function wideDay(c: RunChange, end: ChangeEnd): readonly [number, number] | null {
  if (end.day !== c.trough.day || changeKind(c.trough.ratio) === "steady" || rises(c.trough.ratio)) return null;
  const day = c.days.find(([d]) => d === end.day);
  const high = c.peak.day === end.day ? c.peak.ratio : day ? day[2] / c.base : 0;
  return rises(high) ? [c.trough.ratio, high] : null;
}

/** The change in one short sentence: "On Friday the river has the most water: about 60% more than today." `from` (T1956): the day the forecast
 *  compares with, where that is not today; an end that is past is not told. */
export function changeBrief(c: RunChange, today: string, from?: string | null): string {
  // an end that is as much water as today is no change to tell (the feed calls it one where it moves the rank alone; the fold says the rank)
  const than = comparedDay(from, today), told = toCome(c, today).filter(({ end }) => changeKind(end.ratio) !== "steady");
  return told.filter(({ high }) => !(high && told.length > 1 && c.peak.day === c.trough.day)).map(({ high, end }) => {
    const now = end.day === today;                    // an end on the day itself is still to come: compared with the water now
    const day = now ? "Later today" : cap(dayWords(end.day, today, "on"));
    const wide = wideDay(c, end), river = `${day}${day.includes(",") ? "," : ""} the river`;
    if (wide) return `${river} changes a lot: from about ${amount(wide[0])} to ${waterThanToday(wide[1], false, than ?? (now ? "now" : "today"))}.`;
    return `${river} has the ${high ? "most" : "least"} water: ${waterThanToday(end.ratio, false, than ?? (now ? "now" : "today"))}.`;
  }).join(" ") || CHANGE_WORDS.little;
}

/** What the short line leaves out, a sentence each: how it is for the time of year, how it ends, what each forecast says and where one stops. */
export function changeMore(c: SourceChange, parts: readonly { model: string; change: RunChange }[], today: string, from?: string | null): readonly string[] {
  const out: string[] = [], than = comparedDay(from, today) ?? "today";
  // (T1903) a day told by both its ends has no one rank and no one way it ends
  const said = toCome(c, today), tail = said[said.length - 1], last = tail && wideDay(c, tail.end) ? undefined : tail, lastDay = c.days[c.days.length - 1]?.[0];
  if (last?.end.percentile !== undefined) out.push(`${standingHeadline(standing(last.end.percentile))}.`);
  if (last && changeKind(last.end.ratio) !== "steady") {
    // compared with today, never "high" or "low": a very low river can double and still be low for the time of year
    const { high, end } = last, still = `The river still has ${high ? "more" : "less"} water than ${than}`;
    if (end.back) out.push(`The water is back ${high ? "down" : "up"} ${dayWords(end.back, today, "by")}.`);
    else if (end.until) out.push(`${still} when the ${c.models.filter((m) => c.reach[m] === end.until).join(" and ")} forecast ends.`);
    // (T2113) `turned`: a new storm on the last day, after its low. How it ends stands on the chart; there are no words for it here
    else if (end.turned) { /* nothing said */ }
    else if (end.day === lastDay) out.push(`The water is still ${high ? "rising" : "falling"} on the last day shown.`);
    else if (high) out.push(`${still} after that.`);
  }
  if (parts.length > 1) for (const p of parts.filter((x) => !changePast(x.change, today))) { const b = changeBrief(p.change, today, from); out.push(`${p.model} forecast: ${b.charAt(0).toLowerCase()}${b.slice(1).replaceAll(": ", ", ")}`); }
  if (c.models.length === 1) out.push(CHANGE_WORDS.model(c.models[0]!));
  const ends = c.models.length > 1 ? c.models.flatMap((m) => (c.reach[m] ? [{ m, day: c.reach[m]! }] : [])) : [];
  const far = Math.max(...ends.map((e) => isoDayNumber(e.day)));
  const stay = ends.filter((e) => isoDayNumber(e.day) === far).map((e) => e.m);
  for (const e of ends) if (isoDayNumber(e.day) < far && e.day >= today) out.push(`The ${e.m} forecast ends ${dayWords(e.day, today, "on")}. After that, the line is ${stay.join(" and ")} alone.`);
  return out;
}

/**
 * This spot's change, worked out from nearby gauges (so it has no day of its own): the short sentence and its fold. `ends`: the spot's rank
 * today and at the extreme, where both are known. `by` (T1903): the last day its forecasts reach, where that is known; one that ends before the
 * ten days do is not said to speak for them. `from` (T1956): the day the forecasts compare with, where that is not today. `far` (T1841): `FORECAST_FAR` stands on the page, so the fold does not say how sure the app is.
 */
export function spotChange(e: Estimate, ends: { from: number; to: number } | undefined, far = false,
                           by?: { readonly last: string; readonly today: string }, than: string | null = null): { readonly line: string; readonly more: readonly string[] } {
  const r = changeRatio(e.percentile), [lo, hi] = interval(e).map((p) => changeRatio(p / 100)) as [number, number];
  const steady = changeKind(r) === "steady", [a, b] = [amount(lo, true), amount(hi, true)];
  const when = by && changeStopsShort(by.last, by.today) ? (by.last === by.today ? "Later today" : cap(dayWords(by.last, by.today, "by"))) : `In the next ${CHANGE_POLICY.days} days`;
  return {
    line: steady ? CHANGE_WORDS.little : `${when}${/, \w/.test(when) ? "," : ""} the river can have ${waterThanToday(r, true, than ?? (by?.last === by?.today && by ? "now" : "today"))}.`,
    more: [
      ...(ends && !steady ? [`${standingHeadline(standing(ends.to))}.`] : []),
      `It could be ${a === b ? `about ${a}` : `from ${a} to ${b}`}.`,
      far ? `The forecast comes from ${nearbyGauges(e.donors)}.` : `${confidenceSentence(e.plusMinus, "forecast")} It comes from ${nearbyGauges(e.donors)}.`,
    ],
  };
}
