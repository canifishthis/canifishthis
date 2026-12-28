/**
 * THE DAY A CLOSURE OR A BAN STARTS OR ENDS, over hand-built years: February's days, a fish closed from January 1, a ban's
 * first and last day.
 * MUTATION: `bookIndex` `&&` -> `||` (every February day reads as Feb 28); `closedRuns` `runs[0]![1] === 364` -> `true` (a
 * closure from January 1 reads "All year."); `datedBans` `today365 >= i` -> `>` (a ban's first day reads as not on yet).
 */
import { describe, expect, it } from "vitest";
import { datedBans } from "./bait";
import type { RegsInputs, StripState } from "./inputs";
import type { Day } from "./model";
import { YearWords, type PlainRowSeams } from "./plainrow";
import { BOOK_DAYS, bookIndex } from "./strip";

const D = (month: number, day: number): Day => ({ month, day });
const LABELS: StripState[] = [{ state: "bait_ban", bit: 16, label: "bait ban", says: "" }];

describe("the book's year, day by day", () => {
  it("every day has its own place, and only Feb 29 reads as Feb 28", () => {
    expect(BOOK_DAYS.map(bookIndex)).toEqual(BOOK_DAYS.map((_, i) => i));
    expect([D(2, 1), D(2, 28), D(2, 29), D(3, 1)].map(bookIndex)).toEqual([31, 58, 58, 59]);
  });
});

describe("a fish closed for part of the year", () => {
  const open = { year: { displayByDay: Array.from({ length: 366 }, () => ({ status: "own" })) } } as unknown as RegsInputs;
  const words = new YearWords(open, { bookIndex, BOOK_DAYS } as unknown as PlainRowSeams);
  const year = (state: (i: number) => string) => BOOK_DAYS.map((_, i) => state(i));
  const jun15 = bookIndex(D(6, 15)), jul1 = bookIndex(D(7, 1));
  it("closed from January 1 to June 15 says those dates, never 'All year.'", () => {
    expect(words.closedRuns(year((i) => (i <= jun15 ? "closed" : "release")))).toBe("Closed Jan 1–Jun 15.");
  });
  it("closed from July 1 to December 31 says those dates; closed every day says 'All year.'", () => {
    expect(words.closedRuns(year((i) => (i >= jul1 ? "closed" : "release")))).toBe("Closed Jul 1–Dec 31.");
    expect(words.closedRuns(year(() => "closed"))).toBe("All year.");
  });
});

describe("a dated bait ban", () => {
  const from = bookIndex(D(6, 1)), to = bookIndex(D(6, 30));
  const bits = BOOK_DAYS.map((_, i) => (i >= from && i <= to ? 16 : 0));
  it("is in force from its first day through its last", () => {
    expect([from - 1, from, to, to + 1].map((day) => datedBans(bits, day, LABELS))).toEqual([false, true, true, false].map((inForce) =>
      [{ chip: inForce ? "Now" : "Next", when: "Jun 1–30", says: "bait ban", inForce, ...(inForce && { mark: "· applies {day}" }) }]));
  });
});
