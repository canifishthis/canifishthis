/**
 * (T1820, owner 2026-12-22) WHAT IS SAID ABOUT DFO'S CLOSURES: nothing while they are fresh (also offline) or on their way, "not checked"
 * with no list, the day of the last check past the one limit (`STALE_AFTER.dfo`).
 */
import { describe, expect, it } from "vitest";
import { DFO_GAP_WORDS, dfoGap, dfoGapMap, dfoGapOfMap, dfoGapPage, dfoReadAt } from "./dfoClosures";
import type { SalmonFacts } from "./salmon";
import { feedReadAt, pickSalmon, salmonFeedLine, type SalmonFeed } from "./salmonFeed";
import { STALE_AFTER } from "./staleness";

const NOW = Date.parse("2026-12-22T20:00:00Z"), ago = (ms: number) => new Date(NOW - ms).toISOString();
const LIMIT = STALE_AFTER.dfo.ms;

describe("(T1820) dfoGap", () => {
  it("fresh up to the limit and while the answer is on its way: nothing; past it: old, with its day; no list or a lost file: missing", () => {
    const old = ago(LIMIT + 60_000);
    expect([ago(0), ago(LIMIT), old, null, undefined].map((readAt) => dfoGap({ missing: false, readAt, now: NOW })))
      .toEqual([null, null, { kind: "old", at: old }, { kind: "missing" }, null]);
    expect(dfoGap({ missing: true, readAt: ago(0), now: NOW })).toEqual({ kind: "missing" });
  });
  it("the words, whole, by B.C.'s day", () => {
    const old = { kind: "old", at: "2026-12-20T05:00:00Z" } as const, missing = { kind: "missing" } as const;   // 9 PM on Dec 19 in B.C.
    expect([dfoGapPage(missing), dfoGapPage(old)]).toEqual([
      { head: "DFO closures not checked", note: "DFO may have closed this water. The app will check again soon." },
      { head: "DFO closures last checked Dec 19", note: "DFO may have closed this water. The app will check again soon." }]);
    expect([dfoGapMap(missing), dfoGapMap(old), DFO_GAP_WORDS.map.gear]).toEqual([
      "DFO closures did not load. A closed river may look open. The app will try again soon.",
      "DFO closures last checked Dec 19. A river closed after that may look open.",
      "Bait ban and fly-only marks did not load. The app will try again soon."]);
  });
});

describe("(T1820) when DFO was last read", () => {
  const facts = (asof: string | null): SalmonFacts => ({
    handles: "0", chains: 1, chainOf: () => 0,
    payload: { format: "salmon/4", credit: "", default: 0, verdicts: [{ s: "closed", t: "x", d: 1 }], gears: [], unmapped: [],
               regions: { "3": { name: "Thompson", asof, url: "u", shared: [], sizes: [] }, "5b": { name: "Chilcotin", asof, url: "u", shared: [], sizes: [] } },
               chains: [{ r: ["3"], w: "", l: [], sp: [[0, -1], [0, -1], [0, -1], [0, -1], [0, -1]], g: [0, -1], m: [0, 3] }] },
  }) as unknown as SalmonFacts;
  const feed = (at: string, checked: Record<string, string>): SalmonFeed => ({ format: "dfo-feed/3", at, verdicts: [{ s: "closed", t: "x", d: 1 }], gears: [], locs: {},
    regions: Object.fromEntries(Object.entries(checked).map(([k, c]) => [k, { name: k, url: "u", asof: null, checked: c, stale: false, held: null }])) }) as unknown as SalmonFeed;

  it("a loader with no feed says nothing; a device that never read one: null; a release newer than the capture: its newest page's day", () => {
    expect(dfoReadAt(facts("2026-12-21"), [1])).toBeUndefined();
    expect(dfoReadAt(pickSalmon(facts("2026-12-21"), null), [1])).toBeNull();
    const read = dfoReadAt(pickSalmon(facts("2026-12-22"), feed("2026-12-21T06:00:00Z", {})), [1]);
    expect([read, dfoGap({ missing: false, readAt: read, now: NOW })]).toEqual(["2026-12-22T12:00:00Z", null]);
  });
  it("one region's page failing for days: its waters say so, the others do not, and the map names the region", () => {
    const f = pickSalmon(facts("2026-12-01"), feed(ago(0), { "3": ago(0), "5b": "2026-12-19T20:00:00Z" }));
    expect(dfoGap({ missing: false, readAt: dfoReadAt(f, [1]), now: NOW })).toBeNull();
    const gap = dfoGapOfMap(f, false, NOW)!;
    expect(dfoGapMap(gap)).toBe("DFO closures in Region 5B last checked Dec 19. A river closed there after that may look open.");
    // (T2122) up to three regions are named; more are said as all of B.C.
    const said = (regions: string[]) => dfoGapMap({ kind: "old", at: "2026-12-19T20:00:00Z", regions });
    expect([said(["1", "2", "5b"]), said(["1", "2", "3", "5b"])]).toEqual([
      "DFO closures in Region 1, 2, 5B last checked Dec 19. A river closed there after that may look open.",
      "DFO closures last checked Dec 19. A river closed after that may look open."]);
    expect([dfoGapOfMap(f, true, NOW), dfoGapOfMap(null, false, NOW)]).toEqual([{ kind: "missing" }, null]);
  });
  it("(T2083) a page that opens every day but cannot be used: the warnings count from the last page really used; an older feed's `checked` still answers", () => {
    const today = feed(ago(0), { "3": ago(0), "5b": ago(0) });
    const held = (used: object) => pickSalmon(facts("2026-12-01"),
      { ...today, regions: { ...today.regions, "3": { ...today.regions["3"]!, held: "location count moved 22 -> 1", ...used } } });
    const f = held({ used: "2026-12-19T20:00:00Z" });
    const box = dfoGap({ missing: false, readAt: dfoReadAt(f, [1]), now: NOW })!;
    expect(dfoGapPage(box).head).toBe("DFO closures last checked Dec 19");
    expect(dfoGapMap(dfoGapOfMap(f, false, NOW)!)).toBe("DFO closures in Region 3 last checked Dec 19. A river closed there after that may look open.");
    expect(salmonFeedLine(f, ["3"])).toBe("Checked with DFO Dec 19, 2026, 1:00 pm PT (Region 3 could not be read; its earlier rules shown)");
    expect([dfoGapOfMap(held({ used: ago(0) }), false, NOW), dfoGapOfMap(held({}), false, NOW)]).toEqual([null, null]);
  });
  it("(T2083) More's one line: the oldest region's last good read; the run's own time while every region was read in it", () => {
    const today = feed(ago(0), { "3": ago(0), "5b": ago(0) });
    const old = { ...today, regions: { ...today.regions, "5b": { ...today.regions["5b"]!, used: "2026-12-19T20:00:00Z" } } } as SalmonFeed;
    expect([feedReadAt(today), feedReadAt(old), feedReadAt(feed(ago(0), { "3": ago(0), "5b": "2026-12-18T20:00:00Z" }))])
      .toEqual([ago(0), "2026-12-19T20:00:00.000Z", "2026-12-18T20:00:00.000Z"]);
  });
});
