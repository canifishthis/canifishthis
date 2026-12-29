/**
 * T49 — the day picker's words and grid (the map's calendar button, and the date sheet both the map and the Regulations
 * page open). Pure: every function takes `now`, and every date is built from LOCAL parts, so the expectations hold in
 * any time zone the suite runs in.
 */
import { describe, expect, it } from "vitest";
import { chooseDay, DAY_PICKER, dayButtonVM, dayRange, inRange, monthVM, showingLine, stepDay } from "./dayPicker";

const NOW = new Date(2026, 9, 21, 9, 30);            // Wed Oct 21 2026, local
const YEAR = dayRange(NOW, null);
const iso = (d: Date | null | undefined) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}h` : String(d));
/** A month as the reader sees it: one line a week, `[n]` the chosen day, `(n)` today, `-n` a day that cannot be chosen. */
const draw = (m: ReturnType<typeof monthVM>) => m.weeks.map((w) => w.map((c) =>
  !c ? "  ." : c.chosen ? `[${c.n}]` : c.today ? `(${c.n})` : c.disabled ? `-${c.n}` : String(c.n).padStart(3)).join(" "));

describe("the range the data covers: one calendar year, cut at the release's last day when it states one", () => {
  it("no last day stated: Jan 1 to Dec 31 of today's year", () => {
    expect(YEAR).toEqual({ year: 2026, first: "2026-01-01", last: "2026-12-31", until: null, capped: false, ended: false });
  });
  it("a stated last day inside the year cuts it; one after the year or before today does not", () => {
    expect(dayRange(NOW, "2026-11-30")).toEqual({ year: 2026, first: "2026-01-01", last: "2026-11-30", until: "2026-11-30", capped: false, ended: false });
    expect(dayRange(NOW, "2027-03-31")).toEqual({ year: 2026, first: "2026-01-01", last: "2027-03-31", until: "2027-03-31", capped: false, ended: false });
    // never past the end of next year, whatever a release says
    const capped = dayRange(NOW, "2030-06-30");
    expect([capped.last, capped.capped]).toEqual(["2027-12-31", true]);
    // the note for a capped end never says the regulations end then (the release runs on)
    const reason = monthVM(2027, 11, null, NOW, capped).reason!;
    expect(reason).toBe("You cannot choose days after December 31, 2027 yet.");
    expect(reason).not.toContain("end then");
    expect(dayRange(NOW, "not a day")).toEqual(YEAR);
  });
  it("inRange: the first and last days are in, a day either side is out", () => {
    expect([new Date(2025, 11, 31), new Date(2026, 0, 1), new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1)]
      .map((d) => inRange(YEAR, d))).toEqual([false, true, true, false]);
  });
});

describe("(T1943) from January 1 the regulations still end on March 31: no note says they are for one calendar year", () => {
  it("each month's note, from New Year to the last day and after it", () => {
    const notes = (now: Date) => {
      const r = dayRange(now, "2027-03-31");
      return [0, 1, 2, 3].map((mo) => monthVM(2027, mo, null, now, r).reason);
    };
    const before = "You cannot choose days before January 1, 2027.";
    const after = "You can choose days until March 31, 2027. For later months, open a water and look at its year bar.";   // (T2144) said in every month from the start
    expect(notes(new Date(2027, 0, 1, 9))).toEqual([`${before} ${after}`, after, after, after]);
    expect(notes(new Date(2027, 2, 31, 9))).toEqual([`${before} ${after}`, after, after, after]);
    expect(notes(new Date(2027, 3, 5, 9))).toEqual([before, null, null, "You cannot choose later days. These regulations ended on March 31, 2027."]);
  });
});

describe("(T1652) a release whose last day has passed: no day after today", () => {
  const APR5 = new Date(2027, 3, 5, 9, 30), R = dayRange(APR5, "2027-03-31");
  it("today is the last day offered, and the note says when the regulations ended", () => {
    expect(R).toEqual({ year: 2027, first: "2027-01-01", last: "2027-04-05", until: "2027-03-31", capped: false, ended: true });
    const apr = monthVM(2027, 3, null, APR5, R);
    expect([apr.next, apr.reason]).toEqual([false, "You cannot choose later days. These regulations ended on March 31, 2027."]);
    expect([stepDay(null, 1, APR5, R), stepDay(null, -1, APR5, R)]).toEqual([undefined, new Date(2027, 3, 4, 12)]);
  });
  it("the last day itself is in force: it is the end, not ended", () => {
    expect(dayRange(new Date(2027, 2, 31, 23, 59), "2027-03-31"))
      .toEqual({ year: 2027, first: "2027-01-01", last: "2027-03-31", until: "2027-03-31", capped: false, ended: false });
  });
});

describe("the map's calendar button: 'Today' or the day it shows", () => {
  it("today (null, or a date that is today) says Today; another day its short weekday and date", () => {
    expect(dayButtonVM(null, NOW)).toEqual({ text: "Today", label: "Map coloured for today. Choose a day" });
    expect(dayButtonVM(new Date(2026, 9, 21, 23), NOW)).toEqual({ text: "Today", label: "Map coloured for today. Choose a day" });
    expect(dayButtonVM(new Date(2026, 5, 15, 12), NOW))
      .toEqual({ text: "Mon, Jun 15", label: "Map coloured for Monday, June 15. Choose a day" });
  });
  it("the sheet's line says the day in full", () => {
    expect([showingLine(null, NOW), showingLine(new Date(2026, 5, 13, 12), NOW)])
      .toEqual(["Showing today, Wednesday, October 21", "Showing Saturday, June 13"]);
  });
});

describe("the month grid", () => {
  it("October 2026 on today (null): today is the chosen day; Sunday first, blanks before the 1st, every day labelled in words", () => {
    const m = monthVM(2026, 9, null, NOW, YEAR);
    expect([m.title, m.prev, m.next, m.reason]).toEqual(["October 2026", true, true, null]);
    expect(m.weekdays.map((w) => `${w.short}/${w.long}`).join(" "))
      .toBe("Sun/Sunday Mon/Monday Tue/Tuesday Wed/Wednesday Thu/Thursday Fri/Friday Sat/Saturday");
    expect(draw(m)).toEqual([
      "  .   .   .   .   1   2   3",
      "  4   5   6   7   8   9  10",
      " 11  12  13  14  15  16  17",
      " 18  19  20 [21]  22  23  24",
      " 25  26  27  28  29  30  31",
      "  .   .   .   .   .   .   .",
    ]);
    const cells = m.weeks.flat().filter((c) => c !== null);
    expect([cells[0]!.label, cells[20]!.label, cells[30]!.label, cells[20]!.iso])
      .toEqual(["Thursday, October 1", "Wednesday, October 21, today, chosen", "Saturday, October 31", "2026-10-21"]);
  });
  it("another chosen day is selected, and today is still marked", () => {
    const m = monthVM(2026, 9, new Date(2026, 9, 10, 12), NOW, YEAR);
    expect(draw(m)[1]).toBe("  4   5   6   7   8   9 [10]");
    expect(draw(m)[3]).toBe(" 18  19  20 (21)  22  23  24");
    expect(m.weeks.flat().filter((c) => c?.chosen).map((c) => c!.label)).toEqual(["Saturday, October 10, chosen"]);
  });
  it("January: no month before it, and the reason is said", () => {
    const m = monthVM(2026, 0, null, NOW, YEAR);
    expect([m.title, m.prev, m.next, m.reason])
      .toEqual(["January 2026", false, true, "You can choose only days in 2026. The regulations here are for one calendar year."]);
  });
  it("a release cut mid-year: the days after it are disabled, labelled so, and the reason names the last day", () => {
    const r = dayRange(NOW, "2026-11-20");
    const m = monthVM(2026, 10, null, NOW, r);
    expect([m.prev, m.next, m.reason]).toEqual([true, false, "You can choose days until November 20, 2026. For later months, open a water and look at its year bar."]);
    expect(draw(m)).toEqual([
      "  1   2   3   4   5   6   7",
      "  8   9  10  11  12  13  14",
      " 15  16  17  18  19  20 -21",
      "-22 -23 -24 -25 -26 -27 -28",
      "-29 -30   .   .   .   .   .",
      "  .   .   .   .   .   .   .",
    ]);
    expect(m.weeks[2]![6]!.label).toBe("Saturday, November 21, not available");
  });
});

describe("T1026 (a tester: synopsis valid to March 31, 2027, the calendar stopped in December): the range runs into next year", () => {
  const R = dayRange(NOW, "2027-03-31");
  const dec = monthVM(2026, 11, null, NOW, R);
  it("December has a next month; the last day offered is the release's, its words derived from it", () => {
    expect(dec.next).toBe(true);
    expect(dec.reason).toBe("You can choose days until March 31, 2027. For later months, open a water and look at its year bar.");
    const mar = monthVM(2027, 2, null, NOW, R);
    expect([mar.next, mar.reason]).toEqual([false, dec.reason]);
    expect(monthVM(2027, 3, null, NOW, R).weeks.flat().every((c) => c === null || c.disabled)).toBe(true);
  });
  it("a day in 2027 is offered with its REAL weekday, and the grid's columns are that weekday", () => {
    const jan = monthVM(2027, 0, null, NOW, R);
    const jan1 = jan.weeks[0]!.findIndex((c) => c?.n === 1);
    expect(new Date(2027, 0, 1, 12).getDay()).toBe(jan1);   // Friday
    expect(jan.weeks[0]![jan1]!.label).toBe("Friday, January 1");
    expect(inRange(R, new Date(2027, 0, 1, 12))).toBe(true);
    expect(inRange(R, new Date(2027, 3, 1, 12))).toBe(false);
  });
  it("the start is said as a date when the range spans years, and the room holds the longest reason", () => {
    const jan = monthVM(2026, 0, null, NOW, R);
    expect(jan.reason).toBe(`You cannot choose days before January 1, 2026. ${dec.reason}`);
    expect(R.last >= "2027-01-01" && monthVM(2027, 2, null, NOW, R).reasonRoom.length).toBeGreaterThan(0);
  });
  it("a month step across New Year is allowed, one past the end is refused (not clamped)", () => {
    expect(stepDay(new Date(2026, 11, 31, 12), 1, NOW, R)).toEqual(new Date(2027, 0, 1, 12));
    expect(stepDay(new Date(2027, 2, 31, 12), 1, NOW, R)).toBeUndefined();
  });
});

describe("T915 (owner 2026-11-19: \"calendar still jumpy in size from january\"): the note's room", () => {
  const ALL = Array.from({ length: 12 }, (_, i) => i);
  it("is the longest reason any month says, the same in every month, whether or not this month has one", () => {
    const year = ALL.map((mo) => monthVM(2026, mo, null, NOW, YEAR));
    expect(new Set(year.map((m) => m.reasonRoom))).toEqual(new Set(["You can choose only days in 2026. The regulations here are for one calendar year."]));
    expect(year.map((m) => m.reason !== null)).toEqual([true, ...Array(10).fill(false), true]);
  });
  it("a cut in January: both reasons in one month, so the room holds both", () => {
    const r = dayRange(new Date(2026, 0, 10), "2026-01-20");
    const m = monthVM(2026, 0, null, new Date(2026, 0, 10), r);
    expect(m.reason).toBe("You cannot choose days before January 1, 2026. You can choose days until January 20, 2026. For later months, open a water and look at its year bar.");
    expect(m.reasonRoom).toBe(m.reason);
  });
});

describe("T877 (owner 2026-11-18: \"The calendar shifts around\"): six weeks every month, each day under its weekday", () => {
  // Feb 2026 fills exactly 4 weeks (Feb 1 is a Sunday), Jul 2026 5, Aug 2026 6: the sheet's height may not follow them
  const MONTHS_2026 = Array.from({ length: 12 }, (_, i) => i);
  it("the grid is six weeks of seven cells in every month, blanks before the 1st and after the last", () => {
    expect(MONTHS_2026.map((mo) => monthVM(2026, mo, null, NOW, YEAR).weeks.map((w) => w.length).join("")))
      .toEqual(MONTHS_2026.map(() => "777777"));
    expect(draw(monthVM(2026, 1, null, NOW, YEAR))).toEqual([
      "  1   2   3   4   5   6   7",
      "  8   9  10  11  12  13  14",
      " 15  16  17  18  19  20  21",
      " 22  23  24  25  26  27  28",
      "  .   .   .   .   .   .   .",
      "  .   .   .   .   .   .   .",
    ]);
  });
  it("every day's column is its weekday (Feb, Jul and Aug 2026 among every month of the year)", () => {
    const off: string[] = [];
    for (const mo of MONTHS_2026) monthVM(2026, mo, null, NOW, YEAR).weeks.forEach((w) => w.forEach((c, col) => {
      if (c && new Date(2026, mo, c.n, 12).getDay() !== col) off.push(`${c.iso} in column ${col}`);
    }));
    expect(off).toEqual([]);
    expect(draw(monthVM(2026, 7, null, NOW, YEAR))[0]).toBe("  .   .   .   .   .   .   1");
    expect(draw(monthVM(2026, 7, null, NOW, YEAR))[5]).toBe(" 30  31   .   .   .   .   .");
    expect(draw(monthVM(2026, 6, null, NOW, YEAR))[0]).toBe("  .   .   .   1   2   3   4");
    expect(draw(monthVM(2026, 6, null, NOW, YEAR)).slice(4)).toEqual([" 26  27  28  29  30  31   .", "  .   .   .   .   .   .   ."]);
  });
});

describe("choosing and stepping", () => {
  it("chooseDay: today is null (so 'Today' follows midnight); any other day is its local noon", () => {
    expect(chooseDay(new Date(2026, 9, 21, 3), NOW)).toBeNull();
    expect(iso(chooseDay(new Date(2026, 5, 15), NOW))).toBe("2026-6-15 12h");
  });
  it("stepDay: a day or a month either way; onto today is null; off the range is refused (undefined)", () => {
    expect(iso(stepDay(null, 1, NOW, YEAR))).toBe("2026-10-22 12h");
    expect(iso(stepDay(new Date(2026, 9, 22, 12), -1, NOW, YEAR))).toBe("null");
    expect(iso(stepDay(new Date(2026, 0, 31, 12), 1, NOW, YEAR, true))).toBe("2026-2-28 12h");
    expect(iso(stepDay(new Date(2026, 11, 31, 12), 1, NOW, YEAR))).toBe("undefined");
    expect(iso(stepDay(new Date(2026, 0, 1, 12), -1, NOW, YEAR))).toBe("undefined");
  });
  it("the words are one table", () => {
    expect([DAY_PICKER.today, DAY_PICKER.earlierLabel, DAY_PICKER.laterLabel, DAY_PICKER.prevMonth, DAY_PICKER.nextMonth,
            DAY_PICKER.todayLabel])
      .toEqual(["Today", "One day earlier", "One day later", "Previous month", "Next month", "Back to today"]);
  });
});
