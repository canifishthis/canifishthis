/**
 * (T1923, owner 2026-12-24: "I like the also called but ideally in same line? Unless we can avoid making header any bigger")
 * A WATER'S OTHER NAMES: the words beside its name and in the list a tap opens, and which of three looks fits without the
 * header growing. The names are the release's reviewed list (`other_name`, pipeline `bundle.other_names`), never raw aliases.
 */

import { RULE_BOOK } from "./sourceNames";

/** the records that may say a name, in the order they are said (pipeline `other_names.SOURCES`) */
export const OTHER_NAME_SOURCES = ["regulation", "stocking", "lake_survey", "dfo", "bathymetry"] as const;
export type OtherNameSource = (typeof OTHER_NAME_SOURCES)[number];

/** Another name of a water, the records that say it, and the addresses of B.C.'s depth chart and lake survey report that print it. */
export interface OtherName {
  name: string;
  sources: readonly OtherNameSource[];
  chart: string | null;
  survey: string | null;
}

export const OTHER_NAMES_WORDS = {
  /** beside the water's name; `spoken`: the same said aloud, with what a tap does */
  also: (name: string) => `Also called ${name}`,
  spoken: (name: string) => `Also called ${name}. Open the list of other names`,
  title: (water: string) => `Other names of ${water}`,
  openChart: "Open the depth chart (PDF)",
  openSurvey: "Open the lake survey (PDF)",
  from: {
    regulation: `in the ${RULE_BOOK}`,
    stocking: "in the fish stocking records",
    lake_survey: "in the B.C. lake survey",
    dfo: "in the federal salmon rules",
    bathymetry: "on the B.C. government’s depth chart",
  } satisfies Record<OtherNameSource, string>,
} as const;

/** Where a name is written: "In the B.C. Synopsis, in the fish stocking records and on the B.C. government’s depth chart". */
export function otherNameFrom(sources: readonly OtherNameSource[]): string {
  const said = sources.map((s) => OTHER_NAMES_WORDS.from[s]);
  const line = said.length < 2 ? said.join("") : `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]!}`;
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** What is drawn beside the name: the words with the arrow, the arrow alone, or nothing. */
export type AlsoLook = "words" | "arrow" | "none";
/** the space between the name and the words, the arrow alone with its space, and how much the words' box overlaps the lines above and below it */
export const ALSO_LAYOUT = { gap: 12, arrow: 28, overlap: 8 } as const;

/**
 * Which look keeps the header's height, from the sizes the screen drew with the words (sizes only, never positions: the web
 * reports a box that changed its size, not one that moved). Words: beside the name, or under a one-line name with nothing else
 * under it, in the height the row holds anyway. Else the arrow, unless its width would push a one-line name onto a second line.
 */
export function alsoLook(m: { width: number; nameWidth: number; nameHeight: number; nameLine: number; alsoWidth: number; alsoHeight: number;
                              room: number; linesUnder: boolean }): AlsoLook {
  if (m.nameHeight > m.nameLine * 1.5) return "arrow";
  if (m.nameWidth + ALSO_LAYOUT.gap + m.alsoWidth <= m.width + 0.5) return "words";
  if (!m.linesUnder && m.nameHeight + m.alsoHeight - ALSO_LAYOUT.overlap <= m.room + 0.5) return "words";
  return m.nameWidth + ALSO_LAYOUT.arrow <= m.width ? "arrow" : "none";
}
