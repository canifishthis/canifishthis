/**
 * (0.12.1 proposals, lane P1: T1494 T1496 T1512 T1513 T1514) THE WORDS OF THE OPTIONS put to the owner. Proposals only:
 * none ships until he picks (AGENTS 34d), and the picked words then move to their own `*_WORDS` home with their tests.
 * Plain, short words for a reader with English as a second language (owner 2026-11-30).
 */
import { RULE_BOOK } from "../sourceNames";

export const P1_WORDS = {
  /** T1494: the Keep tab's short label, so the four tabs fit one line at 360 px and large text */
  keepTab: "Keep",
  /** T1494 A: the day bar's words, "Today, Dec 10" */
  dayLine: (day: string, date: string) => `${day}, ${date}`,
  /** T1514: the block's "when" with its date beside it: "today · Dec 10" */
  whenDate: (when: string, date: string) => `${when} · ${date}`,
  /** T1513: the notice's open / close words */
  show: "Show",
  hide: "Hide",
  showNotice: "Show the notice",
  hideNotice: "Hide the notice",
  /** T1496 round 2: the salmon Sources sheet's summary lines, said outside DFO's words (never in them) */
  sources: {
    /** a DFO place's rows for this fish: "Region 2 · Chehalis River: 2 rules for chinook" */
    placeSum: (from: string, n: number, fish: string) => `${from}: ${n} ${n === 1 ? "rule" : "rules"} for ${fish}`,
    /** a region page's header notes: "Region 2 Lower Mainland, all waters: 2 notes" */
    notesSum: (region: string, n: number) => `${region}, all waters: ${n} ${n === 1 ? "note" : "notes"}`,
    /** C: the one fold over every quote */
    words: "DFO's exact words",
  },
  /** T1512: a local authority's closure */
  local: {
    /** the block's tag (A, C) */
    tag: "Local rule",
    /** the level word beside the line (A, C): a city's park, not "Federal / parks" */
    level: "City park",
    /** A: names the body and quotes it */
    namedLine: (body: string, water: string, quote: string) => `The ${body} closes ${water}: “${quote}”`,
    /** B: the tag is the body; the line quotes it */
    quoteLine: (quote: string) => `It says: “${quote}”`,
    /** C: says it is not the Synopsis, names no body */
    plainLine: (water: string, quote: string) => `A local rule, not the ${RULE_BOOK}, closes ${water}: “${quote}”`,
  },
  /**
   * T1512 STAND-IN: the short name of the body behind the one local closure there is (Lost Lagoon, T981). The release
   * carries the quote and the page (`cited`), not the body's name: a picked A or B adds a short `body` to the curated
   * local closure and to `cited` (pipeline), and this stand-in goes.
   */
  standInBody: "Vancouver Park Board",
} as const;
