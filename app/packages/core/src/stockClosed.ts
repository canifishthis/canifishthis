/**
 * (T200) WHEN A STOCKED LAKE IS CLOSED, for the alert that calls an angler to it: seven stocked lakes are closed to most anglers 16 and
 * over on every day they are stocked, and nine to everybody in winter. Read from the release's own day status, the one the Rules map is
 * coloured by, never decided here.
 */
import type { SectionKey } from "./section";
import { readingDayOf, type StatusIndex } from "./statusIndex";
import { STOCK_MONTHS } from "./stocking";

/** `all`: closed to everybody. `most`: closed to most anglers 16 and over (`ageClosed.ts`). */
export type ClosedTo = "all" | "most";
/** Days of the leap calendar, both ends closed; the first is after the last when it runs over the new year. */
export type ClosedSpan = readonly [who: ClosedTo, from: number, to: number];

const YEAR = Array.from({ length: 366 }, (_, i) => new Date(2028, 0, 1 + i, 12));   // any leap year: the index knows no year
const WHOLE = (s: ClosedSpan) => s[1] === 1 && s[2] === YEAR.length;
const dayWords = (n: number) => { const d = YEAR[(n - 1) % YEAR.length]!; return `${STOCK_MONTHS[d.getMonth()]} ${d.getDate()}`; };

/**
 * The closed days of a lake's year. Null when the release cannot say it of the whole lake: it has no such lake, or not every part of the
 * lake is closed on the same days, or it holds no list of the closures to an age.
 */
export function closedYearOf(index: StatusIndex, sections: readonly number[]): readonly ClosedSpan[] | null {
  const age = index.age;
  if (!sections.length || !age) return null;
  const on = (sid: number, d: Date): ClosedTo | null => {
    if (index.codeOn(sid as SectionKey, d) === "closed") return "all";
    const p = index.profileOf(sid as SectionKey);
    return p !== null && age.closedOn(p, d) ? "most" : null;
  };
  const out: [ClosedTo, number, number][] = [];
  for (const [i, d] of YEAR.entries()) {
    const who = on(sections[0]!, d), last = out[out.length - 1];
    if (sections.some((s) => on(s, d) !== who)) return null;
    if (who === null) continue;
    if (last && last[0] === who && last[2] === i) last[2] = i + 1; else out.push([who, i + 1, i + 1]);
  }
  const first = out[0], last = out[out.length - 1];
  if (first && last && first !== last && first[1] === 1 && last[2] === YEAR.length && first[0] === last[0]) {   // over the new year
    out.shift();
    last[2] = first[2];
  }
  return out;
}

/** (PROPOSAL, T200; "Closed to most anglers 16 and over": the owner's words of 2026-12-25, T1985) */
export const STOCK_CLOSED_WORDS = {
  to: { all: "Closed", most: "Closed to most anglers 16 and over" } satisfies Record<ClosedTo, string>,
  allYear: "all year",
  until: (day: string) => `until ${day}`,
  /** the rules of that lake are not in hand: the notice says so much */
  check: "Check the rules before you go.",
  checkMany: "Check the rules of each lake before you go.",
} as const;
const W = STOCK_CLOSED_WORDS;

/** Beside the switch, the whole year: "Closed to most anglers 16 and over Apr 1–Sep 30"; null: never closed. */
export const closedYearLine = (year: readonly ClosedSpan[]): string | null =>
  year.map((s) => `${W.to[s[0]]} ${WHOLE(s) ? W.allYear : `${dayWords(s[1])}–${dayWords(s[2])}`}`).join("; ") || null;

/** On one day: "Closed to most anglers 16 and over until Oct 1" (the day it is open to all); null: open to all that day. Where another
 *  closure follows at once no day is named: it is not open then. */
export function closedLine(year: readonly ClosedSpan[], on: { readonly month: number; readonly day: number }): string | null {
  const at = (n: number) => year.find(([, a, b]) => (a <= b ? n >= a && n <= b : n >= a || n <= b));
  const s = at(readingDayOf(on)), next = s ? s[2] % YEAR.length + 1 : 0;
  return !s ? null : WHOLE(s) ? `${W.to[s[0]]} ${W.allYear}` : at(next) ? W.to[s[0]] : `${W.to[s[0]]} ${W.until(dayWords(next))}`;
}

const isSpan = (x: unknown): x is ClosedSpan =>
  Array.isArray(x) && x.length === 3 && (x[0] === "all" || x[0] === "most") && [x[1], x[2]].every((n) => Number.isInteger(n) && n >= 1 && n <= YEAR.length);
/** A kept year as this app reads it; null: none that it can read, so the rules are not known. */
export const readClosedYear = (x: unknown): readonly ClosedSpan[] | null => (Array.isArray(x) && x.every(isSpan) ? x : null);
