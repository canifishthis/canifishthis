/**
 * (T1476, owner 2026-12-10: tiles "A", info pane "A summary + rows ... compatible in future with fish predictions too") A SPOT'S
 * PICKED DAY: the words of the best-day tiles and the day pane, and the factor rows. The pane draws a day's score, what it rests
 * on and its factors as rows (`factorRow`, `factorTrend`); a later fish prediction ("knowledge on what makes a good day")
 * feeds the same rows by giving its factors as "label: value" lines.
 */
import { WORDS } from "./regs/words";

export const SPOT_DAY_WORDS = {
  /** the head over the tiles: what a tap does */
  tapWhy: "Tap a day to see why.",
  /** the best day's mark */
  best: "Best",
  /** (T2035) the mark on a day the spot's water is closed to all fishing, in place of "Best" and of the day's word */
  closed: "Closed",
  /** a day's spoken tile: "Fri 11 Dec, Good, 4.2 of 5, best day" */
  rowLabel: (day: string, word: string | null, score: string, best: boolean, /** (T2088) closed to this angler, not to all */ barred = false) =>
    `${day}, ${word ?? "no score"}, ${score}${best ? ", best day" : ""}${barred ? `, ${WORDS.ANGLER_SAID}` : ""}`,
} as const;

export const SPOT_PANE_WORDS = {
  basedOn: "Based on",
  visits: (n: number) => (n === 1 ? "1 rated visit" : `${n} rated visits`),
  closest: "Closest visit",
  /** "4★ on Sun 6 Dec" */
  visit: (stars: string, date: string) => `${stars} on ${date}`,
  similar: (pct: number) => `${pct}% similar`,
  weak: "Weak guess: this day is not much like any of your visits.",
  /** "Compared with your 4★ visit on Sun 6 Dec" */
  compared: (stars: string, date: string) => `Compared with your ${stars} visit on ${date}`,
} as const;

/** One factor line ("Rain in the 3 days before: 68.3 mm wetter") as a row: its label and its value. A line with no ": " is
 *  all label. */
export function factorRow(line: string): { readonly label: string; readonly value: string } {
  const at = line.indexOf(": ");
  return at < 0 ? { label: line, value: "" } : { label: line.slice(0, at), value: line.slice(at + 2) };
}

/** Which way a factor's value goes, for its arrow: "More water for the time of year than on your visit" up, "4 hPa lower" down, "the same" level. */
export function factorTrend(value: string): "up" | "down" | "same" {
  if (/\b(higher|wetter|warmer|windier|more)\b/i.test(value)) return "up";
  if (/\b(lower|drier|cooler|calmer|less)\b/i.test(value)) return "down";
  return "same";
}
