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

/** (T224) The water title's line under a name that is not the official one: where it came from. */
export const WATER_TITLE_WORDS = { nameSource: (source: string) => `Name from ${source}` } as const;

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
