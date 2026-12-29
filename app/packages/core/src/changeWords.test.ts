/** (T1824) The expected change in plain words: the owner's picks of 2026-12-23 (findings page, q-words-57 and q-words-64), whole strings. */
import { describe, expect, it } from "vitest";
import { FORECAST_FAR, codedChange, type ChangeEnd, type SourceChange } from "./change";
import { CHANGE_WORDS, changeBrief, changeMore, changePast, riseThenFall, spotChange, waterThanToday } from "./changeWords";
import type { Estimate } from "./trust";

const TODAY = "2026-12-23";                                          // a Wednesday
const end = (day: string, ratio: number, more: Partial<ChangeEnd> = {}): ChangeEnd => ({ day, ratio, value: ratio, back: null, ...more });
const change = (dir: SourceChange["dir"], peak: ChangeEnd, trough: ChangeEnd, more: Partial<SourceChange> = {}): SourceChange =>
  ({ dir, base: 1, peak, trough, days: [["2026-12-23", 1, 1], ["2027-01-01", 1, 1]], models: ["CLEVER"], lowWater: false, reach: {}, ...more });
const same = end("2026-12-23", 1);
const rise = (day: string, r: number, more: Partial<ChangeEnd> = {}) => change("rise", end(day, r, more), same);
const fall = (day: string, r: number, more: Partial<ChangeEnd> = {}) => change("fall", same, end(day, r, more));

describe("the short sentence of a gauge's change", () => {
  it.each<[string, SourceChange, string]>([
    ["a rise", rise("2026-12-25", 1.6), "On Friday the river has the most water: about 60% more than today."],
    ["a fall", fall("2026-12-25", 0.6), "On Friday the river has the least water: about 40% less than today."],
    ["later today", rise("2026-12-23", 1.6), "Later today the river has the most water: about 60% more than now."],
    ["tomorrow", rise("2026-12-24", 3), "Tomorrow the river has the most water: about 3 times as much as today."],
    ["a week or more out", rise("2027-01-01", 160), "On Friday, January 1, the river has the most water: more than 100 times as much as today."],
    ["little change", change("steady", end("2026-12-25", 1.1), same), "The river stays about the same."],
    ["up, then down", change("both", end("2026-12-25", 2.4), end("2026-12-28", 0.4)),
      "On Friday the river has the most water: about 2 times as much as today. On Monday the river has the least water: about 60% less than today."],
    ["down first, then up", change("both", end("2026-12-28", 2.4), end("2026-12-25", 0.4)),
      "On Friday the river has the least water: about 60% less than today. On Monday the river has the most water: about 2 times as much as today."],
    // (T1903) owner's yes of 2026-12-24, the words of the card
    ["the highest and the lowest on one day", change("both", end("2026-12-26", 12.6), end("2026-12-26", 0.45)),
      "On Saturday the river changes a lot: from about 55% less to about 13 times as much as today."],
    ["a day that falls far and also goes over today", change("fall", end("2026-12-26", 1.1), end("2026-12-24", 0.09), { days: [["2026-12-23", 1, 1], ["2026-12-24", 0.09, 1.69]] }),
      "Tomorrow the river changes a lot: from about 90% less to about 70% more than today."],
    ["the same later today", change("both", end("2026-12-23", 3), end("2026-12-23", 0.45)), "Later today the river changes a lot: from about 55% less to about 3 times as much as now."],
    ["a high day, then such a day", change("both", end("2026-12-25", 4), end("2026-12-28", 0.1), { days: [["2026-12-25", 1, 4], ["2026-12-28", 0.1, 1.5]] }),
      "On Friday the river has the most water: about 4 times as much as today. On Monday the river changes a lot: from about 90% less to about 50% more than today."],
    ["a day that starts at today's water and falls", fall("2026-12-24", 0.6, {}), "Tomorrow the river has the least water: about 40% less than today."],
  ])("%s", (_n, c, want) => expect(changeBrief(c, TODAY)).toBe(want));

  it("(T1862) the headline of a big rise that comes before a big fall", () => {
    expect(["2026-12-23", "2026-12-24", "2026-12-27", "2027-01-01"].map((d) => riseThenFall(d, TODAY))).toEqual([
      "A big rise today, then a fall", "A big rise by tomorrow, then a fall", "A big rise by Sunday, then a fall", "A big rise by Friday, January 1, then a fall"]);
  });

  it("says the amounts so that no rounding reads as nothing", () => {
    expect([1, 1.2, 1.3, 1.9, 2, 23, 101, 0.7, 0.01].map((r) => waterThanToday(r))).toEqual([
      "about the same as today", "about the same as today", "about 30% more than today", "about 90% more than today", "about 2 times as much as today",
      "about 25 times as much as today", "more than 100 times as much as today", "about 30% less than today", "about 95% less than today"]);
  });
});

describe("what the fold says", () => {
  it("how it is for the time of year, how it ends, each forecast, and where one stops", () => {
    const both = change("rise", end("2026-12-25", 1.6, { percentile: 0.8, back: "2026-12-28" }), same,
                        { models: ["CLEVER", "COFFEE"], reach: { CLEVER: "2027-01-01", COFFEE: "2026-12-27" } });
    expect(changeMore(both, [{ model: "CLEVER", change: rise("2026-12-25", 1.8) }, { model: "COFFEE", change: change("steady", same, same) }], TODAY)).toEqual([
      "Higher than normal for the time of year.",
      "The water is back down by Monday.",
      "CLEVER forecast: on Friday the river has the most water, about 80% more than today.",
      "COFFEE forecast: the river stays about the same.",
      "The COFFEE forecast ends on Sunday. After that, the line is CLEVER alone.",
    ]);
  });
  it.each<[string, SourceChange, string]>([
    ["still more water where a forecast ends", { ...rise("2026-12-25", 1.6, { until: "2026-12-27" }), models: ["CLEVER", "COFFEE"], reach: { COFFEE: "2026-12-27" } },
      "The river still has more water than today when the COFFEE forecast ends."],
    ["still rising on the last day", rise("2027-01-01", 1.6), "The water is still rising on the last day shown."],
    ["still falling on the last day", fall("2027-01-01", 0.6), "The water is still falling on the last day shown."],
    ["(T2113) a last day that turns up again after its low", fall("2027-01-01", 0.6, { turned: true }), "This is the CLEVER forecast."],
    ["(T2113) a last day that turns down again after its top", rise("2027-01-01", 1.6, { turned: true }), "This is the CLEVER forecast."],
    ["one model, no more to say: whose forecast it is", { ...rise("2026-12-25", 1.05), dir: "steady" }, "This is the CLEVER forecast."],
    ["(T1903) a day told by both its ends: no one rank and no one way it ends", change("both", end("2027-01-01", 12.6, { percentile: 0.99 }), end("2027-01-01", 0.45, { percentile: 0.1 })),
      "This is the CLEVER forecast."],
    ["a rise that stays", rise("2026-12-25", 1.6), "The river still has more water than today after that."],
  ])("%s", (_n, c, want) => expect(changeMore(c, [], TODAY)[0]).toBe(want));
});

it("a very low river that doubles is never called high", () => {
  expect(changeMore(rise("2026-12-25", 2, { percentile: 0.12 }), [], TODAY)).toEqual([
    "Lower than normal for the time of year.", "The river still has more water than today after that.", "This is the CLEVER forecast."]);
});

describe("a change the feed calls one for its rank alone", () => {
  it("is as much water as today: no day of most water, and the fold gives the rank", () => {
    const c = rise("2026-12-25", 1.15, { percentile: 0.8 });
    expect([changeBrief(c, TODAY), ...changeMore(c, [], TODAY)]).toEqual([
      "The river stays about the same.", "Higher than normal for the time of year.", "This is the CLEVER forecast."]);
  });
});

describe("this spot's change, from nearby gauges", () => {
  const est = (r: number): Estimate => ({ percentile: codedChange(r), plusMinus: 10, spread: 0, donors: 3, trust: "close" } satisfies Estimate);
  it("has no day of its own", () => {
    expect([1.6, 0.6, 3, 1.05].map((r) => spotChange(est(r), undefined).line)).toEqual([
      "In the next 10 days the river can have about 60% more water than today.",
      "In the next 10 days the river can have about 40% less water than today.",
      "In the next 10 days the river can have about 3 times as much water as today.",
      CHANGE_WORDS.little]);
  });
  it("(T1903) names the last day of a forecast that stops before the ten days", () => {
    const line = (r: number, last: string) => spotChange(est(r), undefined, false, { last, today: TODAY }).line;
    expect([line(0.7, "2026-12-28"), line(1.6, "2026-12-24"), line(0.7, "2026-12-31"), line(0.7, "2027-01-01"), line(1.05, "2026-12-28"), line(0.5, TODAY)]).toEqual([
      "By Monday the river can have about 30% less water than today.", "By tomorrow the river can have about 60% more water than today.",
      "By Thursday, December 31, the river can have about 30% less water than today.", "In the next 10 days the river can have about 30% less water than today.",
      CHANGE_WORDS.little, "Later today the river can have about 50% less water than now."]);
  });
  it("folds its range and how sure it is", () => {
    expect(spotChange(est(1.6), { from: 0.5, to: 0.8 }).more).toEqual([
      "Higher than normal for the time of year.", "It could be from 10% more water to 2 times as much water.", "The app is fairly sure of the forecast. It comes from 3 nearby gauges."]);
  });
  it("(T1841) says no \"fairly sure\" where the page says that the app is not sure", () => {
    expect(FORECAST_FAR).toBe("The app is not sure of this forecast. It starts far from today's reading.");
    expect(spotChange(est(1.6), undefined, true).more).toEqual(["It could be from 10% more water to 2 times as much water.", "The forecast comes from 3 nearby gauges."]);
  });
});

describe("(T1956) a forecast kept since an earlier day", () => {
  const LATER = "2026-12-24", FROM = "2026-12-23";
  it("compares with the day it was made, not with today", () => {
    expect([changeBrief(rise("2026-12-25", 1.6), LATER, FROM), changeBrief(fall("2026-12-24", 0.6), LATER, FROM), changeBrief(rise("2026-12-25", 1.6), FROM, FROM)]).toEqual([
      "Tomorrow the river has the most water: about 60% more than on 23 Dec.",
      "Later today the river has the least water: about 40% less than on 23 Dec.",
      "On Friday the river has the most water: about 60% more than today."]);
    expect(changeMore(rise("2026-12-25", 1.6), [], LATER, FROM)[0]).toBe(changeMore(rise("2026-12-25", 1.6), [], LATER)[0]!.replace("than today", "than on 23 Dec"));
    expect(spotChange({ percentile: codedChange(1.6), plusMinus: 0, trust: "close", spread: 0, donors: 1 } as Estimate, undefined, false, undefined, "on 23 Dec").line)
      .toBe("In the next 10 days the river can have about 60% more water than on 23 Dec.");
  });
  it("tells only the end that is still to come, and is past when none is", () => {
    const c = change("both", end("2026-12-25", 2.4), end("2026-12-28", 0.4));
    expect(changeBrief(c, "2026-12-27", FROM)).toBe("Tomorrow the river has the least water: about 60% less than on 23 Dec.");
    expect(["2026-12-25", "2026-12-28", "2026-12-29", "2027-01-02"].map((d) => changePast(c, d))).toEqual([false, false, true, true]);
    const flat = change("steady", end("2026-12-25", 1.1), same);
    expect(["2027-01-01", "2027-01-02"].map((d) => changePast(flat, d))).toEqual([false, true]);
  });
});
