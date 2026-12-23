/**
 * (T1820, owner 2026-12-22) WHAT IS SAID ABOUT DFO'S CLOSURES: nothing while they are fresh (also offline) or on their way, "not checked"
 * with no list, the day of the last check past the one limit (`STALE_AFTER.dfo`). The words are proposals until the owner picks.
 */
import { describe, expect, it } from "vitest";
import { DFO_GAP_WORDS, dfoGap, dfoGapMap, dfoGapPage } from "./dfoClosures";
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
