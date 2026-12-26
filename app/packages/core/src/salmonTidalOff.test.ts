/**
 * (T1671, owner's yes 2026-12-22 on "On all other days, give no answer for this tidal part and keep the words 'Check DFO's
 * page'") A DFO PLACE IN TIDAL WATER says "closed" only on the days a DFO row closes it: the Nanaimo River below Cedar Bridge
 * read "Closed to salmon fishing" all year, and DFO closes it from July 15 to October 25.
 */
import { describe, expect, it } from "vitest";
import { salmonCard, salmonDayIndex, type SalmonFacts } from "./salmon";

const on = (m: number, d: number) => new Date(2026, m - 1, d, 12);
const V = [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "No fishing" }];
/** closed by its own row from Jul 15 to Oct 25, else "not opened": the live feed's composition of it */
const dated = [0, 0, salmonDayIndex(on(7, 15)), 1, salmonDayIndex(on(10, 26)), 0], never = [0, 0];
const facts = (k: "tidal" | "unplaced", sp: readonly (readonly number[])[]): SalmonFacts => ({
  handles: "", chains: 1, chainOf: () => 0,
  payload: { format: "salmon/1", credit: "DFO", default: 0, regions: {}, verdicts: V, gears: [], unmapped: [],
             chains: [{ r: [], w: "", l: [], sp: [never, never, never, never, never], g: [0, -1], m: [0, 3] }],
             off: { nan: { k, w: "Nanaimo River — below Cedar Bridge", items: ["gnis:1"], r: "1" } },
             offFeed: { nan: { sp, g: [0, -1], m: [0, 3] } } },
} as unknown as SalmonFacts);
const line = (f: SalmonFacts, day: Date) => salmonCard(f, { sids: [1], item: "gnis:1" }, day).waterRules;

describe("a DFO place in tidal water", () => {
  const all = facts("tidal", [dated, dated, dated, dated, dated]);
  it("closed on the days DFO closes it, first and last included", () => {
    const closed = ["DFO also lists Nanaimo River — below Cedar Bridge (in tidal water, not on this map): Closed to salmon fishing. Check DFO's page."];
    expect([line(all, on(7, 15)), line(all, on(10, 25))]).toEqual([closed, closed]);
  });
  // MUTATION: say the feed's "not opened" default there too -> "Closed to salmon fishing" on December 22
  it("no answer on any other day: check DFO's page", () => {
    const none = ["DFO also lists Nanaimo River — below Cedar Bridge (in tidal water, not on this map). Check DFO's page."];
    expect([line(all, on(7, 14)), line(all, on(10, 26)), line(all, on(12, 22))]).toEqual([none, none, none]);
  });
  it("a row for one fish speaks for that fish alone", () => {
    expect(line(facts("tidal", [dated, never, never, never, never]), on(8, 1)))
      .toEqual(["DFO also lists Nanaimo River — below Cedar Bridge (in tidal water, not on this map): Chinook closed. Check DFO's page."]);
  });
  it("a fresh water place keeps the ruling: closed unless DFO opens it", () => {
    expect(line(facts("unplaced", [dated, dated, dated, dated, dated]), on(12, 22)))
      .toEqual(["DFO also lists Nanaimo River — below Cedar Bridge (not on the map yet): Closed to salmon fishing. Check DFO's page."]);
  });
});
