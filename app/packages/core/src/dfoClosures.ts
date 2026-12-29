/**
 * (T1820) WHAT IS SAID WHEN DFO'S CLOSURES ARE NOT KNOWN, OR OLD. DFO can close a river to all fishing any day ("Finfish closure"), and
 * the page and the map read those closures from the DFO feed. Two things are said, each in one place: the closures were not checked
 * (nothing read), and they were last checked too long ago. Fresh data is never warned about, also not offline (owner 2026-12-22: "if you
 * are offline with fresh data we dont want the notice"). THE ONE TIME LIMIT is `STALE_AFTER.dfo`, the same as the in-season feed's.
 */
import { MONTHS } from "./calendar.generated";
import { bcFields } from "./day";
import type { SalmonFacts } from "./salmon";
import { releaseReadAt, salmonFeedOf, salmonReadAt } from "./salmonFeed";
import { byCadence } from "./staleness";

/** Not known: no list could be read. Old: the list is from `at`, longer ago than the limit. */
export type DfoGap = { readonly kind: "missing" } | { readonly kind: "old"; readonly at: string; /** (the map) only these regions are old; absent: all of it */ readonly regions?: readonly string[] };

export const DFO_GAP_WORDS = {
  /** a water page's box: its head, then its line */
  page: {
    missing: "DFO closures not checked",
    old: (day: string) => `DFO closures last checked ${day}`,
    note: "DFO may have closed this water. The app will check again soon.",
    /** (a line of the box) the salmon rules did not load either */
    salmon: "The salmon rules did not load.",
  },
  /** the map's bar */
  map: {
    missing: "DFO closures did not load. A closed river may look open. The app will try again soon.",
    old: (day: string) => `DFO closures last checked ${day}. A river closed after that may look open.`,
    oldIn: (regions: string, day: string) => `DFO closures in Region ${regions} last checked ${day}. A river closed there after that may look open.`,
    gear: "Bait ban and fly-only marks did not load. The app will try again soon.",
  },
} as const;

/**
 * When DFO was last read for these sections' regions: the live feed's own time, or that of a release newer than it. Null: no feed was
 * ever read on this device. Undefined: these facts have no feed to read (a website page built in Node), so nothing is said about it.
 */
export function dfoReadAt(f: SalmonFacts, sids: readonly number[]): string | null | undefined {
  const live = salmonFeedOf(f);
  return live ? salmonReadAt(live, dfoRegionsOf(f, sids)) : releaseReadAt(f);
}

/** The DFO regions these sections' rules come from. */
export const dfoRegionsOf = (f: SalmonFacts, sids: readonly number[]): readonly string[] =>
  [...new Set(sids.flatMap((s) => f.payload.chains[f.chainOf(s)]!.r))];

/** The gap to say, or null. `readAt`: `dfoReadAt`; undefined: the answer is still on its way, so nothing is said yet. */
export function dfoGap(i: { missing: boolean; readAt: string | null | undefined; now: number }): DfoGap | null {
  if (i.missing || i.readAt === null) return { kind: "missing" };
  if (i.readAt === undefined) return null;
  return byCadence("dfo", i.now - Date.parse(i.readAt)) === "fresh" ? null : { kind: "old", at: i.readAt };
}

/**
 * The gap of the whole map: DFO's page of one region can fail for days while the others are read, so each region is asked, and the line
 * names the old ones. `f`: null while the answer is on its way.
 */
export function dfoGapOfMap(f: SalmonFacts | null, missing: boolean, now: number): DfoGap | null {
  const live = f && salmonFeedOf(f);
  const all = dfoGap({ missing, readAt: live ? live.at : f ? releaseReadAt(f) : undefined, now });
  if (all || !live) return all;
  const old = Object.keys(f.payload.regions).sort().map((r) => ({ r, at: salmonReadAt(live, [r]) })).filter((x) => dfoGap({ missing: false, readAt: x.at, now }));
  return old.length ? { kind: "old", at: old.map((x) => x.at).sort()[0]!, regions: old.map((x) => x.r) } : null;
}

/** The day a list was read, by B.C.'s clock: "Dec 19". */
export const checkedDayOf = (at: string): string => { const b = bcFields(Date.parse(at)); return `${MONTHS[b.month - 1]} ${b.day}`; };

export const dfoGapPage = (g: DfoGap): { readonly head: string; readonly note: string } =>
  ({ head: g.kind === "old" ? DFO_GAP_WORDS.page.old(checkedDayOf(g.at)) : DFO_GAP_WORDS.page.missing, note: DFO_GAP_WORDS.page.note });

/** (T2122, the owner's yes to ui-g-tidy 2026-12-28) the most regions the line names; more, it is said of all of B.C. */
const NAMED_REGIONS = 3;

export const dfoGapMap = (g: DfoGap): string => (g.kind === "old" ? (g.regions && g.regions.length <= NAMED_REGIONS ? DFO_GAP_WORDS.map.oldIn(g.regions.map((r) => r.toUpperCase()).join(", "), checkedDayOf(g.at)) : DFO_GAP_WORDS.map.old(checkedDayOf(g.at))) : DFO_GAP_WORDS.map.missing);
