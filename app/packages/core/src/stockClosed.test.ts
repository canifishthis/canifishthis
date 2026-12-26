/** (T200) The days a stocked lake is closed: read from the day status, said beside the alert's switch and in its notice. */
import { describe, expect, it } from "vitest";
import { closedLine, closedYearLine, closedYearOf, readClosedYear, readingDayOf, STOCK_CLOSED_WORDS, type StatusIndex } from "./index";

const day = (month: number, d: number) => ({ month, day: d });
const n = (month: number, d: number) => readingDayOf(day(month, d));
const APR1 = n(4, 1), SEP30 = n(9, 30), NOV1 = n(11, 1), APR30 = n(4, 30);
/** section 1: closed to an age Apr 1 to Sep 30; 2: all year; 3: closed to all Nov 1 to Apr 30; 4: open; 5: both 1 and 3 */
const index = (age = true): StatusIndex => {
  const winter = (d: number) => d >= NOV1 || d <= APR30, summer = (d: number) => d >= APR1 && d <= SEP30;
  return { codeOn: (s: unknown, on: Date) => ([3, 5].includes(Number(s)) && winter(readingDayOf(on)) ? "closed" : "own"), profileOf: (s: unknown) => (Number(s) === 4 ? null : Number(s)),
           ...(age ? { age: { from: 0, closedOn: (p: number, on: Date) => p === 2 || ([1, 5].includes(p) && summer(readingDayOf(on))) } } : {}) } as unknown as StatusIndex;
};

describe("(T200) the closed days of a stocked lake", () => {
  it("each kind of closure with its days, one over the new year as one", () => {
    expect([1, 2, 3, 4, 5].map((s) => closedYearOf(index(), [s]))).toEqual([
      [["most", APR1, SEP30]], [["most", 1, 366]], [["all", NOV1, APR30]], [], [["most", APR30 + 1, SEP30], ["all", NOV1, APR30]]]);
  });
  it("is not known for a lake whose parts differ, for none, and from a release with no list of the closures to an age", () => {
    expect([closedYearOf(index(), [1, 1]), closedYearOf(index(), [1, 4]), closedYearOf(index(), []), closedYearOf(index(false), [4])])
      .toEqual([[["most", APR1, SEP30]], null, null, null]);
  });
  it("beside the switch: the whole year", () => {
    expect([1, 2, 3, 4, 5].map((s) => closedYearLine(closedYearOf(index(), [s])!))).toEqual([
      "Closed to most anglers 16 and over Apr 1–Sep 30", "Closed to most anglers 16 and over all year", "Closed Nov 1–Apr 30", null,
      "Closed to most anglers 16 and over May 1–Sep 30; Closed Nov 1–Apr 30"]);
  });
  it("on a day: until the day it opens; the first and last closed day, and the days beside them", () => {
    const on = (s: number, ...d: { month: number; day: number }[]) => d.map((x) => closedLine(closedYearOf(index(), [s])!, x));
    const most = "Closed to most anglers 16 and over until Oct 1";
    expect(on(1, day(3, 31), day(4, 1), day(9, 30), day(10, 1))).toEqual([null, most, most, null]);
    expect(on(2, day(1, 1), day(12, 31))).toEqual(Array(2).fill("Closed to most anglers 16 and over all year"));
    expect(on(3, day(10, 31), day(11, 1), day(12, 31), day(1, 1), day(4, 30), day(5, 1))).toEqual([null, ...Array(4).fill("Closed until May 1"), null]);
    expect(closedLine([["all", 300, 366]], day(12, 31))).toBe("Closed until Jan 1");
    // another closure starts the next day, also over the new year: no day it opens is named
    expect(on(5, day(4, 30), day(5, 1), day(9, 30))).toEqual(["Closed", "Closed to most anglers 16 and over until Oct 1", "Closed to most anglers 16 and over until Oct 1"]);
    expect(closedLine([["most", 1, 99], ["all", 300, 366]], day(12, 31))).toBe("Closed");
  });
  it("a kept year that cannot be read is not known, never open", () => {
    expect([[], [["most", 92, 274]], undefined, null, "x", [["most", 0, 5]], [["none", 1, 5]], [["all", 1]]].map(readClosedYear)).toEqual([[], [["most", 92, 274]], null, null, null, null, null, null]);
  });
  it("the words", () => { expect([STOCK_CLOSED_WORDS.check, STOCK_CLOSED_WORDS.checkMany]).toEqual(["Check the rules before you go.", "Check the rules of each lake before you go."]); });
});
