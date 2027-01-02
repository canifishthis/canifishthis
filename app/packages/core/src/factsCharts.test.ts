/** (T2197) The Facts page's year charts: which months, what is now, how long ago, and a lake's usual stocking months. */
import { describe, expect, it } from "vitest";
import { agoText, FACTS_YEAR_WORDS, hatchMonths, monthsText, stockMonths, stockYears, yearOfHatches, yearOfRuns } from "./factsCharts";
import type { Hatch, Hatches } from "./hatches";
import type { RunsTable } from "./infoRuns";
import type { StockRow } from "./stocking";

it("the words", () => {
  const { ofYears, days, weeks, months, years, since, monthSaid, ...plain } = FACTS_YEAR_WORDS;
  expect(plain).toEqual({ allYear: "All year", coming: "Coming in", inNow: "In now", now: "Now", someYears: "Some years", byMonth: "Years stocked, by month", allSizes: "All sizes", best: "Best", some: "Some", next: "Usually next", today: "Today", yesterday: "Yesterday", sizes: "Size of fish", usual: "Usual months",
                          mostYears: "Most years:", eachYear: "Fish each year", every: "Every stocking", none: "None", noneYet: "None yet" });
  expect([ofYears(6, 7), days(3), weeks(8), months(5), years(2), since(2020), monthSaid("April", 6, 7)])
    .toEqual(["6 of the last 7 years", "3 days ago", "8 weeks ago", "5 months ago", "2 years ago", "Years stocked in each month, since 2020", "April: 6 of 7 years"]);
});

describe("the months of a part of the year", () => {
  const m = (from: number, to: number) => ({ from: from / 12, to: to / 12 });
  it("names the first and last, round the year's end, and each part on its own", () => {
    expect(monthsText([m(6, 9)])).toBe("Jul–Sep");
    expect(monthsText([m(10, 12), m(0, 3)])).toBe("Nov–Mar");
    expect(monthsText([m(3, 4), m(7, 10)])).toBe("Apr, Aug–Oct");
    expect([monthsText([m(0, 12)]), monthsText([])]).toEqual(["All year", ""]);
  });
  it("a month with three days or fewer of it is not named", () => {
    expect(monthsText([{ from: (59 - 3) / 365, to: (120 + 3) / 365 }])).toBe("Mar–Apr");
    expect(monthsText([{ from: (59 - 4) / 365, to: (120 + 4) / 365 }])).toBe("Feb–May");
  });
});

it("the runs: what is in now first, then the next to come, past the year's end; a fish with no dates is no row", () => {
  const fish = (name: string, now: boolean, ...spans: (readonly [number, number])[]) => ({ name, code: name.slice(0, 2), now, entry: name !== "Coho salmon", nowWords: name === "Coho salmon" ? "In the water Nov 7–11" : "Coming in from the sea", years: name.startsWith("Pink") ? "Odd years only" : null, lanes: spans.length ? [{ spans, some: [] }] : [] });
  const t = { day: { x: 62 / 73 }, fish: [fish("Coho salmon", false, [42, 60]), fish("Pink salmon", false, [48, 54]), fish("Chum salmon", false), fish("Steelhead", true, [61, 73], [0, 18])] } as unknown as RunsTable;
  const rows = yearOfRuns(t);
  expect(rows.map((r) => [r.name, r.when, r.on])).toEqual([["Steelhead", "Nov–Mar", true], ["Coho", "Aug–Oct", false], ["Pink", "Sep", false]]);
  expect(rows.map((r) => r.said)).toEqual(["Steelhead, Coming in from the sea, Nov–Mar", "Coho, Aug–Oct", "Pink, Sep, Odd years only"]);
  // (T1861) fish leaving the sea are never told as in this water; fish counted here are
  expect(rows.map((r) => r.tag)).toEqual(["Coming in", null, null]);
  const coho = yearOfRuns({ ...t, fish: [fish("Coho salmon", true, [42, 73])] } as unknown as RunsTable)[0]!;
  expect([coho.tag, coho.said]).toEqual(["In now", "Coho, In the water Nov 7–11, Aug–Dec"]);
  // (T2212) days that count only in some years are pale and have their own tag; a day another of its runs has every year is not pale
  const some = { ...fish("Coho salmon", true), someYears: true, lanes: [{ spans: [[40, 70]], some: [[40, 45], [60, 70]] }, { spans: [[42, 50]], some: [] }] };
  const chum = yearOfRuns({ ...t, fish: [some] } as unknown as RunsTable)[0]!;
  expect([chum.tag, chum.when, chum.spans.map((s) => [Math.round(s.from * 73), Math.round(s.to * 73), s.soft ?? false])]).toEqual(["Some years", "Jul–Dec", [[42, 60, false], [40, 42, true], [60, 70, true]]]);
});

it("the hatches: on or next, so many, the best part over the whole, the fly or else the time of day", () => {
  const h = { rows: [
    { id: "a", name: "Early", fly: null, time: "Midday", spans: [[60, 70, 80, 90]] },
    { id: "b", name: "Late", fly: "Size 14", time: "Evening", spans: [[200, 210, 220, 230]] },
    { id: "c", name: "On now", fly: null, time: null, spans: [[90, 120, 120, 150]] },
  ] } as unknown as Hatches;
  const rows = yearOfHatches(h, { month: 4, day: 10 }, 2);
  expect(rows.map((r) => [r.key, r.on, r.sub])).toEqual([["c", true, null], ["b", false, "Size 14"]]);
  expect(rows[1]!.spans).toEqual([{ from: 200 / 365, to: 230 / 365, soft: true }, { from: 210 / 365, to: 220 / 365 }]);
  expect(rows[0]!.spans).toHaveLength(1);
  // its first and its last day, as `hatchOnDay` counts them, and the day after
  expect(([[3, 30], [3, 31], [5, 30], [5, 31]] as const).map(([month, day]) => yearOfHatches(h, { month, day }, 9).find((r) => r.key === "c")!.on)).toEqual([false, true, true, false]);
  expect(yearOfHatches(h, { month: 4, day: 10 }, 9).map((r) => r.key)).toEqual(["c", "b", "a"]);
  // (T2212) the one at its best comes before one with some about that began earlier, also where it alone fits
  const both = { rows: [{ id: "some", name: "Some", fly: null, time: null, spans: [[95, 130, 140, 150]] }, { id: "best", name: "Best", fly: null, time: null, spans: [[98, 99, 120, 130]] }, ...h.rows] } as unknown as Hatches;
  expect([yearOfHatches(both, { month: 4, day: 10 }, 9).map((r) => r.key), yearOfHatches(both, { month: 4, day: 10 }, 1).map((r) => r.name)]).toEqual([["best", "some", "c", "b", "a"], ["Best"]]);
  expect(hatchMonths({ spans: [[121, 130, 186, 196], [244, 253, 288, 304]] } as unknown as Hatch)).toBe("May–Jul, Sep–Oct");
  // one rule with the page's list: an insect on for only four days of July is listed there in July
  expect(hatchMonths({ spans: [[100, 120, 150, 182]] } as unknown as Hatch)).toBe("Apr–Jul");
  // (T1152) for a page read on any day: from January on, and nothing is "now", said or shown
  const any = yearOfHatches(h, null, 9);
  expect([any.map((r) => r.key), any.some((r) => r.on || r.tag !== null || r.said.includes("Now"))]).toEqual([["a", "c", "b"], false]);
});

describe("a lake's stocking", () => {
  it("how long ago, in the unit that says it shortest", () => {
    expect([0, 1, 2, 13, 14, 60, 61, 547, 548, 730].map(agoText)).toEqual(["Today", "Yesterday", "2 days ago", "13 days ago", "2 weeks ago", "9 weeks ago", "2 months ago", "18 months ago", "2 years ago", "2 years ago"]);
  });
  const row = (day: string, n: number, grams: number): StockRow => [day, "RB", "C", n, grams, day] as unknown as StockRow;
  // April each year of 2023 to 2026, October in two of them, and one that is still to come
  const ROWS = [row("2027-04-02", 9, 250), row("2026-10-07", 3000, 250), row("2026-04-09", 1000, 250), row("2025-10-05", 500, 250), row("2025-04-09", 2000, 250), row("2024-04-09", 2000, 250), row("2023-04-09", 4000, 250)];
  const JAN = new Date(2027, 0, 10);
  it("the last one and every one up to today; none yet is null", () => {
    const s = stockYears(ROWS, JAN)!;
    expect([s.ago, s.last.map((l) => l.n), s.all.length, s.sizes]).toEqual(["3 months ago", ["3,000"], 6, ["big"]]);
    expect(stockYears(ROWS.slice(0, 1), JAN)).toBeNull();
  });
  it("the usual months are those of at least half the full years, and the next is the first still to come", () => {
    const m = stockMonths(ROWS, JAN);
    expect([m.since, m.of, m.usual, m.next]).toEqual([2023, 5, "Apr, Oct", { month: "April", sub: "4 of the last 4 years" }]);
    expect(m.months.filter((x) => x.n).map((x) => x.said)).toEqual(["April: 4 of 5 years", "October: 2 of 5 years"]);
    // in June, April has been: October, which two of the three years before had, is next
    expect(stockMonths([...ROWS, row("2024-10-02", 10, 250)], new Date(2026, 5, 1)).next).toEqual({ month: "October", sub: "2 of the last 3 years" });
  });
  it("(T2212) the next month only where fish likely come: not once, not two years ago, not in the year between every second one", () => {
    const next = (years: readonly number[], on = JAN) => stockMonths(years.map((y) => row(`${y}-06-02`, 500, 250)), on).next?.month ?? null;
    expect([next([2026, 2025, 2024]), next([2025, 2024, 2023]), next([2024, 2023, 2022]), next([2026]), next([2026, 2024, 2022]), next([2025, 2023, 2021])]).toEqual(["June", "June", null, null, null, "June"]);
    // after June the next one is a year later
    expect([next([2026, 2024, 2022], new Date(2026, 7, 1)), next([2025, 2023, 2021], new Date(2026, 7, 1))]).toEqual([null, "June"]);
  });
  it("the fish of each year, the newest first, this one with none yet, each against the best year", () => {
    expect(stockMonths(ROWS, JAN).years.map((y) => [y.year, y.fish, y.any, y.share])).toEqual([[2027, "None yet", false, 0], [2026, "4,000", true, 1], [2025, "2,500", true, 0.625], [2024, "2,000", true, 0.5], [2023, "4,000", true, 1]]);
    expect(stockMonths([...ROWS.slice(1, 3), ROWS[6]!], JAN).years.map((y) => y.said)).toContain("2024: None");
  });
  it("of one size: the years stay the lake's own", () => {
    const m = stockMonths(ROWS, JAN, "tiny");
    expect([m.since, m.usual, m.next, m.years.every((y) => !y.any)]).toEqual([2023, null, null, true]);
  });
});
