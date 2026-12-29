/**
 * A WATER'S VIEWS (P13 route, owner 2026-10-21): one water latched, three ways to look at it, in ONE order that the
 * header's view strip draws left to right and the sideways swipe walks — so a finger moving left always brings in the
 * view written to the right of the one on screen.
 *
 *   Rules · Conditions · Facts · Map   (T1401 owner 2026-12-04: Info is now called Facts; T1189, owner 2026-11-28: was Regulations · Conditions · Map; `info` holds a water's runs)
 *
 * The order is the owner's ("a sideways swipe moves between a water's views: Regs <-> Conditions <-> Map",
 * G1-gestures.md 2026-10-21). APP-PREP §0 drew the header's two actions as "[Map] [Conditions here]"; with the views
 * now one strip the swipe's order wins, and the strip is drawn in it, so the two can never disagree.
 *
 * Words for them live here (no hand-written labels in a component, AGENTS rule 23).
 */
import type { SwipeStep } from "./gestures";

export const WATER_VIEWS = ["regs", "conditions", "info", "map"] as const;
export type WaterView = (typeof WATER_VIEWS)[number];

/** Each view's name, as the strip prints it and a screen reader says it. */
export const WATER_VIEW_LABEL: { readonly [V in WaterView]: string } = {
  regs: "Rules",
  conditions: "Conditions",
  info: "Facts",
  map: "Map",
};

/**
 * (T1203, owner 2026-11-26: "regulations could become regs or rules") The strip's SHORT names, drawn only when the full words do
 * not fit the row at the reader's text size (measured, `Faces.tsx` `ViewTabs`); a screen reader always says the full name.
 * T1189: "Rules" is the full word now, so the one word with a shorter form is Conditions. PROPOSAL: "Cond." (the owner has not
 * ruled the short word; the tab bar and a screen reader keep "Conditions").
 */
export const WATER_VIEW_SHORT: { readonly [V in WaterView]: string } = {
  regs: "Rules",
  conditions: "Cond.",
  info: "Facts",
  map: "Map",
};

/**
 * (T1342, owner 2026-12-01 "A: Grey, still opens") WHETHER A GAUGE FITS THIS WATER, as the strip needs it: "none" only where it
 * is KNOWN that no gauge may speak for the water; "unknown" while the fact loads or failed (rule 32: not asked is not none).
 */
export type ConditionsFit = "unknown" | "fits" | "none";

/** What a screen reader says for the Conditions tab on a water no gauge fits (the tab still opens). */
export const CONDITIONS_NO_GAUGE_NAME = `${WATER_VIEW_LABEL.conditions}, no gauge data`;

/** One tab as the strip draws it: its screen-reader name, and whether it is drawn grey (still pressable). */
export function viewTab(v: WaterView, fit: ConditionsFit): { name: string; grey: boolean } {
  const grey = v === "conditions" && fit === "none";
  return { name: grey ? CONDITIONS_NO_GAUGE_NAME : WATER_VIEW_LABEL[v], grey };
}

/** The strip's own name for a screen reader. */
export const WATER_VIEWS_LABEL = "Views of this water";

/**
 * LEAVING A WATER (owner 2026-10-22 late, "back must leave a water"): the header's ‹ steps out ONE layer — to the water
 * this one was opened from inside, or for the first water to the tab it was opened from — and its × leaves every water at
 * once for that tab. (T2101, owner 2026-12-28, ui-find-12 "A: Back") the ‹ says "Back", never the tab's name: "Rules" stood right
 * above the water's own open tab "Rules". `fromTab` is the tab's own name as the bottom bar prints it, said by the × alone.
 */
export const WATER_BACK = "Back";
/** (T405) The ‹'s name for a screen reader: "Back", or "Back to Search" when it shows where it goes (WCAG 2.5.3: the name holds the visible word). */
export const waterBackName = (shown: string): string => (shown === WATER_BACK ? WATER_BACK : `${WATER_BACK} to ${shown}`);
/**
 * Where the first water's ‹ and × go when search is still open under it (a map tap beside the results — a water
 * opened FROM a result consumed the search, so its ‹ says "Back").
 */
export const WATER_BACK_TO_SEARCH = "Search";
export function waterExit(depth: number, fromTab: string, overSearch = false): { back: string; close: string } {
  const to = overSearch ? WATER_BACK_TO_SEARCH : fromTab;
  return { back: depth === 1 && overSearch ? to : WATER_BACK, close: `Close, back to ${to}` };
}

/** (T180) The water screen's own lines: while it loads, and no release open. */
export const WATER_SCREEN_WORDS = {
  loading: "Loading this water",
  noRelease: "no data release is open",
  /** (T369 D8) a new release applied with this water open: carried to the same place in it */
  updating: "Updating this water to the new data",
} as const;

/**
 * (T2096, owner 2026-12-28 "A: words on top, two buttons") A WATER THE APP DOES NOT HAVE (a link to one that is gone): the page's title, the
 * line under it, its two buttons, and the line a phone adds while newer data waits (`newDataWaiting`).
 */
export const WATER_GONE_WORDS = {
  title: "The app does not have this water",
  body: "Search for its name, or look for it on the map.",
  waiting: "New data is waiting. It may have this water.",
  search: "Search",
  map: "Map",
} as const;

/** The one labelled way from a Conditions reach to its water's rules (and its screen-reader hint). */
export const TO_REGULATIONS = { label: "Regulations", hint: "The fishing regulations for this water" } as const;

/**
 * The view a swipe lands on, or null at either end (no wrap). "next" is the view to the right in `WATER_VIEWS`.
 * `within` narrows the views on offer (a Conditions reach opened from the Conditions tab offers Regulations and
 * Conditions only): the step is taken in that list, still in the one order.
 */
export function stepView(at: WaterView, dir: SwipeStep,
                         within: readonly WaterView[] = WATER_VIEWS): WaterView | null {
  const views = WATER_VIEWS.filter((v) => within.includes(v));
  const i = views.indexOf(at);
  if (i < 0) return null;
  const to = dir === "next" ? i + 1 : i - 1;
  return to >= 0 && to < views.length ? views[to]! : null;
}
