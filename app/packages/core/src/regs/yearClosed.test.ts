/** (T2125) A YEAR BAR'S CLOSED DATES IN WORDS, from the bar's own runs: every closed stretch, first and last day included. */
import { describe, expect, it } from "vitest";
import { yearClosed } from "./strip";

const runs = (...r: [number, boolean][]) => r.map(([days, closed]) => ({ days, closed }));

describe("yearClosed", () => {
  it("one stretch, two at both ends of the year, and two runs of one stretch joined", () => {
    expect([
      yearClosed(runs([151, false], [30, true], [184, false])),
      yearClosed(runs([120, true], [184, false], [61, true])),
      yearClosed(runs([31, false], [27, true], [1, true], [306, false])),
      yearClosed(runs([31, false], [1, true], [333, false])),
    ]).toEqual(["Closed Jun 1–30", "Closed Jan 1–Apr 30, Nov 1–Dec 31", "Closed Feb 1–28", "Closed Feb 1"]);
  });
  it("nothing on a year with no closed day, a year closed whole, or runs that are not the book's 365 days", () => {
    expect([yearClosed(runs([365, false])), yearClosed(runs([365, true])), yearClosed(runs([200, true], [165, true])), yearClosed(runs([100, false], [30, true])), yearClosed([])])
      .toEqual([null, null, null, null, null]);
  });
});
