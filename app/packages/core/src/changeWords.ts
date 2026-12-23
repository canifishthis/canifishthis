/**
 * (T1824) THE EXPECTED CHANGE IN PLAIN WORDS, for a reader whose first language is not English (owner 2026-12-23: "the text here is very long
 * maybe we should make it smaller and collapsed and have it open", and of the first short lines "confusing way to say it. everythign should be
 * written as if esl is using it"). One short line stands on the page; what it leaves out is short whole sentences in the fold under it.
 * A ratio to today's flow is said as water: "about 60% more water than today", never "1.6×" or "60% of today's flow".
 */
import { CHANGE_POLICY, STEADY_RATIO, changeKind, changeRatio, isoDayNumber, round5, saidDir, type ChangeEnd, type RunChange, type SourceChange } from "./change";
import { MONTHS, WEEKDAY_NAMES, catchmentLabel, confidenceSentence, nearbyGauges, standing } from "./flow";
import { standingHeadline } from "./standing";
import { interval, type Estimate } from "./trust";

export const CHANGE_WORDS = {
  /** the fold under the short line */
  more: "More details",
  highest: "Highest", lowest: "Lowest",
  little: "Little change expected.",
  /** the joined line's name in the chart's key, beside each forecast's own */
  joined: "Both together",
  couldBe: "Could be",
} as const;

/** How a ratio to today reads: `n` times as much, a share more or less, or the same. */
function amount(r: number): string {
  if (r >= 100) return "more than 100 times as much water";
  if (r >= CHANGE_POLICY.riseRatio) return `${r < 20 ? Math.round(r) : round5(r)} times as much water`;
  if (r >= 1.025) return `${round5((r - 1) * 100)}% more water`;
  if (r > 0.975) return "the same water";
  return `${Math.min(95, round5((1 - r) * 100))}% less water`;
}

/** "about 60% more water than today", "about 3 times as much water as today", "about the same water as today" */
export function waterThanToday(r: number): string {
  const said = r > 1 / STEADY_RATIO && r < STEADY_RATIO ? "the same water" : amount(r);
  return `${r >= 100 ? "" : "about "}${said} ${/(more|less) water$/.test(said) ? "than" : "as"} today`;
}

/** "today", "tomorrow", "on Friday" within the week, "on Friday, January 1" further out; `by` for "by Friday" */
function dayWords(iso: string, today: string, before: "on" | "by"): string {
  const n = isoDayNumber(iso) - isoDayNumber(today);
  const [, m, d] = iso.split("-").map(Number) as [number, number, number];
  const day = n === 0 ? "today" : n === 1 ? "tomorrow" : `${WEEKDAY_NAMES[new Date(isoDayNumber(iso) * 86_400_000).getUTCDay()]}${n > 1 && n < 7 ? "" : `, ${MONTHS[m - 1]} ${d}`}`;
  return n === 0 || n === 1 ? (before === "by" ? `by ${day}` : day) : `${before} ${day}`;
}

/** The ends a run is said by, in the order they come: its highest, its lowest, or both. */
function endsOf(c: RunChange): readonly { readonly high: boolean; readonly end: ChangeEnd }[] {
  const dir = saidDir(c), high = { high: true, end: c.peak }, low = { high: false, end: c.trough };
  return dir === "steady" ? [] : dir === "rise" ? [high] : dir === "fall" ? [low]
    : isoDayNumber(c.peak.day) <= isoDayNumber(c.trough.day) ? [high, low] : [low, high];
}

/** The change in one short line: "Highest on Friday: about 60% more water than today." */
export function changeBrief(c: RunChange, today: string): string {
  return endsOf(c).map(({ high, end }) => `${high ? CHANGE_WORDS.highest : CHANGE_WORDS.lowest} ${dayWords(end.day, today, "on")}: ${waterThanToday(end.ratio)}.`).join(" ")
    || CHANGE_WORDS.little;
}

/** What the short line leaves out, a sentence each: how it is for the time of year, how it ends, what each forecast says and where one stops. */
export function changeMore(c: SourceChange, parts: readonly { model: string; change: RunChange }[], today: string): readonly string[] {
  const out: string[] = [];
  const said = endsOf(c), last = said[said.length - 1], lastDay = c.days[c.days.length - 1]?.[0];
  if (last?.end.percentile !== undefined) out.push(`${standingHeadline(standing(last.end.percentile))}.`);
  if (last) {
    const { high, end } = last, level = high ? "high" : "low";
    if (end.back) out.push(`The water is back ${high ? "down" : "up"} ${dayWords(end.back, today, "by")}.`);
    else if (end.until) out.push(`The water is still ${level} when the ${c.models.filter((m) => c.reach[m] === end.until).join(" and ")} forecast ends.`);
    else if (end.day === lastDay) out.push(`The water is still ${high ? "rising" : "falling"} on the last day shown.`);
    else if (high) out.push("The water stays high after that.");
  }
  if (parts.length > 1) for (const p of parts) { const b = changeBrief(p.change, today); out.push(`${p.model} forecast: ${b.charAt(0).toLowerCase()}${b.slice(1).replaceAll(": ", ", ")}`); }
  const ends = c.models.length > 1 ? c.models.flatMap((m) => (c.reach[m] ? [{ m, day: c.reach[m]! }] : [])) : [];
  const far = Math.max(...ends.map((e) => isoDayNumber(e.day)));
  const stay = ends.filter((e) => isoDayNumber(e.day) === far).map((e) => e.m);
  for (const e of ends) if (isoDayNumber(e.day) < far) out.push(`The ${e.m} forecast ends ${dayWords(e.day, today, "on")}. After that, the line is ${stay.join(" and ")} alone.`);
  return out;
}

/** This spot's change: the short line, its fold, and the same as rows. `ends`: the spot's rank today and at the extreme, where both are known. */
export function spotChange(e: Estimate, ends: { from: number; to: number } | undefined, areaKm2: number | null):
    { readonly line: string; readonly more: readonly string[]; readonly rows: readonly { readonly label: string; readonly value: string }[] } {
  const r = changeRatio(e.percentile), [lo, hi] = interval(e).map((p) => changeRatio(p / 100)) as [number, number];
  const steady = changeKind(r) === "steady", label = r >= 1 ? CHANGE_WORDS.highest : CHANGE_WORDS.lowest, said = waterThanToday(r);
  const [a, b] = [amount(lo), amount(hi)];
  const span = a === b ? a : `${a.replace(/ water$/, "")} to ${b}`, spanSaid = a === b ? `about ${a}` : `from ${a} to ${b}`;
  const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
  return {
    line: steady ? `${cap(said)}.` : `${label}: ${said}.`,
    more: [
      ...(ends && !steady ? [`${standingHeadline(standing(ends.to))}.`] : []),
      `In the next ${CHANGE_POLICY.days} days it could be ${spanSaid}.`,
      `${confidenceSentence(e.plusMinus, "forecast")} It comes from ${nearbyGauges(e.donors)}.`,
      ...(areaKm2 === null ? [] : [`${catchmentLabel(areaKm2)} of land drains to this spot.`]),
    ],
    rows: [{ label, value: cap(said) }, { label: CHANGE_WORDS.couldBe, value: cap(span) }],
  };
}
