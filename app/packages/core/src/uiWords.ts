/**
 * (T180) THE WORDS OF THE SHARED FURNITURE — the sheet every screen opens, the credits block, the loading fish — that
 * were typed in their components (T60's `KNOWN_COPY`). One table each, so no component types a word of its own.
 */

import { LICENCES } from "./sources.generated";

/** (T41 Q4) ONE close word for every sheet, and the scrim's name aloud. */
export const SHEET_WORDS = { done: "Done", close: "Close" } as const;

/** The credits block's default label (`Credits`). */
export const CREDITS_WORDS = { label: "Sources" } as const;

/** The loading fish's default name aloud (`FishSpinner`). */
export const SPINNER_WORDS = { loading: "Loading" } as const;

/** (T1739) A website water page before the app has loaded: it is checking for newer data, it could not, and the rules of a day it was not made for. */
export const STILL_PAGE_WORDS = { checking: "Checking for updates", failed: "Could not check for updates", today: "Checking today’s rules" } as const;


/**
 * (T244, owner 2026-10-29) THE SPLASH'S LINE: the short pun under the loading fish while the app opens. One line per
 * opening, picked by `splashLineFor` and never cycled while it is on screen — the same rule as the search placeholders
 * (`SEARCH_BAR.placeholders`, `./search`). Each is about waters and the rules and none promises fish.
 */
export const SPLASH_WORDS = {
  lines: [
    "Wading into the rules…",
    "Getting our lines straight…",
    "Reading between the lines…",
    "Hooked on the fine print…",
    "All going swimmingly…",
    "Casting about for the rules…",
  ],
} as const;

/** The splash line for one opening: `seed` (any number; the app passes a random one, a test a fixed one) picks it. */
export function splashLineFor(seed: number): string {
  const lines = SPLASH_WORDS.lines;
  const i = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % lines.length : 0;
  return lines[i]!;
}

/**
 * (T1435, owner 2026-12-06 "A printed line") THE MAP'S PRINTED CREDIT LINE on a Mapbox phone map: the words stand on the map
 * without a tap (Mapbox: text attribution on the map when the SDK's (i) is off; OpenStreetMap: legible, no tap needed), and a
 * tap on them opens the credits card. Satellite adds Maxar, which Mapbox asks for with its satellite imagery.
 */
export const MAP_CREDIT_LINE_WORDS = {
  streets: "© Mapbox © OpenStreetMap · Province of BC",
  satellite: "© Mapbox © OpenStreetMap © Maxar · Province of BC",
} as const;

/** The printed credit line's words for the ground drawn. */
export function mapCreditLine(satellite: boolean): string {
  return satellite ? MAP_CREDIT_LINE_WORDS.satellite : MAP_CREDIT_LINE_WORDS.streets;
}

/**
 * (T1464, owner 2026-12-07 pick C) THE WEB MAP'S PRINTED CREDIT WORDS: bare at the foot's right, in place of the "©" control. The
 * web draws no Mapbox tiles and no Mapbox logo, so these are the open data's own words (ODbL's) and the Province; Esri's
 * "Powered by Esri" badge stays beside them on satellite. A tap on them opens the credits card.
 */
export const WEB_CREDIT_LINE_WORDS = `${LICENCES.odbl.attribution} · Province of BC`;

/** (T1811, owner 2026-12-22) A water page's text in a search engine's results: who closed the water, and what a tap shows. */
export const SEARCH_RESULT_WORDS = {
  /** `by`: the local authority whose closure it is ("Vancouver Park Board"); null: the synopsis closes it */
  closed: (by: string | null): string => (by === null ? "Closed all year" : `Closed all year by the ${by}`),
  /** (T1985, owner 2026-12-25) a Youth/Disabled Accompanied Water (B.C. Synopsis p.4); `days`: when it is so for part of the year */
  closedToAdults: (days: readonly string[] | null): string => `Closed to most anglers 16 and over${days === null ? "" : ` ${days.join(", ")}`}`,
  /** after the book's days: a notice can move them between two releases of the page */
  inSeason: "See in-season changes in the app.",
  /** (T1812, owner 2026-12-23) part of the water is on land the public may not enter */
  someBarred: "Some parts have no public access.",
  /** (T1988, owner 2026-12-25) after the open days, when a part of the water is closed on some day of the year */
  someClosed: "Some parts are closed.",
  /** (T2118) after the open days, when on some day of the year fishing is closed at some hours and open at others */
  hoursClosed: "Closed at some hours.",
} as const;
