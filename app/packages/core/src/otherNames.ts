/**
 * (T1923, owner 2026-12-24: "I like the also called but ideally in same line? Unless we can avoid making header any bigger")
 * A WATER'S OTHER NAMES: the words beside its name and in the list a tap opens, and which of three looks fits without the
 * header growing. The names are the release's reviewed list (`other_name`, pipeline `bundle.other_names`), never raw aliases.
 */

/** the records that may say a name, in the order they are said (pipeline `other_names.SOURCES`) */
export const OTHER_NAME_SOURCES = ["regulation", "stocking", "lake_survey", "dfo", "bathymetry"] as const;
export type OtherNameSource = (typeof OTHER_NAME_SOURCES)[number];

/** Another name of a water, the records that say it, and the address of B.C.'s depth chart that carries it. */
export interface OtherName {
  name: string;
  sources: readonly OtherNameSource[];
  chart: string | null;
}

export const OTHER_NAMES_WORDS = {
  /** beside the water's name; `more`: said aloud, where a tap goes */
  also: (name: string) => `Also called ${name}`,
  spoken: (name: string) => `Also called ${name}. Show all other names`,
  title: (water: string) => `Other names of ${water}`,
  openChart: "Open the depth chart (PDF)",
  from: {
    regulation: "in the fishing rules book",
    stocking: "in the fish stocking records",
    lake_survey: "in the B.C. lake survey",
    dfo: "in the federal salmon rules",
    bathymetry: "on the B.C. government’s depth chart",
  } satisfies Record<OtherNameSource, string>,
} as const;

/** Where a name is written: "In the fishing rules book, in the fish stocking records and on the B.C. government’s depth chart". */
export function otherNameFrom(sources: readonly OtherNameSource[]): string {
  const said = sources.map((s) => OTHER_NAMES_WORDS.from[s]);
  const line = said.length < 2 ? said.join("") : `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]!}`;
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/**
 * Whether "Also called …" stays as words, given what the screen measured with the words drawn: beside the name (its top is
 * on the name's row), or under a one-line name with nothing else under it, in the height the row holds anyway. Else the
 * words would make the header taller, and only the arrow is drawn beside the name.
 */
export function alsoFits(m: { nameHeight: number; nameLine: number; alsoTop: number; rowHeight: number; room: number; linesUnder: boolean }): boolean {
  if (m.nameHeight > m.nameLine * 1.5) return false;
  if (m.alsoTop < m.nameHeight / 2) return true;
  return !m.linesUnder && m.rowHeight <= m.room + 0.5;
}
