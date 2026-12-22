/**
 * AN IN-SEASON CLOSURE STOPS SHOWING THE DAY AFTER IT ENDS, asked through `joinInSeason` (what the app draws): the two
 * ranges whose end could be read as no end, or as a year late.
 * MUTATION (`inSeasonDating`): `td < fd` -> `td <= fd` (a one-day closure is undated: shown for good) turns the first test
 * red; `tm < fm` -> `tm <= fm` (a range inside one month ends a year on) turns the second red.
 */
import { describe, expect, it } from "vitest";
import { joinInSeason, type InSeasonFeed } from "./inseason";

type Window = readonly [fromMonth: number, fromDay: number, toMonth: number, toDay: number];
const feed = (from: string, [fm, fd, tm, td]: Window): InSeasonFeed => ({
  format: "inseason-feed/1", fetchedAt: "x", source: "s", removed: [],
  rows: [{ id: "n", region: "1", water: "Test River", effective: "", from, to: null, change: "No fishing.",
           parsed: { kinds: ["closure"], window: { from_month: fm, from_day: fd, to_month: tm, to_day: td } } }],
}) as unknown as InSeasonFeed;
const phases = (f: InSeasonFeed, days: readonly string[]) =>
  days.map((day) => { const j = joinInSeason(f, null, day); return j.unmatched[0]?.phase ?? (j.ended.length ? "ended" : null); });

describe("a dated in-season closure ends on its last day", () => {
  it("a closure of one day is in force that day only", () => {
    expect(phases(feed("2026-08-03", [8, 3, 8, 3]), ["2026-08-02", "2026-08-03", "2026-08-04", "2026-09-20"]))
      .toEqual(["upcoming", "in force", "ended", "ended"]);
  });
  it("a closure inside one month ends that month, not a year later", () => {
    expect(phases(feed("2026-08-05", [8, 5, 8, 20]), ["2026-08-05", "2026-08-20", "2026-08-21", "2027-03-01"]))
      .toEqual(["in force", "in force", "ended", "ended"]);
  });
  it("a closure over the new year ends the next year", () => {
    expect(phases(feed("2026-12-01", [12, 1, 2, 28]), ["2026-12-01", "2027-02-28", "2027-03-01"]))
      .toEqual(["in force", "in force", "ended"]);
  });
});
