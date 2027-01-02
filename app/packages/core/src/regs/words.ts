/**
 * Every English string a regs presenter may emit that is NOT data. Grouped by the page_v36 / prototype function that
 * says it. A function word takes its data as parameters and returns a string; ALL_WORDS holds each constant and each
 * function's FIXED fragments, so the no-hand-facts test can subtract data strings and assert the rest ⊆ ALL_WORDS.
 *
 * Day and month words are not duplicated here: MONTHS and WEEKDAYS are the generated calendar's; WD3 and MONTH1 are
 * derived from them.
 */
import { MONTHS, WEEKDAYS } from "../calendar.generated";
import { ATTACHMENTS_PER_LINE, ATTACHMENTS_PER_LINE_BY_MEMBERS } from "../gearWords.generated";
import type { Cited, PlaceNames } from "../answers.generated";
import type { Line } from "./line";
import { DECIDE, poss } from "./decidedWords";
import { RULE_BOOK, SOURCE_AUTHORITIES, SOURCE_LINE } from "../sourceNames";

const SOME_ANGLERS = "Closed to some anglers";
export const WORDS = Object.freeze({
  // tabs (golden header.tabs)
  // (T1494, owner 2026-12-10 "C" with the first tab "Keep") one short word, so the four tabs fit one line at 360 px and large text
  TAB_KEEP: "Keep", TAB_GEAR: "Gear", TAB_METHODS: "Methods", TAB_LICENCE: "Licence",
  // header
  TODAY: "Today",
  // the water map's list of parts (`WATER_MAP_WORDS.parts`); the Parts sheet that also read it is removed (T698)
  PARTS_TITLE: "Parts of this water",
  // rich text (line.ts plain()): `${BOOK} ${PAGE}<printed> ${LINK_OUT}`
  BOOK: RULE_BOOK,
  PAGE: "p.",
  LINK_OUT: "↗",
  /** (T43) what a screen reader says for a linked book run (the link names the PRINTED page; it opens the PDF) */
  BOOK_A11Y: (printed: number) => `${RULE_BOOK} page ${printed}, opens the PDF`,
  /** (T43) the regs page foot's credit block: the pictures this page shows (Credits heads it in capitals) */
  FISH_PICTURES: "Fish pictures",
  TERMS_MANY: "What these words mean",   // plain() of a term run with 2+ ids
  TERM_ONE: "ⓘ",
  /** (T40) what a screen reader says for a one-word ⓘ (contracts §1 `term`): the glossary's own title for the word */
  TERM_A11Y: (title: string) => `What does ${title} mean?`,
  /** (T40) a one-word ⓘ whose title the page does not carry (a component drawn outside a RegsScreen) */
  TERM_A11Y_UNTITLED: "What this word means",
  /** (T475) what a screen reader says for the headline's ⓘ (the share's sheet: how it stands to the regional total) */
  SHARE_INFO_A11Y: "How this limit is shared",
  // species words (names.ts: page v36 join, lcNames, lc, writtenName)
  AND: " and ", OR: " or ",
  MORE: (n: number) => ` + ${n} more`,
  /** page v36 lc(): a name starting with one of these proper nouns keeps its capital. A match key, never said. */
  LC_KEEP: Object.freeze(["Dolly", "Arctic", "Nooksack", "Salish", "Cultus", "Enos", "Coastal", "Westslope", "Misty", "Vananda",
    "Paxton", "Hadley", "Morrison", "Rocky", "Speckled", "Charlotte"]) as readonly string[],
  TROUT: "trout", FISH: "fish",
  // time words (time.ts: page v36 timeCond)
  MIN_BEFORE: "min before ", MIN_AFTER: "min after ",
  // describe() (describe.ts: page v36 describe, bandTxt)
  FROM_STREAMS: " from streams", FROM_LAKES: " from lakes",
  NO_FISHING_FOR: "No fishing for ",
  ALL_GAME: "all game fish",      // the written name describe() replaces, only when it is the WHOLE name …
  ANY_GAME: "any game fish",      // … with this
  RELEASE_EVERY: "Release every ", NO_LIMIT_ON: "No limit on ", KEEP: "Keep ", A_DAY: " a day", SHARED: ", shared",
  NONE: ", none ", NONE_BARE: "none ",
  INSIDE: "Inside the day’s total: ", AT_MOST: "at most ", RELEASE_ANY: "release any ",
  PER: " a ", A_MONTH: "month", A_YEAR: "year", SMALLER: ". Smaller fish don’t count",
  UNDER: (b: number) => `under ${b} cm`,
  OVER: (a: number) => `over ${a} cm`,
  CM: " cm",
  // rule notes (rules.ts: page v36 RULES decode)
  UNCERTAIN: "Uncertain placement: ", NO_REASON: "no reason given", CURATOR: "Curator still to settle: ",
  // missing / refusal (T03 fills: MISSING "Missing from the answers file:", …)
  NO_WORDS: (key: string) => `(no words in the answers for ${key})`,
  MISSING_RULE: (ix: number) => `(rule ${ix}: missing from the page’s data)`,
  MISSING_DATA: (ix: number) => `Missing from the page’s data: rule ${ix}`,
  // T13 the year strip's status line (page v36 waterStrip0; prototype buildKeep "Closed from" → span rewrite)
  STRIP_OPEN: "Open", STRIP_OPEN_EXCEPT: "Open, except some parts", STRIP_CLOSED: "Closed",
  /** (T1944) by the game fish's answer, on an open day from November to April, where the book bans ice fishing */
  NO_ICE_FISHING: "No ice fishing",
  TODAY_LC: "today",
  ON_DAY: (md: string) => `on ${md}`,
  WEEKDAY_TAG: (wd3: string) => ` (${wd3})`,
  OPENS: (md: string) => `Opens ${md}`,
  CLOSED_FROM: (md: string) => `Closed from ${md}`,
  CLOSED_SPAN: (span: string) => `Closed ${span}`,
  UNTIL: (md: string) => ` until ${md}`,
  // (T1877, owner 2026-12-24 on r41-eyes-3) a limit that ends: the trout lines' words, on every other fish
  UNTIL_THEN: (md: string, then: string) => `until ${md}, then ${then}`,
  // T14 the closed banner (page v36 closedBanner / mergedHtml / tidalHtml; prototype closechain rewrite)
  CLOSED_ALL_YEAR: "Closed all year",
  CLOSED_OPENS_AGAIN: (md: string) => `Closed · opens again ${md}`,
  NO_FISHING_RUN: (span: string) => `No fishing for any game fish ${span}.`,
  TOGETHER: " Together, these closures cover that time:",
  /** (T1078) the run sentence's span when the closures close the whole year together (a proposal for the owner) */
  ALL_YEAR_SPAN: "all year",
  OPENS_AGAIN_LINK: (md: string) => `Opens again ${md}.`,
  SOURCE: "Source",
  FROM_STREAMS_CAP: "From streams, ",
  MERGED: (n: number, sections: number) => `Closed all year on ${n} stretches (${sections} sections)`,
  DOT: " · ", SECTION: "section", SECTIONS: "sections",
  TIDAL_WATER: "Tidal water",
  // (T1052, owner 2026-11-24 "One block, both calendars") a water the same closure shuts to all fishing, salmon too, all
  // year: one statement. The headline is the owner's pick; the row lines are proposals (ticket option A).
  CLOSED_ALL_FISHING_YEAR: "Closed to all fishing all year, salmon included",
  // (T1126, owner 2026-12-16 "C: one line, 2 blocks (Rec.)") the same closure shuts all fishing, salmon too, for PART of
  // the year: one headline line naming the day it reopens; both calendars stay
  CLOSED_ALL_FISHING_UNTIL: (md: string) => `Closed to all fishing until ${md}, salmon included`,
  /** (T1658, a proposal for the owner) the same, where the salmon are still closed on the day the game fish open */
  CLOSED_ALL_UNTIL_SALMON_CLOSED: (md: string) => `Closed to all fishing until ${md}. Salmon stays closed.`,
  // (a book line that ends its own sentence takes no second full stop)
  BOOK_ROW_READS: (row: string, line: string) => `The ${RULE_BOOK} row for ${row} reads “${line}”${/[.!?]$/.test(line) ? "" : "."}`,
  /** (T1611 pick A, owner 2026-12-18: "A: the line names it (Rec.)") the park or reserve that closes the part first, then the book row that closes it */
  AREA_THEN_ROW: (area: string, row: string) => `${area} ${row}`,
  BOOK_ROW_TRIBS: (row: string, line: string) => `${row}’s row covers its tributaries: “${line}”${/[.!?]$/.test(line) ? "" : "."}`,
  /** (#131 review) what such a line's Source links are about, for a screen reader ("Who says so: the rules behind …") */
  BOOK_ROW_OF: (row: string) => `the ${row} row`,
  // T16 the header (prototype hdr / placeGo; page v36 subtitle)
  /** (T405) the date button's name starts with what it shows ("Today Nov 4"): a name holding the visible words (WCAG 2.5.3) */
  DATE_ARIA: (dayWord: string, date: string) => `${dayWord} ${date}, change date`,
  /** (T1494, owner 2026-12-10 "C: plain day line") the page top's one day line, the day picker: "Today, Dec 10" */
  DAY_LINE: (dayWord: string, date: string) => `${dayWord}, ${date}`,
  SUB_CLOSED_ALL_YEAR: "closed all year",
  /** (T1882) after a river's rule on its side creek, before the river's place words (`river` in the possessive) */
  SIDE_CREEKS: (river: string, where: string) => `: ${river} side creeks, ${where}`,
  /** (T53) an unnamed section's label slot: the named water it flows into (a stream is that water's tributary) */
  TRIBUTARY_OF: (name: string) => `Tributary of ${name}`,
  FLOWS_INTO: (name: string) => `Flows into ${name}`,
  // T15 standing.ts: page v36 inheritedHtml / whereHtml / possessionHtml; prototype buildKeep (.inh, section.nofish, .posrow)
  INHERITED_LABEL: "By another water’s rule",
  WHERE_NOT: "Where you can’t fish",
  NO_FISHING_COLON: "No fishing: ",
  POSSESSION: "Possession",
  // T15b caveats.ts: page v36 inPartHtml / sideHtml / anglerClosures / timedHtml (+ momentTxt, answerTxt, daysTxt)
  INPART_HOT: "Fishing is different in some spots {day}",
  INPART_BOAT: "Boat rules in some spots",
  INPART_SOME: "Some spots have their own rules",
  INPART_IC: "ⓘ",
  CALM_HOT: "Everywhere else, follow this page.",
  CALM_BOAT: (noun: string) => "Fishing rules are the same everywhere on this " + noun + ".",
  // (T116) waterNoun()'s words: a kind inside a sentence ("this river’s rule") and as a search row's label ("Stream")
  WATER_RIVER: "river", WATER_LAKE: "lake", WATER_WETLAND: "wetland",
  ROW_STREAM: "Stream", ROW_LAKE: "Lake", ROW_WETLAND: "Wetland",
  CALM_LATER: "These rules do not apply {day}. The map cannot show these places yet. Check where you are.",
  WHERE: (p: string) => "Where: " + p,
  // (T797 item 4) an undrawn-part rule's words then its stored conditions, joined as its label joins them ("…, wild only")
  COND_SEP: ", ",
  // (T623 F4, owner 2026-11-11) a closure of a part of the water the map does not draw: a warning on every day, at the top
  PART_CLOSED_NOW: (noun: string, when: string) => `Part of this ${noun} is closed ${when}`,
  PART_CLOSED_LATER: (noun: string) => `Part of this ${noun} closes at times`,
  PART_CLOSED_CALM: (noun: string) => `The map cannot show that part yet. This page shows the rest of the ${noun}.`,
  // (T1801, owner 2026-12-23 q-words-59 "a") every closed part of this water is coloured on the map
  PART_CLOSED_RED: (noun: string) => `The red part of the map is closed at those times. This page shows the rest of the ${noun}.`,
  // (T1801) the same water on a day none of those parts is closed, so the map has no red
  PART_CLOSED_REST: (noun: string) => `This page shows the rest of the ${noun}.`,
  WHERE_SIGNS: "In some spots. Buoys and signs mark these spots. Look for the signs.",
  // (T208) a rule held on an area of the water the book maps: "Outlet area only (see map 1): …", the map's link after it
  // the map named ("see map 1"), the book's map unnamed ("see the map"), or no map at all (an outlet the book only words): none
  AREA_ONLY: (lead: string, map: string | null | false) => lead + " only" + (map === false ? "" : " (" + (map ? "see " + map : "see the map") + ")"),
  AREA_OUTLET: "Outlet area", AREA_INLET: "Inlet area", AREA_PART: (noun: string) => "Part of this " + noun,
  AREA_MAP: (map: string | null) => "See " + (map ?? "the map") + " · ",
  MAP_IN_REGS: "(map $1 in the regulations)",
  OTHER_DATES: (n: number) => "Other dates (" + n + ")",
  SIDE_TITLE: "⚠ On one side of the channel only",
  HALF_ONLY: (side: string) => side + " half only",
  TIMED_TITLE: "⚠ At certain times",
  // (T2148, owner 2026-12-29: "B: one list at the top", as pictured)
  SOON_TITLE: "Starts soon",
  SOON_FROM: (dates: string, says: string) => `${dates}: ${says}`,
  /** (T1674, proposed words for the owner) the book's closed hours, said in the salmon part too (`salmonBookHours`) */
  SALMON_BOOK_HOURS: (hours: string) => `No fishing ${hours}, salmon too`,
  /** (T318) a closure of some hours of every day, said under the year bar: "Open in daylight only. Closed from 1 h after sunset to 1 h
   *  before sunrise"; (T898, owner 2026-11-19 pick "Times in the rule line") with the day's times known, each in brackets
   *  after its part: "… 1 h after sunset (18:21) to 1 h before sunrise (7:23)" */
  TIMED_DAYLIGHT: (after: string, before: string, at: { from: string; to: string } | null = null) => at
    ? `Open in daylight only. Closed from ${after} after sunset (${at.from}) to ${before} before sunrise (${at.to}).`
    : `Open in daylight only. Closed from ${after} after sunset to ${before} before sunrise.`,
  /** (T473) a daylight-only closure as today's real hours, under the status: "Daylight only · fishing 7:04–18:37" */
  DAYLIGHT_HOURS: (range: string) => `Daylight only · fishing ${range}`,
  TIMED_H: (min: number) => (min % 60 === 0 ? `${min / 60} h` : `${min} min`),
  ANGLER_TITLE: `⚠ ${SOME_ANGLERS}`, ANGLER_SAID: SOME_ANGLERS,   // (T2088) ANGLER_SAID: the same, for a screen reader
  /** (T2140, owner 2026-12-29, hunt3-who-words) who "an authorized angler" is on a Youth/Disabled Accompanied Water (book p.4) */
  AUTHORIZED_ANGLER: "An authorized angler is someone under 16 or a disabled B.C. resident. Each may have up to two companions.",
  /** (T1722, proposal) the head over an area's own rules, each listed under it: "Rules in Widgeon Valley National Wildlife Area" */
  PLACE_TITLE: (area: string) => `Rules in ${area}`,
  TODAY_PAREN: (m: string) => "{day} (" + m + ")",
  NO_RULE: "no rule", ANSWER_NOLIMIT: "no limit", ANSWER_RELEASE: "release", ANSWER_CLOSED: "closed",
  OTHER_HOURS: "other hours",
  MISSING_CLOSER: (when: string) => "Missing from the answers file: the closure that closes it " + when,
  // T19b plainrow.ts: page v36 rowHtml / valueHtml (the pill), summaryHtml (!pool), runTxt, closedRuns, weekHtml, namedIn
  PILL_RELEASE: "↩ Release", PILL_CLOSED: "⊘ Closed", PILL_NOLIMIT: "No limit",
  /** (T1751, owner 2026-12-23, q-words-53) the crayfish sheet where a "fly fishing only" rule is what closes them */
  SUM_NO_TRAPS: "Crayfish traps are not allowed on fly-fishing-only water.",
  SUM_CLOSED: (until: string) => "Don’t fish for them" + until + ". If one bites, carefully release it.",
  SUM_RELEASE: (until: string) => "You can fish for them, but release every one" + until + ".",
  NEVER_KEEP: "You cannot keep these fish at any time of year. ",
  KEEP_ONLY: (spans: string) => `Keeping allowed only ${spans}`,   // (T36) page v36 shortWindows, under a row's mini strip
  THROUGH_YEAR: "Through the year",   // page v36 stripHtml's label; the group's year window (prototype UR5 .gyear)
  ALL_YEAR_SENT: "All year.",
  WHOLE_CLOSED: (r: string) => "The whole water is closed " + r + ".",
  CLOSED_RANGE: (r: string) => "Closed " + r + ".",
  NEXT_YEAR: " next year",
  NOW_UNTIL: (now: string, until: string) => now + " until " + until + ".",
  THEN_WHOLE: (r: string) => " Then the whole water is closed " + r + ".",
  THEN_RANGE: (then: string, r: string) => " Then " + then + " " + r + ".",
  KEEP_FROM: (next: string) => " You can keep them from " + next + ".",
  NO_KEEP_TAIL: " You cannot keep these fish at any time of year.",
  NAMES_SEP: " · ",
  WHICH_FISH: (n: number) => "Which fish (" + n + ")",
  TODAY_MARK: "({day})",
  // T19b decided.ts: page v36 ladderHtml / rowSources / levelHead / byName / shortLabel ("How this was decided")
  DECIDED: "How this was decided",
  CHECK: "✓ ",
  RES_CLOSED: "Closed here.", RES_RELEASE: "Release every one here.", RES_NOLIMIT: "No daily limit here.",
  RES_POOL: (daily: string) => daily + " a day here",
  RES_COUNT_TOWARD: (take: string, scope: string) => ", and they count toward " + take + " a day in " + scope,
  RES_ALL_OF: (scope: string) => ", for all of " + scope + " together",
  RULES_NOT_APPLY: (n: number) => "Rules that don’t apply here (" + n + ")",
  DOESNT_APPLY: "Doesn’t apply",
  REPLACED_BY: (by: string) => "Replaced by " + by,
  RECORD_IT: "Record it", STOP_FISHING: "Stop fishing", TAG_CLOSED: "Closed", TAG_RELEASE: "Release",
  BY_WATER: (noun: string) => "this " + noun + "’s rule",
  BY_REGION: (name: string) => "the " + name + " rule",
  REGION: "region", BY_BC: "a B.C.-wide rule", BY_ABOVE: "a rule above",
  THE_REGION: "The region", THIS_WATER: "This water",
  MISSING_SUBSET: (key: string, fish: string) => "Missing from the answers file: the sentence for " + key + " said for " + fish + " (display.rules[].subsets)",
  // page v36 shortLabel's rewrites (the label shortened for the ladder; the exact words stay in the rule sheet)
  SHORT_A_DAY: " a day", SHORT_CM_PLUS: "$1 cm+", SHORT_MAX_OVER: ": max $1 over $2 cm", SHORT_HOLD: "you may have up to 2 days’ limits at one time", SHORT_COLON: ": ",
  // ── T17 group head (grouphead.ts: page v36 rowTitle, scopeOf, scopeBadge, rowHtml; prototype buildKeep rootLine) ──
  OF_THE: "of the", SHARE_ARROW: "↳ ",
  SCOPE_HERE: "This water", SCOPE_WIDE: (s: string) => `${s}-wide`, SCOPE_ALL_STREAMS: (s: string) => `All ${s} streams`,
  SCOPE_MISSING: "scope missing", PLURAL_S: "s",
  SEPARATE_FROM: "Separate from your ",
  HOW_TELL: "How to tell hatchery ›", BC: "B.C.", THE_REGION_LC: "the region", THE_AREA: "the area",
  PROTECTED: "Protected species", TROUT_TITLE: "Trout", DOT_SEP: " · ",
  // prototype shortOf (form b's "↳ 2 of them from streams"; T28's pin lines)
  SHORT_ACROSS: " a day across ", SHORT_DAY: " a day", SHORT_OF_THEM_FROM: " of them from ", SHORT_DAY_FROM: " a day from ",
  SHORT_STREAMS: "streams", SHORT_DAY_UNDER: " a day under ", SHORT_UNDER: " under ", SHORT_PLUS: "plus up to ",
  SHORT_OF_THEM: " of them", SHORT_OF_THOSE: "of those, ", SHORT_OVER: "over ", COMMA: ", ", COLON_SP: ": ",
  OPEN_PAREN: " (", CLOSE_PAREN: ")",
  // shortOf's size line (T481; the pin bar it was also for left at the T810 cutover)
  PIN_MAY_BE_OVER: "may be over ",
  // the card head's link under the region total, and its sheet (sheets.ts multiSheet: the water's own numbers)
  MULTI_LINK: "Fishing more than one water {day}? ›",
  MULTI_TITLE: "Fishing more than one water {day}",
  // (T1407, owner 2026-12-07 "A: three lines"; on a two-region total "A: Talk about this lake") the sheet's lines
  MULTI_TOTAL: (scope: string, total: number, group: string) =>
    `In one day, you may keep up to ${total} ${group} from all waters in ${scope} together.`,
  /** a total drawn from two regions' tables (RULINGS Z4): only this water's own number, nothing about other waters */
  MULTI_HERE_LAKE: (total: number, group: string) => `On this lake: up to ${total} ${group} a day.`,
  MULTI_HERE_WATER: (total: number, group: string) => `On this water: up to ${total} ${group} a day.`,
  MULTI_SHARE: (share: number, from: string, total: number) =>
    `No more than ${share} of the ${total} may come ${from}.`,
  MULTI_OWN: "At each water, also keep to that water’s own daily limit.",
  MULTI_POSSESSION: "Possession limits are a different rule.",
  // ── T18 tree (tree.ts: prototype buildKeep kt, dutyWords, fishBtn) ──
  STEELHEAD_STAMP: "Steelhead stamp ›",
  // (T480) the steelhead size definition's words before its chip ("rainbow trout over 50 cm (20 in)")
  COUNTS_AS_STEELHEAD: "Counts as a steelhead:",
  // prototype stampLine (round UR7): "You need <document ›> <when>" — the document and its when are the store's (rows 31 stamps)
  YOU_NEED: "You need ", DOC_LINK: (name: string) => `${name} ›`,
  CAPTION: (c: string) => `${c}\u00a0›`,   // U+00A0 keeps the › on the caption's line (T20)
  THE_NAME: (name: string) => `the ${name}`,
  // ── T19 tail + other fish (tail.ts, others.ts: prototype nk, worked, Other fish; page v36 noRulesLine, rowsHtml) ──
  INTERPRET_EXAMPLES: "Examples of how to read the regulations", EXCEPTION_REGIONAL: "This water’s own limit", SEE_EVERY_LINE: "See every regulation line ›", OTHER_FISH: "Other fish",
  NO_LIMIT: "no limit", CLOSED_LC: "closed", RELEASE_LC: "release", ROW_RELEASE: "release the fish", SIZE_HINT: "· size limit", COLON: ":",
  /** (T797 E5, owner 2026-12-07 "A: line under name") an other-fish row's stored size limit, under its name (others.ts
   *  `sizeLines` joins them): "Only 1 over 90 cm." / "None over 30 cm." / "Only 1 over 40 cm between them." / "Smallmouth
   *  bass: none over 40 cm." / "Only 2 over 30 cm, and only 1 over 50 cm." */
  SIZE_ONLY: (n: number, cm: number) => `only ${n} over ${cm} cm`, SIZE_NONE: (cm: number) => `none over ${cm} cm`,
  SIZE_BETWEEN: " between them", SIZE_AND: ", and ", SIZE_END: ".", SIZE_NOT_COUNTING: ", not counting ",
  /** a nested limit on only some of the group's fish names them: ", and only 1 brown trout over 50 cm" */
  SIZE_ONLY_OF: (n: number, who: string, cm: number) => `only ${n} ${who} over ${cm} cm`,
  SIZE_NONE_OF: (who: string, cm: number) => `no ${who} over ${cm} cm`,
  /** (T1873, owner 2026-12-24 "yes") the lengths that must go back, said before the limit on big ones:
   *  "30 cm or longer. Only 1 over 45 cm." / "None from 36 to 44 cm. Only 1 over 44 cm." */
  SIZE_FROM: (cm: number) => `${cm} cm or longer`, SIZE_GAP: (from: number, to: number) => `none from ${from} to ${to} cm`,
  CLOSED_MARK: "✕",
  /** (T829) the release group's shape mark (trout-table contract 2.4: the app draws the marks ↩ and ✕, never a rule) */
  RELEASE_MARK: "↩",
  // page v36 levelTag (level.ts): the level a rule speaks at, by the part's rank (Region N from the rule's own entry id)
  LEVEL_TAG_BC: "B.C. rule", LEVEL_TAG_REGION: (n: string) => `Region ${n} rule`, LEVEL_TAG_REGION_ANY: "Region rule",
  LEVEL_TAG_AREA: "Named area rule", LEVEL_TAG_DOWN: "Downstream rule", LEVEL_TAG_FED: "Federal or park rule",
  LEVEL_TAG_WATER: "This water’s rule",
  // ── T36 sheets (sheets.ts: prototype sheetHtml / glossBody / head; page v36 openRule, adiposeHtml, openSheet titles) ──
  // (T1105, owner 2026-12-03, "Top line, plain")
  /** (T1105, owner 2026-12-29, look A) the row an inherited rule is printed in, named as the other water's */
  SHEET_THEIR_ROW: (water: string, book: string) => `${poss(water)} row in the ${book}.`,
  SHEET_REPLACED: (water: string) => `This rule does not apply here. ${poss(water)} own rule replaces it.`,
  SHEET_RULE: "Rule", SHEET_EXACT: "The exact words", SHEET_TECH: "Technical detail", SHEET_NOTE: "⚑ ",
  SHEET_BOOK_WORDS: "In the book’s words", SHEET_RULE_BOOK_WORDS: `In the ${RULE_BOOK}’s words`, SHEET_FOR_EXAMPLE: "For example:",
  /** (T1971, isbug-r76-hand-2 yes) the example from this water's trout and char total: the pipeline's own sentences
   *  (`card.possession_of`), "With 4 trout and char a day you may have 8: 2 days’ fish." */
  POSSESSION_EXAMPLE: (total: number, n: number, days: number) =>
    `With ${total} trout and char a day you may have ${n}: ${days === 1 ? "1 day’s" : `${days} days’`} fish.`,
  POSSESSION_DOUBLES: (days: number, total: number, share: number) =>
    `Possession ${days === 1 ? "is" : days === 2 ? "doubles" : days === 3 ? "triples" : `is ${days} times`} the ${total} a day, not the ${share} from streams.`,
  /** (T1971, q-words-120, owner 2026-12-25 "Yes, add this line"; the book, p.9: "Quotas are not cumulative: …") */
  POSSESSION_TWO_REGIONS: "Fished in two regions? You can’t have a full quota from each.",
  SHEET_SOURCE_LINK: SOURCE_LINE.WHO,   // (T1031 item 3) a sheet's source block is drawn as the one Source line
  SHEET_HATCH_TITLE: "Hatchery or wild?", SHEET_HATCH_SUB: "The adipose fin",
  SHEET_HATCH_WILD: "Wild", SHEET_HATCH_WILD_CAP: " · adipose fin there",
  SHEET_HATCH_CLIPPED: "Hatchery", SHEET_HATCH_CLIPPED_CAP: " · clipped, a healed scar instead",
  SHEET_HATCH_LOOK: "Look on the back, just in front of the tail. A small fin there means wild. Only a scar means hatchery. If you can’t tell, treat the fish as wild.",
  // (T36 part 2) srcs: / src: / sp: / other: (prototype sheetHtml, groupedSources, weekSheet; page v36 openRowSources, srcCard)
  SHEET_SOURCES: "Sources",
  SHEET_DECIDE_IT: (n: number) => `These decide it (${n})`, SHEET_OVERRULED: (n: number) => `Overruled (${n})`,
  SHEET_SRC_SUB: (water: string, date: string) => `${water} · ${date}. The rule closest to this water comes first. The order is: this water, rules from downstream waters, a named area, the region, the province.`,
  SHEET_CLOSES_IT: "Closes it", SHEET_RELEASE_ALL: "Release every one",
  SHEET_NO_FOR: "(no “for …” in the answers)",
  SHEET_QUOTED: (q: string) => `“${q}”`,
  SHEET_LOOK_FOR: "What to look for",
  /** (T344) a swipeable sheet's place: "1 of 2"; and its spoken hint */
  PAGE_OF: (i: number, n: number) => `${i} of ${n}`,
  PAGE_HINT: "Swipe left or right for the other fish",
  SHEET_TODAY_DOT: "Today · ",
  SHARED_WITH: (s: string) => `Shared with all of ${s} {day}.`,
  NOLIMIT_MARK: "∞", NOLIMIT_SAYS: "No daily limit",   // page v36 groupBlock's no-limit fact (a pooled no-limit row)
  // ── T21 the Keep composition (keep.ts: page v36 renderCard's outside-B.C. foot) ──
  OUTSIDE_BC: "This part of the water is outside B.C. B.C. rules do not apply here.",
  /** a fish picture's accessible name (prototype fishBtn aria-label) */
  LOOKS_LIKE: (name: string) => `${name} — what it looks like`,   // (T40) a fish picture's name: the fish first
  REGS_LOADING: "Loading the regulations",
  REGS_UNAVAILABLE: (why: string) => `Regulations unavailable: ${why}`,
  // ── T23 the regs header (prototype hdr: the tab row's name; sheetHtml 'date': the day sheet's title). The pill's caret
  // is the icon set's chevron (`expand`), drawn by the pill (T186, Q162) — no glyph in a word ──
  TABS_LABEL: "Section", DAY_SHEET_TITLE: "Which day?",
} as const);

/** (T116) The kinds of water the atlas names: the keys of a place's `names`. */
export type WaterKind = keyof PlaceNames;

/** How a kind is said: `page` inside a sentence ("this river’s rule", "Whole river"); `row` as a search row's label. */
export type NounForm = "page" | "row";

/**
 * (T116) THE noun for a kind of water — the one place it is decided. Every presenter that names a water's kind calls
 * this; a lake-else-river test once lived in three modules and called the 54 wetland items (marshes, swamps, oxbows) a
 * river, and search kept its own kind-to-word table (pinned by tools/one-water-noun.test.ts). A kind added to the atlas is a compile error here (the `never`); a kind this build does not know at run time
 * is said as the atlas spells it, never guessed.
 */
export function waterNoun(kind: string, form: NounForm): string {
  const k = kind as WaterKind;
  switch (k) {
    case "stream": return form === "page" ? WORDS.WATER_RIVER : WORDS.ROW_STREAM;
    case "lake": return form === "page" ? WORDS.WATER_LAKE : WORDS.ROW_LAKE;
    case "wetland": return form === "page" ? WORDS.WATER_WETLAND : WORDS.ROW_WETLAND;
    default: {
      const unknown: never = k;
      return unknown;
    }
  }
}

/**
 * (T116, review) The page noun for the water a regs page is about: its registry item's kind, else — an unnamed section
 * (no item) — the kind its key was placed by (the same kind its place name is read with), else a stream. Before this,
 * the callers fell back from a missing item straight to "river", so an unnamed lake or marsh read "this river’s rule".
 */
export function pageWaterNoun(inp: { readonly item: { readonly kind: string } | null; readonly key: { readonly kind: string } | null }): string {
  return waterNoun(inp.item?.kind ?? inp.key?.kind ?? "stream", "page");
}

/** (T36) page v36 ROLE: a rule's role in a row's sources sheet (openRowSources), verbatim. */
export const ROLE: Readonly<Record<string, string>> = Object.freeze({ governs: "Sets the limit", contains: "The group total this counts toward",
  narrows: "Lowers the limit", limit: "A limit inside the total", floor: "Size limit", season: "Yearly limit", possession_cap: "Possession limit",
  duty: "Something you must do", possession: "Possession limit", also: "Also applies (a different limit)", replaced: "Replaced by",
  agrees: "Says the same as", falls: "Not needed because of", moot: "Not used {day} because of", lifted: "Lifted by" });

/** page v36 RANK[rank].t: the level a rule speaks at (the part's rank). */
export const RANK_LEVEL: Readonly<Record<string, string>> = Object.freeze({
  "-1": "Federal / parks", "0": "This water", "1": "From downstream", "2": "Named area", "3": "Region", "4": "Province",
});
/** "How this was decided" tables (page v36 ladderHtml SAYS / LOSES, levelHead, the four questions), verbatim. */
export const LADDER_Q: readonly (readonly [string, readonly string[]])[] = Object.freeze([
  Object.freeze(["What you can keep", Object.freeze(["governs", "contains", "narrows", "also"])] as const),
  Object.freeze(["Size", Object.freeze(["floor"])] as const),
  Object.freeze(["Other limits", Object.freeze(["limit"])] as const),
  Object.freeze(["Other rules", Object.freeze(["season", "possession_cap", "duty", "possession"])] as const),
]);
export const SAYS: Readonly<Record<string, string>> = Object.freeze({ governs: "Daily limit", contains: "Daily limit", narrows: "Lower daily limit",
  also: "Also applies", floor: "Size", limit: "Extra limit", season: "Yearly limit", possession_cap: "Possession limit", duty: "Must do",
  possession: "Possession limit" });
export const LOSES: Readonly<Record<string, string>> = Object.freeze({ replaced: "Replaced", agrees: "Same as another rule",
  falls: "Not needed here", moot: "Not used {day}", lifted: "Replaced" });
/** page v36 levelHead for ranks 4, 3, 2, 1, -1 (rank 0 is the water's name). */
export const LEVEL_HEAD: Readonly<Record<string, string>> = Object.freeze({ "4": "All of B.C.", "3": "The region", "2": "A named area",
  "1": "Downstream waters", "-1": "Federal law" });
/** page v36 runTxt's NOW / THEN tables. */
export const RUN_NOW: Readonly<Record<string, string>> = Object.freeze({ release: "Release only", closed: "Closed", keep: "You can keep them", none: "No rule" });
export const RUN_THEN: Readonly<Record<string, string>> = Object.freeze({ release: "release only", closed: "closed", keep: "you can keep them", none: "no rule" });

// ── T30 the Gear tab (prototype dayLine, closedUntil, levelOf, learnChipWords, itemSrc, gnote, buildGear GLAB; the level
//    words are WORDS.LEVEL_TAG_*, level.ts). Verbatim. The chip words are RANK_LEVEL (page v36 RANK[rank].t). ──
/** prototype buildGear GLAB: the gear lines in draw order — key, label, the summary part kinds each line draws. */
export const GEAR_LINES: readonly (readonly ["lines" | "hook" | "weight", string, readonly ("lines" | "attach" | "hook" | "weight")[]])[] = Object.freeze([
  Object.freeze(["lines", "Lines", Object.freeze(["lines"] as const)] as const),
  Object.freeze(["hook", "Hooks", Object.freeze(["attach", "hook"] as const)] as const),
  Object.freeze(["weight", "Weight on the line", Object.freeze(["weight"] as const)] as const),
]);
export const GEAR = Object.freeze({
  CHIP_NOW: "Now", CHIP_NEXT: "Next", IN_FORCE: "· applies {day}", ALL_YEAR: "All year",
  SOURCES: "Sources", SOURCES_ARIA: "Sources: ", SOURCES_RULES: "rules", SRC_ARROW: "›",
  CLOSED_UNTIL: (mon3: string, d: number) => `No fishing here until ${mon3} ${d}.`,
  CLOSED_ALL_YEAR: "No fishing here on any day of the year.",
  /** prototype levelOf's split of the rule sheet's sub (level.ts ruleSub) */
  RULE_SUB: " rule · ", SUB_SEP: " · ",
  /** prototype learnChipWords: the chip word that is never learned (a match key) */
  CHIP_NOT_LEARNED: "Region",
  /** (T1051, owner 2026-11-24 "Say it everywhere") the Hooks row's second line: what the day's hook answer leaves allowed */
  HOOKS_ALLOWED: Object.freeze({ both: "Treble and barbed hooks allowed", treble: "Treble hooks allowed", barbed: "Barbed hooks allowed" }),
});
/** (T1051) the ⓘ of the Hooks row's second line, glossary ids (keys, never said): `both` (on "Treble and barbed hooks allowed"
 *  and "Barbed hooks allowed") the release's "Treble and barbed hooks" term, quoting p.80's treble note and p.8's barbed-
 *  in-lakes sentence (`glossary.t_treble_and_barbed`; a release without it draws no ⓘ); `treble` (on "Treble hooks allowed",
 *  where barbless is required) p.80 "single hook" alone */
export const HOOKS_ALLOWED_TERMS = Object.freeze({ both: "treble_and_barbed_hooks", treble: "def_single_hook" });

// ── T31 the Bait item (page v36 ELEM, gearParts bait WHY; prototype yesNo, buildGear bait cell). Verbatim. ──
/** page v36 ELEM: the gear frame's element and method codes as the page names them. */
export const ELEM: Readonly<Record<string, string>> = Object.freeze({ roe: "Roe (fish eggs)", invertebrate: "Water insects and crayfish", worms: "Worms",
  fin_fish: "Fish or fish parts", dead_fin_fish: "dead fish", live_fin_fish: "live fish", artificial_fly: "flies", artificial_lure: "lures",
  angling: "Angling (rod and line)", fly_fishing: "Fly fishing", ice_fishing: "Ice fishing", set_lining: "Set lines",
  spear_fishing: "Spear or bow", crayfish_trapping: "Crayfish traps", netting: "Nets", snagging: "Snagging",
  chumming: "Chumming", downrigger: "Downrigger", light: "Light to attract fish" });
export const BAIT = Object.freeze({
  /** (T900) a rule label's "head — where" join (the pipeline's) */
  DASH: " — ",
  LABEL: "Bait",
  /** (T515) the heading over the list: what is banned + WHEN, then the status, then the bait_ban ⓘ as its own run (after a space) */
  BAN_ALL: "No natural bait", BAN_SOME: "Bait ban",
  WHEN_ALL_YEAR: " — all year", WHEN_JOIN: ", ", ON_TODAY: " · applies {day}", OFF_TODAY: " · not {day}",
  /** page v36 gearParts WHY */
  WHY: Object.freeze({ bait_ban: "bait ban", on_streams: "on streams", on_lakes: "on lakes", not_on_streams: "not on streams",
    not_on_lakes: "not on lakes", banned_roe_ok: "banned · roe is still OK", allowed: "allowed" }) as Readonly<Record<string, string>>,
  ALLOWED: "allowed",
  EXCEPTED: (elem: string) => `allowed · not part of the ${elem} ban`,
  CARRY: (kg: number) => `carry up to ${kg} kg`,
  STILL_OK: (w: string) => `${w} is still OK`,
  SEP: " · ",
});
/** prototype yesNo: the two column heads and marks. */
export const YESNO = Object.freeze({ OK: "Allowed", NO: "Not allowed", OK_MARK: "✓", NO_MARK: "✕" } as const);

// ── T32 the Methods tab (page v36 SLOT_LABEL, MUST, GROUPWORD, MOMENT_HEAD, WAYWHY, countTxt, tgtTxt, gearParts ways /
//    always cards, renderKit's always tile; prototype buildGear ways / boats / reference, WAYS). Verbatim. ──
/** (T209) the boats line's words, one per kind of vessel restriction. */
export const BOATS = Object.freeze({
  NONE: "No vessels", UNPOWERED: "No powered boats", ELECTRIC: "Electric motors only", TOWING: "No towing",
  POWER: (kw: string, hp: number) => `Engine limit ${kw} kW (${hp} hp)`, POWER_NO_CAP: "Engine power limit",
  HP_PER_KW: 1.34102,
  SPEED: (kmh: string) => `Speed limit ${kmh} km/h`, SPEED_NO_NUMBER: "Speed restriction",
  SPEEDS_ON_PARTS: (lo: string, hi: string) => `Speed limits ${lo}–${hi} km/h on parts`,
  ON_PARTS: " on parts", IN_PART: " (in part)",
  /** (T209) a vessel rule of a part no map draws, with the book's locator words: "No vessels — in swimming areas, as buoyed and signed" */
  AT_PART: (part: string) => ` — ${part}`,
});

export const METHODS = Object.freeze({
  WAYS: "Ways to fish", BOATS: "Boats", REFERENCE: "Reference", HANDLING: "Handling fish",
  /** (T395) the section under Methods that holds the water's vessel restrictions (they sat at the top of the page) */
  VESSELS: "Vessel restrictions",
  RULES_EVERYWHERE: (n: number) => `${n} rules that apply everywhere`,
  /** (T1886, q-words-82, owner 2026-12-24: "Name three fish") the book names only carp (p.8); its game fish list leaves out suckers and pikeminnow */
  NOT_GAME: ". For fish that are not game fish, such as carp, suckers and northern pikeminnow.",
  NOT_FOR: (t: string) => `not for ${t}`, FOR: (t: string) => `${t} allowed`,
  /** (T1874, owner 2026-12-24 "yes") a fish the way is allowed for elsewhere, released or closed here today */
  NOT_HERE: (t: string) => `not for ${t} here`,
  MUST_BE: (xs: string) => `must be ${xs}`, WITH_DEVICE: (d: string, xs: string) => `with a ${d}: ${xs}`,
  SLOT_COUNT: (slot: string, n: string) => `${slot}: ${n}`,
  CRAYFISH_ONLY: "release anything in the trap that isn’t a crayfish",
  CAUGHT_HEAD: "When you catch a fish",
  OR: " or ", LIST: ", ", SEP: " · ",
  WAYWHY: Object.freeze({ fly_fishing_only: "Fly fishing only. Only a fly on the line. No float, sinker or attractor.",
    not_allowed_here: "not allowed here", not_lawful: "not allowed for sport fishing", fly_fishing_only_here: "fly fishing only here" }) as Readonly<Record<string, string>>,
  /** (T1085) a terminal-attachment count is the pipeline's one noun ("Hook, lure or fly per line"), the labels' and the
   *  Gear tab's, generated: never typed here */
  /** (T1085) a count's label: a terminal-attachment count over members the default does not say (the ice rule's) names them */
  SLOT_LABEL_OF: (slot: string, members?: readonly string[]): string | undefined =>
    (slot === "terminal_attachments_per_line" && members?.length ? ATTACHMENTS_PER_LINE_BY_MEMBERS[members.join(",")] : undefined)
      ?? (METHODS.SLOT_LABEL as Readonly<Record<string, string>>)[slot],
  SLOT_LABEL: Object.freeze({ lines_per_angler: "Lines", terminal_attachments_per_line: ATTACHMENTS_PER_LINE, hooks_per_line: "Hooks per line",
    flies_per_line: "Flies per line", points_per_hook: "Hook points", hook_gap_mm: "Hook gap", weight_per_line_kg: "Weight on the line",
    bait_possession_kg: "Bait you can carry", light_to_hook_mm: "Light to hook" }) as Readonly<Record<string, string>>,
  MUST: Object.freeze({ quick_release_to_line: "attached to your line by a quick-release", submerged: "submerged", attached_to_line: "attached to the line" }) as Readonly<Record<string, string>>,
  GROUPWORD: Object.freeze({ ALL_GAME_FISH: "game fish", SALMON: "salmon", PROTECTED_SPECIES: "protected species", ALL_FIN_FISH: "any fish" }) as Readonly<Record<string, string>>,
  MOMENT_HEAD: Object.freeze({ release: "When you release a fish", keep: "When you keep a fish", carry: "Carrying fish", never: "Never", also: "Also" }) as Readonly<Record<string, string>>,
  COUNT: Object.freeze({ NO_LIMIT: "no limit", AT_LEAST: "at least ", UP_TO: "up to ", SINGLE_POINT: "Single point only (no trebles)",
    MISSING: "(clause missing)",
    POINTS: (n: string) => `${n} points`, CM: (n: string) => `${n} cm`, KG: (n: string) => `${n} kg`,
    WITHIN_M: (m: number) => `within ${m} m of the hook` }),
});
/** Match keys of the Methods tab (never said): page v36's "not for game fish" limited way, and its crayfish trap rule. */
export const METHODS_TEST = Object.freeze({ NOT_GAME: /not for game fish/, CRAYFISH: /other than crayfish/i });

/** Every string and function-word fragment of a (nested, frozen) word table (a function of n parameters gets n holes). */
function deepWords(t: object): string[] {
  const HOLE = "\u0000";
  return Object.values(t).flatMap((v: unknown): string[] => typeof v === "string" ? (v.length ? [v] : [])
    : typeof v === "function" ? String((v as (...x: string[]) => string)(...Array<string>(v.length).fill(HOLE))).split(HOLE).filter((s) => s.length > 0)
    : v && typeof v === "object" && !(v instanceof RegExp) ? deepWords(v) : []);
}

/**
 * (T810 N, trout-table-contract.md 2.4) THE TROUT TABLE'S NAVIGATION WORDS: the only app words the table draws (beside
 * the day phrase in its top line's slot). None states a rule; every rule word is the payload's.
 */
export const TROUT_NAV = Object.freeze({
  /** the folded entry's name (the entry exists today) */
  ENTRY: "Trout and char",
  /** (T2144) its name on a water where steelhead are known and steelhead rules apply (`rows.steelhead_line`) */
  ENTRY_STEELHEAD: "Trout, char and steelhead",
  /** (T2015) the folded entry's answer where every fish must go back. The payload's "release" alone becomes "publish" when a browser
   *  translates the page into Chinese, and so does "release it" */
  RELEASE: WORDS.ROW_RELEASE,
  HATCH: "How to tell a hatchery fish ›",
  ELSEWHERE: "Fished elsewhere {day}? ›",
} as const);

/** (T810 P) the trout fish sheet's section heads and its link to the table's every rule (app words; none states a rule). */
export const TROUT_SHEET = Object.freeze({
  HERE: "Here, {day}",
  TELL: "How to tell it",
  SOURCES: "Sources",
  ALL_SOURCES: "All sources ›",
} as const);

/** (T1031 items 4-5, owner 2026-11-22: "Maybe we could have that be the same sheet with different tabs?") THE SPECIES
 *  SHEET's two tabs, the tab strip's spoken name, and the head over a species' source breakdown (app words; none states a
 *  rule). The tab words are T1031's default ("Identification | Sources"); the owner may reword them. */
export const SPECIES_SHEET = Object.freeze({
  ID: "Identification",
  SRC: "Sources",
  TABS_LABEL: "Fish sheet",
  /** the breakdown's head: each rule behind this fish's answer, by the authority that makes it */
  BREAKDOWN: "Where each rule comes from",
  /** a salmon species' Sources tab: today's answer, as its table row says it */
  HERE: "Here, {day}",
  /** (T1496, owner 2026-12-10 "B: all folded") the plain summary line over a DFO place's rows for this fish, said OUTSIDE
   *  DFO's words (which stay as printed inside the fold): "Region 2 · Chehalis River: 2 rules for chinook" */
  PLACE_SUM: (from: string, n: number, fish: string) => `${from}: ${n} ${n === 1 ? "rule" : "rules"} for ${fish}`,
  /** (T1496) the summary over a DFO region page's header notes: "Region 2 Lower Mainland, all waters: 3 notes" */
  NOTES_SUM: (region: string, n: number) => `${region}, all waters: ${n} ${n === 1 ? "note" : "notes"}`,
} as const);

/** (T1720, T1722) the line of a named area: "the" before a name that ends in "Area" (or its unit in brackets), none before a
 *  lake's own name ("closes Cornett Lakes") */
const areaCloses = (body: string, water: string, quote: string): string =>
  `The ${body} closes ${/ Area( \([^()]+\))?$/.test(water) ? "the " : ""}${water}: “${quote}”`;

/**
 * (T1512, owner 2026-12-10 "A: name the board, quote it") A LOCAL AUTHORITY'S CLOSURE (T981, `RuleFacts.cited`) told as
 * itself, never as a rule-book row: its block's tag, the level word beside its line, and the line naming the authority (its
 * short name, `cited.body`) and quoting it. The level word and the line are the KIND OF PLACE's (`cited.place`): "City
 * park" is the owner's word for Lost Lagoon; (T1720, owner 2026-12-22 "A: name who closed it, quote it") a drinking-water supply
 * area's.
 */
export const LOCAL_WORDS = Object.freeze({
  TAG: "Local rule",
  PLACE: {
    city_park: { LEVEL: "City park", CLOSES: (body: string, water: string, quote: string) => `The ${body} closes ${water}: “${quote}”` },
    water_supply: { LEVEL: "Drinking water area",
                    CLOSES: areaCloses },
    // (T1722) words: a proposal, in the shape the owner picked for the drinking-water areas
    wildlife_area: { LEVEL: "National Wildlife Area",
                     CLOSES: areaCloses },
    // (T1723) a lake a nature sanctuary closes; the owner said yes to the level word 2026-12-22 (q-city-18)
    nature_sanctuary: { LEVEL: "Nature sanctuary", CLOSES: areaCloses },
    // (T1723) a wharf, dock or beach of an open water: said under "Where you can't fish", never as the water's closure
    shore_place: { LEVEL: "Local rule", CLOSES: areaCloses },
    // (T1947) a federal law's own duty: it closes no water, so its line is never drawn; the level word names it where a list does
    federal_law: { LEVEL: "Federal law", CLOSES: areaCloses },
  },
} as const satisfies { TAG: string; PLACE: Record<Cited["place"], { LEVEL: string; CLOSES: (body: string, water: string, quote: string) => string }> });

/** (T990) the every-source sheet's words and group heads, and (T991 round 3) the Source row's "All sources ›" that opens it
 *  (app words; none states a rule). */
export const ALL_SOURCES = Object.freeze({
  LINK: "All sources ›", ARIA: "All sources for this page",
  TITLE: "Sources", NONE: "No rule on this page cites a source.",
  // (T1031 item 3) the group heads name each authority as every Source line does (`SOURCE_AUTHORITIES`); an in-season
  // change's own row links its page by the same name
  BOOK: SOURCE_AUTHORITIES.synopsis.name, INSEASON: SOURCE_AUTHORITIES.inseason.name, DFO: SOURCE_AUTHORITIES.dfo.name,
  LOCAL: "Local authority", LAW: "Federal law", PROVINCE_SITE: SOURCE_AUTHORITIES.inseason.name,
  /** (T1036, owner 2026-11-24 "Add back but maybe have them separate?") the head of the second group: the rules the page's
   *  fish and Possession sheets cite that no drawn line does (proposal; the other candidate: "Other rules for this water") */
  OTHER: "Also in the fish and possession sheets",
} as const);

/** "Mon" … "Sun" (Monday first, as the calendar). */
export const WD3: readonly string[] = WEEKDAYS.map((w) => w.slice(0, 3));
/** "J", "F", … — the strip's month initials. */
export const MONTH1: readonly string[] = MONTHS.map((m) => m[0]!);

/**
 * (T33) The Licence tab's words (licence.ts), verbatim from page v36 licParts / AXES / whoTxt / actTxt / priceTxt /
 * pathHtml / otherCard (@ 7fb6809f) and the prototype's licence() / render() (regs v38). Data strings (licence
 * names, requirement labels, period / waiver sentences, prices) are never here.
 */
const LAW_COUNTS = "B.C.’s law counts creeks and rivers that flow into a classified river.";
export const LIC = Object.freeze({
  QUESTION: "Who is fishing?", Q_TERM: "under_16",
  AXES: Object.freeze({
    residency: Object.freeze([["resident", "B.C. resident"], ["non_resident", "Canadian, other province"], ["non_resident_alien", "From outside Canada"]] as const),
    age: Object.freeze([["16_plus", "16 or older"], ["under_16", "Under 16"]] as const),
    guidance: Object.freeze([["non_guided", "Not guided"], ["guided", "Guided"]] as const),
    status: Object.freeze([["none", "No status"], ["indian_bc_resident", "Status First Nations, living in B.C."], ["metis", "Métis"],
      ["disabled", "Disabled"], ["aged_65_plus", "65 or older"]] as const),
  }),
  /** page v36 whoTxt: the status word mid-sentence, and the empty `who` */
  WHO_STATUS_FN: "a status First Nations person living in B.C.", EVERY_ANGLER: "every angler",
  // actTxt
  ACT_FISHING: "To fish here", ACT_TARGETING: (sp: string) => `To fish for ${sp}`, ACT_RETAINING: (sp: string) => `To keep ${sp}`,
  ACT_RECORDED: "When you keep a fish you must record", ACT_GUIDING: "To guide anglers",
  LEN_RANGE: (a: number, b: number) => `${a}–${b} cm`, LEN_OVER: (a: number) => `over ${a} cm`, LEN_UNDER: (b: number) => `under ${b} cm`,
  // priceTxt; (T789 G10) a document with its own price, in a list of several
  WITH_PRICE: (name: string, price: string) => `${name} (${price})`,
  AMOUNT: (p: string) => `$${p}`, A_YEAR: "a year", A_DAY: "a day", FOR_8_DAYS: "for 8 days", DOT: " · ",
  // licParts whenTxt / alsoTxt
  NEEDED_AT_ALL: "Needed to fish at all", WHATEVER: ", whatever you fish for",
  WHILE_CLASSIFIED: (period: string) => `Needed while this is a Classified Water: ${period}`,
  ONLY_IF: (act: string) => `Only if you ${act}`, EVEN_RELEASE: ", even to release them",
  OTHER_TIME: (act: string) => `at any other time only if you ${act}`, EITHER: ". Either one is enough", ALSO_SEP: "; ",
  // designation classbox
  CLASS_HEAD: (c: string) => `Class ${c} Classified Water`, CLASS_TERM: "classified_waters",
  /** (T841) the header's badge: "Class II"; with its period (look B), said "Class II, Jul 1–Dec 31" */
  CLASS_BADGE: (c: string) => `Class ${c}`,
  /** (T1004, owner 2026-11-22: "right under the water body name in the white space") the line under the name, the words of
   *  look A: "Class II water · Classified Waters Licence · Jul 1–Dec 31" (no period: "Class II water · Classified Waters Licence") */
  CLASS_LINE: (cls: string, period: string | null) =>
    `${cls} water · Classified Waters Licence${period ? ` · ${period}` : ""}`,
  /** (T1879, owner 2026-12-24 on r37-eyes-1: yes to these words, "Should still add date too") the same line where the book puts
   *  the licence to sleep while the water is closed to steelhead fishing (the Bella Coola, p.43). The dates stand beside
   *  the class, so they are not read as the day steelhead reopens */
  CLASS_LINE_NOT_NOW: (cls: string, period: string | null) =>
    `${cls} water${period ? ` · ${period}` : ""} · no Classified Waters Licence needed until steelhead fishing reopens`,
  UNIT: (u: string) => `Licence unit: ${u}`,
  STAMP_DURING: (dates: string) => `. Steelhead Stamp needed ${dates}, whatever you fish for`, IN_FORCE: " (applies {day})",
  STAMP_OTHER_TIME: "; at any other time only to fish for steelhead",
  STAMP_WAIVED: ". Steelhead Stamp not needed here unless you fish for steelhead", STOP: ".", SEP: ", ",
  FLAG: "?",
  CONTESTED: "Part of this water is also marked “not a Classified Water”. Check where you fish.",
  /** (T973, owner 2026-11-20 13:22) a unit carried through waters whose own line prints no unit: shown as Classified
   *  Waters, the why behind this fold: "Stellako River's Class II covers its tributaries. Endako River has its own line
   *  in the rule book without Classified Waters, so it may not apply here. Check with a CO." */
  MAY_WHY_FOLD: "Why this may not apply here",
  MAY_WHY: (unit: string, cls: string, through: string, many: boolean, part: boolean) =>
    `${part ? "On part of this water: " : ""}${unit}’s Class ${cls} covers its tributaries. ${through} ${
      many ? "have their own lines" : "has its own line"} in the ${RULE_BOOK} without Classified Waters, so it may not apply here. Check with a CO.`,
  /** (T1940, owner 2026-12-24: q-words-97 "a", q-words-80 and -81) where a class comes from that the law says and the
   *  water's own book line does not: a closed line under the Classified Waters Licence. `LAW_OWN`: the page of the water
   *  with that line; `LAW_OF`: a stream above it; `LAW_ONLY`: a stream with no line of its own, where the book
   *  says the class for the river alone (the Thompson, Deena Creek), and McKinley Creek, which the law names. */
  LAW_FOLD: "Where the class comes from",
  LAW_OWN: (noun: string) => `The book’s line for this ${noun} has no class. ${LAW_COUNTS}`,
  LAW_OF: (names: string, many: boolean) => `The book’s ${many ? "lines" : "line"} for ${names} ${many ? "have" : "has"} no class. ${LAW_COUNTS}`,
  LAW_ONLY: (noun: string | null) => `The book does not say it for ${noun ? `this ${noun}` : "these creeks"}. B.C.’s law does.`,
  EXEMPT_FROM: (docs: string) => `You do not need: ${docs}.`,
  // none needed
  NONE_HEAD: "No licence needed to fish here", NONE_U16: "Anglers under 16 who live in B.C. don’t need a basic angling licence.",
  NONE_EXEMPT: "You do not need the basic angling licence.", NONE_ANY: "No licence rule applies to this angler.",
  NONE_TAIL: "The fishing rules and limits still apply.",
  // under 16
  YOUTH_HEAD: "Under 16: no licence needed if you fish with a licensed adult", YOUTH_TERM: "under_16",
  YOUTH_WITH: (who: string) => `Fish with someone ${who} who holds what this fishing needs`, YOUTH_DOCS: (docs: string) => ` (${docs})`,
  YOUTH_COUNTS_S: " What you keep counts toward their limit.",
  YOUTH_BUY: (docs: string) => ` Or buy ${docs} yourself to have your own limit.`, YOUTH_THE: (docs: string) => `the ${docs}`,
  YOUTH_ADULT_NEEDS: "what a 16+ angler needs", PLUS: " + ",
  YOUTH_NOTHING: "Nothing, if you fish with a licensed adult (16 or older)",
  /** (T1658, his pick of 2026-12-22) the same where the child needs a document of their own as well (the Creston Valley permit) */
  YOUTH_NOTHING_ELSE: "Nothing else, if you fish with a licensed adult (16 or older)",
  YOUTH_COUNTS: "What you keep counts toward their limit", YOUTH_HOLD: "They must hold what this fishing needs",
  YOUTH_OWN: "Or, for your own limit: what a 16+ angler buys",
  /** (T1672, proposal) over the documents only the own limit needs, each with its own "Only if you …" */
  YOUTH_ALSO: "For your own limit you also need:",
  // the needs list (prototype render: the "Also, only if…" split; the kokanee words)
  YOU_NEED: "You need", ONLY_IF_HEAD: "Also, only if…",
  PRICE_NOTE: `Prices as printed in the ${RULE_BOOK}, before tax.`,
  /** (T2144) the link on its own line right under the basic licence, and its page */
  BUY_LINK: "Get a licence or see today’s prices ↗", BUY_URL: "https://www.gov.bc.ca/fish-licence",
  /** (T670 G7, RULINGS Li13) the heading over a document's p.7 terms, drawn in the book's own words */
  BOOK_TERMS: `From the ${RULE_BOOK}:`,
  /** (T2205, owner 2027-01-02 "A: two cards") the closed lines of the cards: over the basic licence's reduced fees and who needs
   *  none, and over the Classified Waters Licence's term that only says what it lets a resident do */
  LOWER_FOLD: "Lower price, or no licence needed", BOOK_FOLD: `From the ${RULE_BOOK}`,
  /** (T1674, proposed words for the owner) p.5's price for people of 65 and over, said as the book says the one for disabled people */
  SENIOR_FEE: (p: string) => `If you are a resident of B.C. and 65 or over: You may buy the annual licence for $${p}.`,
  /** (T2140, owner 2026-12-29, hunt3-who-words) the book's p.5 on people registered under the Indian Act, beside the lines for others */
  INDIAN_NONE: "A person registered under the Indian Act who lives in B.C. needs no licence or stamp to fish here.",
  NOT_KOKANEE: "(not kokanee)",
  // the paper licence
  PAPER_LEAD: (a: string, fish: string) => `Keep ${a} ${fish}? `, A: "a", AN: "an", PAPER_STRONG: "Carry your paper licence",
  PAPER_TAIL: " (16 and over) and record it right away.",
  ADULT: "adult ",
  // not yet mapped
  NYM_HEAD: "In one part of this water", NYM_SAYS: (part: string, need: string, doing: string) => `In ${part}, you need ${need} ${doing}.`,
  /** (T1343 review) a part that already says where it is ("Within 100 m of the dam", "North of the signs") leads itself */
  NYM_SAYS_AT: (part: string, need: string, doing: string) => `${part}, you need ${need} ${doing}.`,
  NYM_DOING: "to fish", NYM_NOTE: "The map does not show that part yet. The rule above is only for that part.",
  NOTHING: "This angler needs nothing here.",
  // folds and cards (otherCard / pathHtml)
  GUIDING: "If you are guiding other anglers", FOR: (who: string) => `For ${who}:`, NOT_WHO: (who: string) => ` (not ${who})`, OR: "or",
  PATH_EXEMPT: "You do not need to buy anything",
  PATH_WITH: (who: string) => `be with someone who is ${who} and holds what this fishing needs`,
  PATH_COUNTS: " (fish you keep count toward their limit)", PATH_AS: (who: string) => `meet the rules as ${who}`,
  PATH_ALT: " (also accepted here)",
  // tidal (page v36 licParts on a tidal key)
  TIDAL: "Tidal water",
  MISSING_LIC: (ix: number) => `(licensing record ${ix}: missing from the page’s data)`,
});
/** LIC's sayable words: every string, every function's fixed fragments (each argument a hole), the axes' labels (their
 *  values and the glossary ids are keys, never said). */
const licWords = (): string[] => {
  const HOLE = "\u0000", out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") out.push(v);
    else if (typeof v === "function") out.push(...String((v as (...a: string[]) => string)(...Array<string>(v.length).fill(HOLE))).split(HOLE).filter(Boolean));
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  const { AXES, Q_TERM: _q, CLASS_TERM: _c, YOUTH_TERM: _y, ...rest } = LIC;
  walk(rest);
  Object.values(AXES).forEach((xs) => xs.forEach(([, t]) => out.push(t)));
  return out;
};

/** A function word's fixed fragments: what is left of its output once the data put into it is taken out. */
function fragments(f: (x: never) => string): string[] {
  const HOLE = "\u0000";
  return f(HOLE as never).split(HOLE).filter((s) => s.length > 0);
}

export const ALL_WORDS: ReadonlySet<string> = new Set([
  ...(Object.values(WORDS) as unknown[]).filter((v): v is string => typeof v === "string"),
  ...(Object.values(WORDS) as unknown[]).filter((v): v is (x: never) => string => typeof v === "function").flatMap(fragments),
  ...WD3, ...MONTH1,
  ...Object.values(RANK_LEVEL),
  // (T19b) the ladder / run tables
  ...LADDER_Q.map(([q]) => q), ...[SAYS, LOSES, LEVEL_HEAD, RUN_NOW, RUN_THEN, ROLE].flatMap((t) => Object.values(t)),
  // (T216) the angler's "How this was decided"
  ...deepWords(DECIDE),
  // (T30) the Gear tab
  ...GEAR_LINES.map(([, label]) => label), ...deepWords(GEAR),
  // (T31) the Bait item
  ...[ELEM, BAIT, YESNO].flatMap(deepWords),
  // (T32) the Methods tab
  ...deepWords(METHODS),
  // (T33) the licence words
  ...licWords(),
  // (T810 N) the trout table's navigation words
  ...deepWords(TROUT_NAV),
  // (T810 P) the trout fish sheet's heads
  ...deepWords(TROUT_SHEET),
]);

/** The words of a Line that are not data: text and link words, and the fixed words of term and book runs. Numbers are
 *  data and are left out; a book run's page number is too. (The no-hand-facts helper.) */
export function wordsIn(l: Line): string[] {
  const out: string[] = [];
  for (const r of l) {
    if (r.t === "text" || r.t === "link") out.push(r.s);
    else if (r.t === "term") out.push(r.ids.length >= 2 ? WORDS.TERMS_MANY : WORDS.TERM_ONE);
    else if (r.t === "book" && !r.bare) out.push(WORDS.BOOK);
  }
  return out;
}

/** (T215) THE STATE OF "the synopsis is loading", said: the load card, its failure and the in-app viewer's head. */
export const SYNOPSIS_WORDS = Object.freeze({
  loading: `Loading the ${RULE_BOOK}…`,
  percent: (n: number) => `Loading the ${RULE_BOOK}… ${n}%`,
  cancel: "Cancel",
  failed: `Couldn’t load the ${RULE_BOOK}.`,
  retry: "Retry",
  close: "Close",
  fallback: "Open on gov.bc.ca",
  /** (T354) the in-app viewer's head */
  title: RULE_BOOK,
  pageOf: (page: number, of: number) => `Page ${page} of ${of}`,
  cantShow: `Couldn’t show the ${RULE_BOOK} here.`,
});

/** (T1514) THE ANSWER'S MARK, one spelling for every calendar bar (the game-fish bar and the salmon bar): "✓" for an open
 *  (or release-only) day, "✕" for a closed one, none for any other answer. The screen draws it in its own space, apart from
 *  the word, so "Open" and "Closed" start at one place. It is drawn, never said: the word says it. */
export const answerMark = (status: string): "✓" | "✕" | "" =>
  status === "open" || status === "release" ? "✓" : status === "closed" ? WORDS.CLOSED_MARK as "✕" : "";

/** (T1559, proposal) A section's "Who says so ›" sheet: its title, and its group heads by who made the rules. */
export const SRCS_SHEET = Object.freeze({
  TITLE: (what: string) => `Who says so: ${what}`,
  WATER: "This water’s own rules", FROM_DOWN: (water: string) => `From ${water}, downstream`,
  AREA: (name: string) => `Named area: ${name}`, FED: "Federal or park rules", BC: "All of B.C.",
  COUNT: (n: number) => (n === 1 ? "1 rule" : `${n} rules`),
});
