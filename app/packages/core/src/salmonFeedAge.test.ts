/**
 * OLD DFO READS SAY THEY ARE OLD: the golden feed (`salmonFeed.golden.ts`, the pipeline's) with one region stale, held back,
 * or read earlier than the rest, and one place whose row could not be read.
 * MUTATION: `feedPayload` `r.stale || r.held` -> `false` (the stale region is not named); `salmonReadAt`
 * `!Number.isNaN(t) && t < oldest` -> `||` (the last region's time shows, not the oldest); `held` without its
 * `kept === "carried"` filter (a place with no earlier answer is said to show one).
 */
import { describe, expect, it } from "vitest";
import type { SalmonFacts } from "./salmon";
import { SALMON_FEED_GOLDEN } from "./salmonFeed.golden";
import { parseSalmonFeed, salmonFeedLine, withSalmonFeed, type SalmonFeed, type SalmonFeedRegion } from "./salmonFeed";

const release = (): SalmonFacts => ({ handles: "x", chains: SALMON_FEED_GOLDEN.release.chains.length, chainOf: () => 0, loaded: [],
  payload: SALMON_FEED_GOLDEN.release }) as unknown as SalmonFacts;
const golden = parseSalmonFeed(SALMON_FEED_GOLDEN.feed)!;
const [slug, own] = Object.entries(golden.regions)[0]!;
const RUN = "2026-10-27T18:00:00Z", OLDER = "2026-10-25T18:00:00Z";
/** the golden feed as a run at `RUN`, its first region changed by `o`, and more regions beside it */
const live = (o: Partial<SalmonFeedRegion>, more: Record<string, Partial<SalmonFeedRegion>> = {}) =>
  withSalmonFeed(release(), { ...golden, at: RUN, regions: Object.fromEntries(
    Object.entries({ [slug]: o, ...more }).map(([id, x]) => [id, { ...own, checked: RUN, stale: false, held: null, ...x }])) } as SalmonFeed);

describe("the card's 'Checked with DFO' line", () => {
  const FRESH = "Checked with DFO Oct 27, 2026, 11:00 am PT";
  const unread = `${FRESH} (Region ${slug.toUpperCase()} could not be read; its earlier rules shown)`;
  it("names a region that could not be read, or whose new page is held back", () => {
    expect([live({}), live({ stale: true }), live({ held: "shrunk" })].map((f) => salmonFeedLine(f))).toEqual([FRESH, unread, unread]);
  });
  it("a card on two regions says the older of their reads, whichever comes first", () => {
    const f = live({}, { "5a": { checked: OLDER }, "5b": { checked: "2026-10-26T18:00:00Z" } });
    expect([["5a", "5b"], ["5b", "5a"], ["5b"], ["5a"]].map((rs) => salmonFeedLine(f, rs))).toEqual(
      ["Oct 25", "Oct 25", "Oct 26", "Oct 25"].map((d) => `Checked with DFO ${d}, 2026, 11:00 am PT`));
  });
});

describe("a place whose DFO row could not be read", () => {
  it("is said to show its earlier answer only where it has one", () => {
    const [a, b] = Object.keys(golden.locs);
    const holds = [{ location_id: a!, kept: "carried" }, { location_id: b!, kept: "check" }] as unknown as SalmonFeedRegion["holds"];
    expect([live({ holds }).payload.held, live({}).payload.held]).toEqual([[a], undefined]);
  });
});
