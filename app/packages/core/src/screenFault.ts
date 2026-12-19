/**
 * (T1164) A SCREEN THAT COULD NOT BE DRAWN, in words. A fault while drawing one screen is shown on that screen (and
 * reported, `failure.ts`), never the end of the app; each screen says which it is. Whole sentences, one per screen,
 * so a test pins the line the reader sees.
 */
export const SCREEN_NAMES = ["map", "conditions", "runs", "spots", "more", "water", "spot", "newSpot", "app",
  "page", "sheet", "search", "key", "gauge"] as const;
export type ScreenName = (typeof SCREEN_NAMES)[number];

const LINES: Readonly<Record<ScreenName, string>> = {
  map: "The map hit a problem and could not be drawn.",
  conditions: "Conditions hit a problem and could not be drawn.",
  runs: "Runs hit a problem and could not be drawn.",
  spots: "Spots hit a problem and could not be drawn.",
  more: "More hit a problem and could not be drawn.",
  water: "This water hit a problem and could not be drawn.",
  spot: "This spot hit a problem and could not be drawn.",
  gauge: "This gauge hit a problem and could not be drawn.",
  newSpot: "Adding a spot hit a problem and could not be drawn.",
  // (T1164) a page opened from More (the menu's pages, the glossary), the sheets and cards drawn over a screen, the search bar and
  // its results, the map's key: each has its own boundary, so a fault there leaves the map and the tab bar working
  page: "This page hit a problem and could not be drawn.",
  sheet: "A panel hit a problem and could not be drawn.",
  search: "Search hit a problem and could not be drawn.",
  key: "The map key hit a problem and could not be drawn.",
  // the last resort: the shell's own chrome (bars, rail, sheets), the boot screen, or the app's top level
  app: "The app hit a problem and could not be drawn.",
};

/**
 * (T1164, owner 2026-12-17 "Yes we should") A FAULT CARRIES THE SCREEN THAT CAUGHT IT to its crash report (crash/3
 * `boundary`): the screen's boundary marks the error before it reports it, as `environmentError` marks one. A thrown value
 * that is not an object (a string), or a frozen one, cannot be marked: its report says no screen (null), never a guessed one.
 */
export function caughtBy<E>(e: E, screen: ScreenName): E {
  if (e && typeof e === "object" && Object.isExtensible(e)) Object.defineProperty(e, "caughtBy", { value: screen, enumerable: false, configurable: true });
  return e;
}

/** The screen whose boundary caught this error (`caughtBy`), or null. */
export function boundaryOf(e: unknown): ScreenName | null {
  const v = e && typeof e === "object" ? (e as { caughtBy?: unknown }).caughtBy : undefined;
  return typeof v === "string" && (SCREEN_NAMES as readonly string[]).includes(v) ? (v as ScreenName) : null;
}

/** What a screen says when it could not be drawn. */
export const screenFaultLine = (screen: ScreenName): string => LINES[screen];

/** The ways on from it: draw the screen again, go back to where the reader came from, or (a panel over a screen) close it. */
export const SCREEN_FAULT_ACTIONS = { retry: "Try again", back: "Go back", close: "Close" } as const;
