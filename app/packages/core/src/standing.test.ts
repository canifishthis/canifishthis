/**
 * (T583, T598) The standing's words, whole: one percentile said in each named form, by one module. A reader comparing the
 * card, a donor's row, the map dot and the public page's headline meets the same band and the same rank, in days out of 10.
 */
import { describe, expect, it } from "vitest";
import { standing } from "./flow";
import { levelApartLine,
  bandWord, daysInTen, daysNear, daysRange, daysShort, figure, figureIn, inTen, levelChip, levelName, placeChip, placeSaid,
  standingHeadline, standingLong, standingReads, standingShort,
} from "./standing";

describe("one standing, every form", () => {
  const p = 0.2;
  it("says a low rank in the card's family", () => {
    expect(bandWord(standing(p))).toBe("Lower than normal");
    expect(standingHeadline(standing(p))).toBe("Lower than normal for the time of year");
    expect(standingShort(p)).toBe("Lower than normal · less water than on 8 of 10 days");
    expect(standingLong(p)).toBe("Lower than normal · less water than on 8 of 10 days at this time of year");
    expect(standingReads(p)).toBe("Reads lower than normal · less water than on 8 of 10 days.");
    expect(daysInTen(p)).toBe("less water than on 8 of 10 days");
    expect(daysShort(p)).toBe("less than 8 of 10 days");
    expect(daysNear(p)).toBe("with less water than on about 8 of 10 days");
  });
  it("says every band", () => {
    expect([0.1, 0.2, 0.5, 0.8, 0.9].map((x) => standingShort(x))).toEqual([
      "Lower than normal · less water than on 9 of 10 days", "Lower than normal · less water than on 8 of 10 days", "Normal · less water than on 5 of 10 days",
      "Higher than normal · more water than on 8 of 10 days", "Far higher than normal · more water than on 9 of 10 days"]);
    expect(standingHeadline("no-record")).toBe("No record to compare against");
    expect(standingShort(null)).toBeNull();
    expect(standingLong(null)).toBe("There is a reading, but no past years to compare it with.");
  });
  it("rounds to the nearest tenth, half up, and the short form is the long one turned round", () => {
    const rows: [number, string, string][] = [
      [0.06, "less water than on 9 of 10 days", "less than 9 of 10 days"],
      [0.15, "less water than on 9 of 10 days", "less than 9 of 10 days"],
      [0.16, "less water than on 8 of 10 days", "less than 8 of 10 days"],
      [0.25, "less water than on 8 of 10 days", "less than 8 of 10 days"],
      [0.75, "more water than on 8 of 10 days", "more than 8 of 10 days"],
      [0.5, "less water than on 5 of 10 days", "less than 5 of 10 days"],
      [0.45, "less water than on 6 of 10 days", "less than 6 of 10 days"],
      [0.55, "more water than on 6 of 10 days", "more than 6 of 10 days"],
      [0.8, "more water than on 8 of 10 days", "more than 8 of 10 days"],
      [0.94, "more water than on 9 of 10 days", "more than 9 of 10 days"],
    ];
    for (const [x, long, short] of rows) expect([daysInTen(x), daysShort(x)], String(x)).toEqual([long, short]);
  });
  it("never says 10 of 10 days or 0 of 10 days: the ends say almost every day", () => {
    for (const x of [0, 0.004, 0.049, 0.05]) {
      expect(daysInTen(x)).toBe("less water than on almost every day on record");
      expect(daysShort(x)).toBe("less than almost all days");
    }
    for (const x of [0.95, 0.951, 0.99, 1]) {
      expect(daysInTen(x)).toBe("more water than on almost every day on record");
      expect(daysShort(x)).toBe("more than almost all days");
    }
    for (let i = 0; i <= 100; i++) {
      for (const s of [daysInTen(i / 100), daysShort(i / 100)]) expect(s).not.toMatch(/\b(?:10|0) of 10\b/);
    }
    expect(standingShort(0.004)).toBe("Far lower than normal · less water than on almost every day on record");
  });
  it("says a day's place, edges included", () => {
    expect(placeChip("below")).toBe("less than 9+ of 10 days");
    expect(placeChip("above")).toBe("more than 9+ of 10 days");
    expect(placeChip(0.63)).toBe("more than 6 of 10 days");
    expect(placeSaid("below")).toBe("less water than on at least 9 of 10 days at this time of year");
    expect(placeSaid("above")).toBe("more water than on at least 9 of 10 days at this time of year");
    expect(placeSaid(0.63)).toBe("more water than on 6 of 10 days at this time of year");
  });
  it("keeps the count out of ten for the estimate's sentence", () => {
    expect(inTen(0.2)).toBe("less water than on 8 of 10 days at this time of year");
    expect(inTen(0.01)).toBe("less water than on almost every day on record for this time of year");
    expect(inTen(0.99)).toBe("more water than on almost every day on record for this time of year");
  });
  it("says an interval and an alert level without a rank", () => {
    expect(daysRange(3, 27)).toBe("Less water than on 7 to 9 of 10 days");
    expect(daysRange(41, 44)).toBe("Less water than on 6 of 10 days");
    expect(daysRange(60, 80)).toBe("More water than on 6 to 8 of 10 days");
    expect(daysRange(1, 99)).toBe("Between less water than on 9 of 10 days and more water than on 9 of 10 days");
    expect([levelName(50), levelName(75), levelName(10)]).toEqual([
      "the middle level for this time of year", "the level that 8 of 10 days are under at this time of year", "the level that 9 of 10 days are over at this time of year"]);
    expect([levelChip(50), levelChip(25), levelChip(90)]).toEqual(["Middle", "less than 8 of 10 days", "more than 9 of 10 days"]);
  });
  it("rounds a figure to three figures, once", () => {
    expect([1234.5, 123.4, 12.34, 1.548, 0.3349].map(figure)).toEqual(["1235", "123", "12.3", "1.55", "0.33"]);
  });
});

// (T830, owner 2026-11-17 09:57) A WATER LEVEL IS WRITTEN TO TWO DECIMALS, everywhere; a flow keeps its three figures.
describe("figureIn", () => {
  it("writes a level to LEVEL_DECIMALS places (Python's record.LEVEL_DECIMALS), half up", () => {
    expect([1, 0.998, 0.85, 1.187, 0.335, 340.214, 0, -0.001, 12].map((v) => figureIn(v, "level")))
      .toEqual(["1.00", "1.00", "0.85", "1.19", "0.34", "340.21", "0.00", "0.00", "12.00"]);
  });
  it("leaves a flow (and anything not a level) as figure", () => {
    expect([25.7, 1234.5, 0.3349, 12].map((v) => figureIn(v, "discharge"))).toEqual(["25.7", "1235", "0.33", "12"]);
    expect(figureIn(1.5, "discharge")).toBe(figure(1.5));
  });
  it("(T2001) a creek that runs is never at 0: a flow under 0.01 has one figure", () => {
    expect([0.0004, 0.00047, 0.003, 0.0096, 0.01, 0.014, 0, -0.002, 1e-17].map((v) => figureIn(v, "discharge")))
      .toEqual(["0.0004", "0.0005", "0.003", "0.01", "0.01", "0.01", "0", "-0.002", "0"]);
  });
});

describe("(T1867) under Level, a gauge whose flow stands far from its level", () => {
  const DEC = "2026-12-24T09:40:00-08:00", JUL = "2026-07-24T09:40:00-07:00";
  it("is told so, with the ice from November to April only", () => {
    expect(levelApartLine({ discharge: 0.95, level: 0.05 }, DEC))
      .toBe("The flow at this gauge is far higher than normal. In winter, ice can lift the water, so the level is hard to compare.");
    expect(levelApartLine({ discharge: 0.95, level: 0.05 }, JUL)).toBe("The flow at this gauge is far higher than normal.");
    expect(levelApartLine({ discharge: 0.05, level: 0.72 }, null)).toBe("The flow at this gauge is far lower than normal.");
    expect(["2026-10-31T23:00:00-07:00", "2026-11-01T01:00:00-07:00", "2026-04-30T23:00:00-07:00", "2026-05-01T01:00:00-07:00"]
      .map((at) => /ice/.test(levelApartLine({ discharge: 0.95, level: 0.05 }, at)!))).toEqual([false, true, true, false]);
  });
  it("is not where the two stand less than half the scale apart, or one has no rank", () => {
    expect([levelApartLine({ discharge: 0.95, level: 0.46 }, DEC), levelApartLine({ discharge: 0.95 }, DEC), levelApartLine({ level: 0.05 }, DEC), levelApartLine(undefined, DEC)])
      .toEqual([null, null, null, null]);
    expect(levelApartLine({ discharge: 0.95, level: 0.44 }, DEC)).not.toBeNull();
  });
});
