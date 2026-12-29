/**
 * T52 — the Change view's words, whole (AGENTS 33), on the runs the feed carried 2026-10-22T22:28:51Z
 * (the same runs are among the publisher's saved answers, app/workers/feeds/test/gauges.saved.test.ts). Today is Thu 22 Oct 2026.
 */
import { describe, expect, it } from "vitest";
import { changeExplainer, comparedDay, forecastDoubt, runOffered } from "./change";
import { CHANGE_LEGEND, CHANGE_POLICY, CHANGE_STOP_RATIOS, changeDay, changeDotLabel, changeModelsNote, changeShort, changeSparkWords, changeHeadline,
         changeLine, changeRange, changeRatio, changeReachNote, changeReads, changeSentence, changeSourceLine,
         changeSourceName, CHANGE_LOW_WATER, lowWaterCaveat, lowWaterCaveatOf, changeLowWaterNote, codedChange, ratioShort, ratioWords, type SourceChange,
         type RunChange } from "./change";
import { CONDITIONS_WORDS, donorReads, donorReason, donorRowLabel, estimateHeadline, estimateRange, estimateSentence, forecastRunLine,
         HORIZON_LABELS, isAhead, aheadDays, silentLine, type DonorFacts } from "./conditions";
import { byWeekdays, forecastDueBy, STALE_AFTER } from "./staleness";
import type { Estimate } from "./trust";

const TODAY = "2026-10-22";
const none = { day: TODAY, ratio: 1, value: 1, back: null };

/** 08HA003, CLEVER: a 23-fold spike ("about 25×": whole numbers to 20, then fives) on Mon 26 Oct — day four, between +3 and +5 — back down by Tue. */
const SPIKE: RunChange = {
  dir: "rise", base: 0.467,
  peak: { day: "2026-10-26", ratio: 22.7944, value: 10.645, percentile: 0.7717, points: 0.6717, back: "2026-10-27" },
  trough: { ...none, value: 0.467, percentile: 0.1, points: 0 },
  days: [["2026-10-22", 0.467, 0.467], ["2026-10-23", 0.467, 0.467], ["2026-10-24", 0.467, 0.467],
         ["2026-10-25", 0.467, 10.617], ["2026-10-26", 1.391, 10.645], ["2026-10-27", 0.469, 1.253],
         ["2026-10-28", 0.468, 0.469], ["2026-10-29", 0.468, 2.151], ["2026-10-30", 0.642, 2.152],
         ["2026-10-31", 0.47, 0.615]],
};
/** 08MH029, CLEVER: up 2.8x by Wed 28 Oct and holding to the end of the run. */
const STEP: RunChange = {
  dir: "rise", base: 0.768,
  peak: { day: "2026-10-28", ratio: 2.7695, value: 2.127, percentile: 0.5882, points: 0.3929, back: null },
  trough: { day: "2026-10-27", ratio: 0.8737, value: 0.671, percentile: 0.1026, points: -0.0927, back: "2026-10-28" },
  days: [],
};
/** 08EE020, ELF: falling to 0.59x by Sun 1 Nov, a quarter of the record down for the date. */
const FALL: RunChange = {
  dir: "fall", base: 11.2111,
  peak: { ...none, value: 11.2111, percentile: 0.4052, points: 0 },
  trough: { day: "2026-11-01", ratio: 0.5884, value: 6.5968, percentile: 0.1502, points: -0.2551, back: null },
  days: [],
};
/** the run the publisher calls steady, both ends inside the headline's limits too */
const STEADY: RunChange = { ...FALL, dir: "steady", peak: { ...FALL.peak, ratio: 1.1 }, trough: { ...FALL.trough, ratio: 0.9 } };

describe("one model's expected change, said whole", () => {
  it("a spike between the sampled days: dated, and when it is back down", () => {
    expect(changeLine("CLEVER", SPIKE, TODAY)).toBe(
      "CLEVER: rises to about 25× today's flow on Mon (more water than on 8 of 10 days, higher than normal for the time of year), back down by Tue.");
  });

  it("a step: dated, and that it stays up", () => {
    expect(changeLine("CLEVER", STEP, TODAY)).toBe(
      "CLEVER: rises to about 3× today's flow by Wed (more water than on 6 of 10 days, normal for the time of year) and stays up.");
  });

  it("a fall a week or more out names the date as well as the day", () => {
    expect(changeLine("ELF", FALL, TODAY)).toBe(
      "ELF: falls to about 60% of today's flow by Sun 1 Nov (less water than on 8 of 10 days, lower than normal for the time of year).");
  });

  it("a move still going on the last day shown is never said to stay up: the forecast stops there (T52 review)", () => {
    // 08EE020's ELF run as read: its window ends Sun 1 Nov, the very day of its lowest
    const fallDays: RunChange["days"] = [["2026-10-31", 6.7, 6.7], ["2026-11-01", 6.5968, 6.5968]];
    expect(changeLine("ELF", { ...FALL, days: fallDays }, TODAY)).toBe(
      "ELF: falls to about 60% of today's flow by Sun 1 Nov (less water than on 8 of 10 days, lower than normal for the time of year), still falling on the last day "
      + "shown.");
    // a COFFEE run (five days) still climbing on its last
    const open: RunChange = { ...STEP, days: [["2026-10-27", 1.5, 1.6], ["2026-10-28", 2.0, 2.127]] };
    expect(changeLine("COFFEE", open, TODAY)).toBe(
      "COFFEE: rises to about 3× today's flow by Wed (more water than on 6 of 10 days, normal for the time of year), still rising on the last day "
      + "shown.");
    // the same peak with a day after it, held: a step
    expect(changeLine("COFFEE", { ...open, days: [...open.days, ["2026-10-29", 2.1, 2.12]] }, TODAY)).toBe(
      "COFFEE: rises to about 3× today's flow by Wed (more water than on 6 of 10 days, normal for the time of year) and stays up.");
  });

  it("steady says so, and says nothing of the record", () => {
    expect(changeLine("COFFEE", STEADY, TODAY)).toBe("COFFEE: little change expected.");
  });

  it("(T1824) a run the publisher calls steady is said by the headline's own limits: never 'little change' under 'Rising'", () => {
    const at = (peak: number, trough: number): RunChange => ({ ...FALL, dir: "steady",
      peak: { day: "2026-10-29", ratio: peak, value: peak, back: null }, trough: { day: "2026-10-30", ratio: trough, value: trough, back: null } });
    const said = (peak: number, trough: number) => [changeHeadline(Math.abs(Math.log(peak)) >= Math.abs(Math.log(trough)) ? peak : trough),
      changeLine(null, at(peak, trough), TODAY).split(" by ")[0], changeShort(at(peak, trough), TODAY)];
    expect(said(1.99, 0.95)).toEqual(["Rising", "Rises to about 100% more than today's flow", "rises to 2.0× (Thu 29 Oct)"]);
    expect(said(1.05, 0.7)).toEqual(["Falling", "Falls to about 70% of today's flow", "falls to 0.7× (Fri 30 Oct)"]);
    expect(said(1.2, 0.85)).toEqual([changeHeadline(1.2), "Little change expected.", "little change"]);
  });

  it("both, in the order they happen", () => {
    const both: RunChange = { ...SPIKE, dir: "both",
      trough: { day: "2026-10-30", ratio: 0.4, value: 0.19, back: null } };
    expect(changeLine("CLEVER", both, TODAY)).toBe(
      "CLEVER: rises to about 25× today's flow by Mon (more water than on 8 of 10 days, higher than normal for the time of year), "
      + "then falls to about 40% of today's flow by Fri 30 Oct.");
  });

  it("(T367) the end's percentile is said whenever the station has a record, a small move too; never without one", () => {
    const small = { ...SPIKE, peak: { ...SPIKE.peak, points: CHANGE_POLICY.bigPoints - 0.01 } };
    expect(changeLine("CLEVER", small, TODAY)).toBe(
      "CLEVER: rises to about 25× today's flow on Mon (more water than on 8 of 10 days, higher than normal for the time of year), back down by Tue.");
    const unranked = { ...SPIKE, peak: { ...SPIKE.peak, percentile: undefined, points: undefined } };
    expect(changeLine("CLEVER", unranked, TODAY)).toBe("CLEVER: rises to about 25× today's flow on Mon, back down by Tue.");
  });

  it("(T367) unnamed, the station's own line opens on what happens; the models are one quiet note", () => {
    expect(changeLine(null, STEP, TODAY)).toBe(
      "Rises to about 3× today's flow by Wed (more water than on 6 of 10 days, normal for the time of year) and stays up.");
    expect([changeShort(SPIKE, TODAY), changeShort(FALL, TODAY), changeShort(STEADY, TODAY)])
      .toEqual(["rises to 23× (Mon)", "falls to 0.6× (Sun 1 Nov)", "little change"]);
    // (T1865) both ways: the words have the order of the days
    const both = (peak: string, trough: string): RunChange => ({ ...SPIKE, dir: "both", peak: { ...SPIKE.peak, ratio: 9, day: peak }, trough: { ...FALL.trough, day: trough } });
    expect([changeShort(both("2026-10-24", "2026-10-27"), TODAY), changeShort(both("2026-10-27", "2026-10-24"), TODAY)])
      .toEqual(["rises then falls", "falls, then rises to 9× (Tue)"]);
    expect(changeModelsNote([{ model: "CLEVER", change: SPIKE }, { model: "COFFEE", change: STEADY }], TODAY))
      .toBe("Models: CLEVER rises to 23× (Mon) · COFFEE little change");
    expect(changeModelsNote([{ model: "CLEVER", change: SPIKE }], TODAY)).toBeNull();
  });
});

describe("the Change block's other words, owned here (AGENTS: core owns wording)", () => {
  it("the day line's mark and its screen-reader name", () => {
    expect(changeSparkWords(false, "2026-10-26", "2026-10-22", "2026-10-31", TODAY)).toEqual({
      mark: "Peak Mon", label: "Each day's highest forecast flow compared with today's, from today to Sat 31 Oct" });
    expect(changeSparkWords(true, "2026-11-01", "2026-10-22", "2026-11-01", TODAY)).toEqual({
      mark: "Lowest Sun 1 Nov", label: "Each day's lowest forecast flow compared with today's, from today to Sun 1 Nov" });
  });

  it("no run for the charted gauge, and the legend bar's name", () => {
    expect(CONDITIONS_WORDS.changeNone).toBe("There is no forecast for this gauge now.");
    expect(CHANGE_LEGEND.describe)
      .toBe("Expected change, next 10 days: colours from falling to rising; steady is little change");
  });
});

describe("the pieces", () => {
  it("names a forecast day from today", () => {
    expect(["2026-10-22", "2026-10-23", "2026-10-24", "2026-10-28", "2026-10-29", "2026-11-01"]
      .map((d) => changeDay(d, TODAY))).toEqual(["today", "tomorrow", "Sat", "Wed", "Thu 29 Oct", "Sun 1 Nov"]);
  });

  it("words a ratio to today's flow", () => {
    expect([150, 22.79, 2, 1.94, 1.4, 1.24, 1, 0.81, 0.79, 0.5884, 0.026, 0.02, 0].map((r) => ratioWords(r))).toEqual([
      "more than 100 times today's flow", "about 25× today's flow", "about 2× today's flow",
      "about 95% more than today's flow", "about 40% more than today's flow", "about today's flow",
      "about today's flow", "about today's flow", "about 80% of today's flow", "about 60% of today's flow",
      "about 5% of today's flow", "almost none of today's flow", "almost none of today's flow"]);
    expect([0, 0.04, 0.05, 1.3, 3].map(ratioShort)).toEqual(["under 0.1×", "under 0.1×", "0.1×", "1.3×", "3×"]);
  });

  it("heads a section's change by the publisher's thresholds", () => {
    expect([2, 1.99, 1.25, 1.2, 0.81, 0.8, 0.5].map(changeHeadline)).toEqual([
      "A big rise expected", "Rising", "Rising", "Little change expected", "Little change expected", "Falling",
      "A big fall expected"]);
  });

  it("decodes what the publisher coded (Φ(log2 r / 2)), both ways", () => {
    // the publisher's own codes: 1x 0.5, 2x 0.691462, half 0.308538, 4x 0.841345
    expect([0.5, 0.691462, 0.308538, 0.841345].map(changeRatio)).toEqual(
      [1, 2, 0.5, 4].map((r) => expect.closeTo(r, 4)));
    // 08HA003's index row: discharge 0.9879 is its 22.79x, decoded within the code's 4 decimals
    expect(changeRatio(0.9879)).toBeCloseTo(22.8, 0);
    expect(CHANGE_STOP_RATIOS).toEqual([0.25, 0.5, 1, 2, 4]);
    expect(CHANGE_STOP_RATIOS.map(codedChange)).toEqual(
      [0.158655, 0.308538, 0.5, 0.691462, 0.841345].map((p) => expect.closeTo(p, 5)));
  });

  it("goes stale on the same line as every forecast run: (T347) the next working day's issue plus the grace", () => {
    expect([STALE_AFTER.forecast.by, CHANGE_POLICY.staleGraceHours]).toEqual(["weekdays", 12]);
    // a weekday run: 36 h, as the pipeline's `change.due_by`
    const wed = Date.parse("2026-10-21T09:00:00-08:00");
    expect(forecastDueBy(wed) - wed).toBe(36 * 3_600_000);
  });

  it("(T347, owner 2026-11-02) the Centre issues on working days: Friday's run holds the weekend and a holiday Monday", () => {
    const fri = Date.parse("2026-10-23T09:00:00-08:00"), at = (s: string) => Date.parse(`${s}-08:00`);
    expect(["2026-10-24T12:00:00", "2026-10-25T20:00:00", "2026-10-26T08:00:00", "2026-10-26T20:59:00", "2026-10-26T21:01:00"]
      .map((t) => byWeekdays(fri, at(t)))).toEqual(["fresh", "fresh", "fresh", "fresh", "stale"]);
    // Thanksgiving Monday 2026-10-12: Friday 10-09's run holds to Tuesday evening
    const thx = Date.parse("2026-10-09T09:00:00-08:00");
    expect([byWeekdays(thx, at("2026-10-13T20:59:00")), byWeekdays(thx, at("2026-10-13T21:01:00"))]).toEqual(["fresh", "stale"]);
    // the day said by the run line too: Saturday, no "likely out of date"
    expect(forecastRunLine({ model: "CLEVER", issuedAt: "2026-10-23T09:00:00-08:00", horizonDays: 5 }, "America/Vancouver",
                           at("2026-10-24T12:00:00"))).not.toMatch(/out of date/);
    expect(byWeekdays(null, fri)).toBe("unknown");
    expect(() => forecastDueBy(Date.parse("2040-01-03T09:00:00Z"))).toThrow(/outside the holiday years/);
  });

  it("names its legend", () => {
    expect([CHANGE_LEGEND.title, CHANGE_LEGEND.low, CHANGE_LEGEND.mid, CHANGE_LEGEND.high])
      .toEqual(["Expected change, next 10 days", "Falling", "Steady", "Rising"]);
    expect(CHANGE_LEGEND.steady).toEqual([expect.closeTo(0.4361, 4), expect.closeTo(0.5639, 4)]);
  });
});

describe("the Change horizon on the conditions surfaces", () => {
  const e = (ratio: number): Estimate => ({ percentile: codedChange(ratio), plusMinus: 12, trust: "close",
                                            spread: 4, donors: 2 } as Estimate);

  it("is the last chip, after +10, and is ahead without being a day", () => {
    expect(HORIZON_LABELS.change).toEqual({ chip: "Change", heading: "EXPECTED CHANGE · NEXT 10 DAYS",
                                            accessible: "Expected change over the next 10 days" });
    expect([isAhead("change"), aheadDays("change"), isAhead(0), aheadDays(5)]).toEqual([true, 0, false, 5]);
  });

  it("heads, says and ranges a section's expected change", () => {
    expect(estimateHeadline(e(3), "change")).toBe("A big rise expected");
    expect(estimateSentence(e(3), "change")).toBe(
      "At its highest, about 3× today's flow. The app is fairly sure of the forecast. The forecast comes from 2 nearby gauges.");
    expect(estimateSentence(e(1.1), "change")).toBe(
      "Staying near today's flow. The app is fairly sure of the forecast. The forecast comes from 2 nearby gauges.");
    expect(estimateRange(e(3), new Date(2026, 9, 22), "change")).toBe(
      "Between 1.8× and 6× today's flow over the next 10 days");
    expect(changeRange(0.5, 0.5)).toBe("About 1.0× today's flow over the next 10 days");
  });

  it("refuses honestly when no donor has a forecast running — never steady", () => {
    expect(donorReason("no-forecast", "change")).toBe(
      "The app cannot show an expected change now. The gauges here have no forecast running. The River Forecast Centre makes forecasts only in some months.");
    expect(donorReason("no-forecast", 3)).toBe("The app cannot show the flow for this day. The gauges here have no forecast that far ahead.");
  });

  it("words each donor's own expectation, and a silent one", () => {
    const row = { station: "08HA003", percentile: codedChange(22.79) } as DonorFacts;
    expect(donorReads(row, { horizon: "change" })).toBe("Expects about 25× today's flow at its highest.");
    expect(donorReads({ ...row, percentile: 0.5 }, { horizon: "change" })).toBe("Expects little change.");
    expect(changeReads(0.59)).toBe("Expects about 60% of today's flow at its lowest.");
    const quiet = { ...row, percentile: null, observedAt: null, noData: false } as unknown as DonorFacts;
    expect(donorReads(quiet, { horizon: "change" })).toBe("There is no forecast for this gauge now.");
    expect(silentLine([quiet], { ref: Date.UTC(2026, 9, 22), horizon: "change" })).toBe(
      "No forecast now: 08HA003 (last report date unknown)");
  });

  it("(T2082) a gauge whose forecast can't tell the way says so, is not listed under 'No forecast now', and is not counted", () => {
    const row = { station: "08HA072", role: "up", percentile: null, weight: 0, areaRatio: 1, observedAt: null, aheadWhy: "change-unknown" } as unknown as DonorFacts;
    const ask = { ref: Date.UTC(2026, 11, 29), horizon: "change" as const };
    expect(donorReads(row, ask)).toBe("The app cannot tell from this gauge's forecast if the water will rise or fall now.");
    expect(donorReason("change-unknown", "change")).toBe("The app cannot tell from the forecast if the water will rise or fall now.");
    expect(silentLine([row], ask)).toBeNull();
    expect(donorRowLabel(row, false, false, ask)).toBe(
      "08HA072, upstream, same size, The app cannot tell from this gauge's forecast if the water will rise or fall now, so it counts for nothing");
  });

  it("says the caveat the spike implies", () => {
    expect(CONDITIONS_WORDS.changeExplainerShort).toBe("For each gauge, the app finds the biggest rise or fall in its forecast. The app compares each day with that gauge's forecast for today. "
      + "The number for this spot combines the gauges, like every estimate here. The gauges may peak on different days.");
    expect(CONDITIONS_WORDS.changeExplainer).toBe(
      "For each gauge, the app finds the biggest rise or fall in the next 10 days. The app compares each day with that gauge's forecast for today. The number for this spot combines the gauges, like every estimate here. The gauges may peak on different days.");
  });

  it("T380: says the percentile today and at the extreme when both answer, each for its own date", () => {
    // (T1851) very low now and still very low at the peak: the same words once
    expect(changeSentence(5, 10, 1, { from: 0.05, to: 0.05 }, true)).toBe(
      "At its highest, about 5× today's flow, and still less water than on almost every day on record. The forecast comes from one nearby gauge.");
    expect(changeSentence(3, 10, 4, { from: 0.05, to: 0.95 })).toBe(
      "At its highest, from less water than on almost every day on record today to about more water than on almost every day on record (about 3× today's flow). The app is fairly sure of the forecast. The forecast comes from 4 nearby gauges.");
    expect(changeSentence(0.59, 16, 1, { from: 0.6, to: 0.2 })).toBe(
      "At its lowest, from more water than on 6 of 10 days today to about less water than on 8 of 10 days (about 60% of today's flow). The forecast is rough. The forecast comes from one nearby gauge.");
    // steady says no percentile move; without ends the sentence is the ratio's alone
    expect(changeSentence(1.1, 16, 1, { from: 0.5, to: 0.52 })).toBe(
      "Staying near today's flow. The forecast is rough. The forecast comes from one nearby gauge.");
  });

  it("a sentence for one gauge", () => {
    expect(changeSentence(0.59, 16, 1)).toBe(
      "At its lowest, about 60% of today's flow. The forecast is rough. The forecast comes from one nearby gauge.");
  });
});

describe("a gauge dot under Change (T126)", () => {
  it("says the station's own ratio to today, short", () => {
    expect([2, 0.5, 1, 22.7944, 544].map((r) => changeDotLabel(r)))
      .toEqual(["2× today", "0.5× today", "1.0× today", "23× today", "100×+ today"]);
  });

  it("marks a gauge whose change is ELF's alone, and the legend says what the mark means (T157)", () => {
    // mutation: `lowWater` ignored -> the first fails; the legend line not naming the mark -> the second fails
    expect(changeDotLabel(0.88, true)).toBe("0.9× today · low-water model");
    expect(CHANGE_LEGEND.lowWater).toBe('"low-water model": only ELF made this forecast. ELF does not know about rain or snow melt, so the app is not sure of a rise.');
  });
});

describe("the section's low-water caveat (T157)", () => {
  it("names the gauges whose change is ELF's alone, whole, and says whether that is all of it", () => {
    expect(changeLowWaterNote(["08MG013"], false)).toBe("Part of this change comes from ELF alone (08MG013). ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.");
    expect(changeLowWaterNote(["08MG013", "08MG005", "08MF040"], true)).toBe("This change comes from ELF alone "
      + "(08MG013, 08MG005 and 08MF040). ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.");
    expect(changeLowWaterNote([], true)).toBeNull();
    // (T1903) under a rise: never "ELF cannot predict a rise"
    expect([changeLowWaterNote(["08EF006"], true, true), changeLowWaterNote(["08MG013", "08MG005"], false, true), changeLowWaterNote([], true, true)]).toEqual([
      "This forecast comes from ELF alone. ELF does not know about rain or snow melt, so the app is not sure of this rise.",
      "Part of this forecast comes from ELF alone (08MG013 and 08MG005). ELF does not know about rain or snow melt.", null]);
    expect([1.5, 1, 0.5].map((r) => lowWaterCaveat(r) === CHANGE_LOW_WATER)).toEqual([false, true, true]);
    // by the way the change is told: a small rise before a big fall is not one the page says
    const told = (dir: "rise" | "fall" | "both") => lowWaterCaveatOf({ dir, base: 1, peak: { day: "2026-10-23", ratio: 1.3, value: 1.3, back: null }, trough: { day: "2026-10-25", ratio: 0.3, value: 0.3, back: null }, days: [] }) === CHANGE_LOW_WATER;
    expect([told("rise"), told("fall"), told("both")]).toEqual([false, true, false]);
  });
});

/** 08HB025's station change (T144): CLEVER 47x and COFFEE 544x joined, 161x on Sun 25 Oct, back by Mon; COFFEE stops Mon. */
const JOINED: SourceChange = {
  models: ["CLEVER", "COFFEE"], lowWater: false, reach: { CLEVER: "2026-10-31", COFFEE: "2026-10-26" },
  dir: "rise", base: 1,
  peak: { day: "2026-10-25", ratio: 160.6636, value: 160.6636, percentile: 0.95, points: 0.9, back: "2026-10-26" },
  trough: { day: "2026-10-27", ratio: 0.9833, value: 0.9833, percentile: 0.05, points: 0, back: "2026-10-30" },
  days: [["2026-10-22", 1, 1.0878], ["2026-10-25", 94.7657, 160.6636], ["2026-10-26", 12.2515, 41.8312],
         ["2026-10-31", 1.15, 1.25]],
};
/** ELF alone, falling to 0.4x by Sun. */
const LOW: SourceChange = {
  models: ["ELF"], lowWater: true, reach: { ELF: "2026-10-25" }, dir: "fall", base: 1,
  peak: { ...none }, trough: { day: "2026-10-25", ratio: 0.4, value: 0.4, back: null },
  days: [["2026-10-22", 1, 1], ["2026-10-25", 0.4, 0.4]],
};

describe("the station's change, by the models the publisher chose (T144)", () => {
  it("names who it is from", () => {
    expect([["CLEVER", "COFFEE"], ["CLEVER"], ["ELF"]].map(changeSourceName))
      .toEqual(["CLEVER and COFFEE together", "CLEVER", "ELF"]);
  });

  it("says a joined change as one line", () => {
    expect(changeSourceLine(JOINED, TODAY)).toBe(
      "CLEVER and COFFEE together: rises to more than 100 times today's flow on Sun (more water than on almost every day on record, far higher than normal for the time of year), "
      + "back down by Mon.");
  });

  // T144 review: 08HD027 on the 2026-10-23 feed — COFFEE 11x on its last day (Mon), CLEVER 1.06x; joined 3.5x, and the
  // next day CLEVER alone. The handover is not a return: the publisher marks the end `until` Mon, never `back` Tue.
  it("says a joined move still on where one model stops, never 'back down' from the handover", () => {
    const held: SourceChange = { ...JOINED, peak: { day: "2026-10-26", ratio: 3.4797, value: 3.4797, back: null,
                                                    until: "2026-10-26" } };
    expect(changeSourceLine(held, TODAY)).toBe("CLEVER and COFFEE together: rises to about 3× today's flow by Mon, "
      + "still up when COFFEE's forecast ends.");
    const low: SourceChange = { ...JOINED, dir: "fall", trough: { day: "2026-10-25", ratio: 0.4, value: 0.4,
                                                                  back: null, until: "2026-10-26" } };
    expect(changeSourceLine(low, TODAY)).toBe("CLEVER and COFFEE together: falls to about 40% of today's flow by Sun, "
      + "still down when COFFEE's forecast ends.");
  });

  it("says where a joined change becomes one model's alone", () => {
    expect(changeReachNote(JOINED, TODAY)).toBe("COFFEE runs to Mon; after that, CLEVER alone.");
    expect(changeReachNote({ ...JOINED, reach: { CLEVER: "2026-10-26", COFFEE: "2026-10-26" } }, TODAY)).toBeNull();
    expect(changeReachNote(LOW, TODAY)).toBeNull();
  });

  it("says ELF alone with its own name, and the low-water caveat in full", () => {
    expect(changeSourceLine(LOW, TODAY)).toBe("ELF: falls to about 40% of today's flow by Sun, "
      + "still falling on the last day shown.");
    expect(CHANGE_LOW_WATER).toBe("ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.");
  });
});

// (T1039) the one rule for which runs the app offers: a finite middle value in the chart's quantity; age plays no part
describe("runOffered", () => {
  it("offers a run in a quantity only when its series has a finite middle value in it", () => {
    const flowOnly = { mid: [null, 3], level_mid: [null, null] }, both = { mid: [3], level_mid: [1.2] };
    expect([runOffered(flowOnly, "discharge"), runOffered(flowOnly, "level")]).toEqual([true, false]);
    expect([runOffered(both, "discharge"), runOffered(both, "level")]).toEqual([true, true]);
    expect([runOffered({ mid: [Number.NaN, null] }, "discharge"), runOffered(null, "discharge"), runOffered({}, "level")]).toEqual([false, false, false]);
  });
});

it("(T1956) a forecast of an earlier day names that day in every form", () => {
  expect([comparedDay("2026-12-25", "2026-12-26"), comparedDay("2026-12-25", "2026-12-25"), comparedDay(null), comparedDay("2026-12-25")])
    .toEqual(["on 25 Dec", null, null, "on 25 Dec"]);
  expect([150, 3, 1.4, 1, 0.5884, 0.02].map((r) => ratioWords(r, "on 25 Dec"))).toEqual([
    "more than 100 times the flow on 25 Dec", "about 3× the flow on 25 Dec", "about 40% more than the flow on 25 Dec", "about the flow on 25 Dec",
    "about 60% of the flow on 25 Dec", "almost none of the flow on 25 Dec"]);
  expect([changeDotLabel(0.3, false, "on 25 Dec"), changeDotLabel(0.3)]).toEqual(["0.3× 25 Dec", "0.3× today"]);
  expect(changeReads(3, "on 25 Dec")).toBe("Expects about 3× the flow on 25 Dec at its highest.");
  expect([forecastDoubt({ far: true }, "on 25 Dec"), forecastDoubt({ far: true }), forecastDoubt({ apart: true }, "on 25 Dec")]).toEqual([
    "The app is not sure of this forecast. It starts far from the reading on 25 Dec.", "The app is not sure of this forecast. It starts far from today's reading.",
    "The app is not sure of this forecast."]);
  expect(changeExplainer(false, "on 25 Dec")).toBe("For each gauge, the app finds the biggest rise or fall in its forecast. The app compares each day with that gauge's "
    + "forecast for 25 Dec. The number for this spot combines the gauges, like every estimate here. The gauges may peak on different days.");
});
