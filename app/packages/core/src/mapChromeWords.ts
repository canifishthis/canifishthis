/**
 * (T1497, T1483) THE MAP CHROME'S WORDS the 0.12.1 picks added, whole (rule 33: a test pins each finished string). The credits'
 * folded "i" is drawn (a dot over a stem), so it prints no letter; these are what a reader hears and what the confirm sheet says.
 * Plain words for a reader with English as a second language (owner 2026-11-30).
 */
export const MAP_CHROME_WORDS = {
  /** (T1497, T1504) the folded credits button, named aloud: a press shows the credits again */
  creditsFold: "Show the map credits",
  /** (T1483, owner 2026-12-10 "A: sheet") the ask before the Map tab leaves for another stream */
  confirmTitle: (name: string) => `Go to ${name}?`,
  confirmBody: "You will leave this water's map.",
  go: "Go",
  stay: "Stay",
  /** the button's aloud name: the place it goes to */
  goTo: (name: string) => `Go to ${name}`,
  /** (T1483) the place under the name in the top bar when a water has parts: "From A to B" */
  placeFrom: (from: string, to: string) => `From ${from} to ${to}`,
} as const;

/** (T1658, proposal) a dam, bridge or other place picked in search that its water's map could not be opened at: said over the
 *  whole water, so no stretch reads as the answer for the place. "unread": it could not be read, not "it is not there" */
export const PLACE_MISSED_WORDS = {
  gone: "The place you picked was not found on the map, so the whole water is shown. Pick your part from the list.",
  unread: "The place you picked could not be loaded (no connection?), so the whole water is shown. Pick your part from the list.",
} as const;

/** (T1483) a part's place for the top bar: "A → B" reads "From A to B"; a part named another way is said as it is */
export const placeLine = (shown: string): string => {
  const [a, b, ...rest] = shown.split(" → ");
  return a !== undefined && b !== undefined && rest.length === 0 ? MAP_CHROME_WORDS.placeFrom(a, b) : shown;
};

/** the credits fold after this long without a press (ms): OpenStreetMap's own rule allows "automatically after five seconds" (T1504) */
export const CREDITS_FOLD_MS = 5000;
/** the Key button prints its word only from this window width up (px); below it the bars stand alone (T1498, owner 2026-12-10) */
export const KEY_WORD_MIN_WIDTH = 360;
