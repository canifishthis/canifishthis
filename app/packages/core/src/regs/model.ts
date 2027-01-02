/**
 * The Regulations page view model — `RegsPage` and everything below it (contracts.md §2). Components draw these and
 * never compute: every finished sentence is here, pinned by a core test against the goldens
 * (app/fixtures/golden/golden.json, regs v38 @ 7fb6809f).
 *
 * Later tickets add fields where the contract marks them (T28 added `GroupVM.pinLine`, gone with the pin bar at the T810 cutover), and the functions declared beside
 * their types (T33 `licenceBlockLines`, T36 `sheetOf`/`sheetLines`).
 */
import type { Line, RuleKey } from "./line";
import type { SheetKey } from "./sheetKey";
import type { RegsInputs } from "./inputs";
import type { Weekday } from "../calendar.generated";
import type { KeepEnv } from "./keep";
import type { BookBox, FishSheet, Together, YearBar } from "../answers.generated";
import type { ClassBadgeVM } from "./classBadge";

export type { Weekday } from "../calendar.generated";
/** The spec's weekday names, Monday first (THE CALENDAR SPEC). */
export { WEEKDAYS } from "../calendar.generated";
/** The calendar day; the year only names its weekday. */
export interface Day {
  readonly month: number; readonly day: number;
  /** (T1026) set only on a page's `today` (`regsDay`): the picker now crosses New Year, so "today" is a date, not a month and day */
  readonly year?: number;
}
export interface Who { readonly age: "adult" | "u16"; readonly residency: "resident" | "non_resident" | "non_resident_alien" }
export type RegsTarget = { kind: "part"; item: string; partIx: number } | { kind: "section"; handle: number };
export type Tab = "keep" | "gear" | "methods" | "licence";

export interface RegsPage {
  readonly version: "regs-v38";             // the port target: golden meta.version @ 7fb6809f
  readonly target: RegsTarget;
  readonly day: Day; readonly weekday: Weekday; readonly today: boolean; readonly who: Who;
  readonly status: "open" | "closed" | "tidal" | "outside" | "unknown";  // header dot + strip word; NEVER from the status index
  readonly header: HeaderVM;
  /** (T209) the boats line: one chip per kind of vessel restriction on this section; empty with none */
  readonly boats?: readonly BoatChipVM[];   // absent in the frozen goldens: none
  readonly keep: KeepVM;
  readonly gear: GearVM | null;            // null outside B.C. (no key: no Gear section; tab hidden)
  readonly methods: MethodsVM | null;      // null outside B.C. (no key: no Methods section; tab hidden)
  readonly licence: LicenceVM | null;      // null outside B.C. (no key) or on a closed day: no Licence section; tab hidden
  /** (T40) glossary id → its title (`statics.glossary.terms[].term`), what a one-word ⓘ says to a screen reader
   *  ("What does Bait ban mean?", contracts §1 `term`); a term run carries ids only */
  readonly terms: Readonly<Record<string, string>>;
  readonly sheet: (key: SheetKey) => SheetVM | null;   // lazy; pure over the same inputs
}

/** The whole page for one tap: `buildRegsPage` in page.ts (T21). */

/** `in_boat` (T670 G1): a gear or method rule that holds for an angler in a boat ("No angling (from a boat)"), or
 *  (T797) in a powered boat ("No angling (from a powered boat)") */
export type BoatKind = "none" | "unpowered" | "electric_only" | "power_capped" | "speed" | "towing" | "in_boat";
/** (T209) one chip of the boats line; `rule` is the first rule of the kind (its sheet opens from the chip). */
export interface BoatChipVM { readonly kind: BoatKind; readonly text: string; readonly rule: RuleKey }

// ── 2.1 Header (prototype hdr, placeRow, placeGo, shortLabel, hereLabel, fitLabel) ──────────────────────────────────
export interface HeaderVM {
  readonly name: string;                    // item.name (or place.names[kind] for an unnamed section)
  readonly dayWord: string;                 // "Today" when day==today, else weekday short (WD3)       golden header.day
  readonly date: string;                    // golden header.date
  readonly dateAria: string;                // golden header.dateAria
  readonly dot: "open" | "closed" | "faint";// status colour of the pill dot                         golden header.dot
  readonly place: { full: string; short: string;
                    /** (T1140) the full name for a screen reader where the row shows it under the water's ("Drop the repeat") */
                    aria?: string } | null;  // two candidates; the component shows full if ≤2 lines else short (fitLabel)
  // no action: golden header.action (Map, Parts) is dropped — owner call 3 (T71 Map, T150 Parts); the Map view lists parts
  readonly tabs: readonly { tab: Tab; label: string }[];   // golden header.tabs; (T42) outside B.C. the Keep tab alone
  /** (T841) the classified-water badge ("Class II"), `classBadge.ts`; absent: none (not classified, or look A out of period) */
  readonly classed?: ClassBadgeVM;
  /** (T1140) on a part of a water the map lists as several, where another part has other rules (`header.ts`
   *  `partsOthersOf`): "Other parts have different rules", the line that opens the list of parts. Absent:
   *  a water of one part (its header is unchanged), or no other part with other rules. Never a part count. */
  readonly others?: string;
}

// ── 2.2 Keep tab (prototype buildKeep) ─────────────────────────────────────────────────────────────────────────────
export interface KeepVM {
  readonly order: readonly KeepBlock[];     // the draw order, = golden keep.order
  readonly strip: StripVM | null;
  readonly inherited: InheritedVM | null;
  readonly banner: BannerVM | null;         // only on a closed day
  readonly groups: readonly GroupVM[];      // every article.row.ledger.g28 (a row with group.headline)
  readonly plainRows: readonly PlainRowVM[];// a row page v36 draws without a card
  readonly otherFish: readonly OtherFishRowVM[] | null;
  /** (T21) under the Other fish list, one line per status word a row shows (release, closed), in the glossary's own plain
   *  words with its ⓘ (prototype round UR6 `okey`); [] when no row shows either */
  readonly otherFishKey: readonly OtherFishKeyVM[];
  readonly caveats: readonly CaveatVM[];    // top caveat blocks, in draw order (T15b)
  readonly possession: PossessionVM | null; // (T15)
  readonly whereNot: WhereNotVM | null;
  readonly outside: string | null;          // words.OUTSIDE_BC (page v36 renderCard foot) (T42)
  /** (T810 N, S) the trout and char table (`trout.ts` `troutOf`), or its refusal; null: the cell has none, or the day is
   *  closed. ABSENT only on the two edges with no card (outside B.C., tidal water). The one trout path (no old card). */
  readonly trout?: TroutVM | TroutRefusedVM | null;
  /** (T892) the trout fold row's line in the one table when EVERY row of today's trout table rests on the same waters'
   *  rows carried down to their tributaries ("Bella Coola River’s rule for its tributaries", sheets/trout.ts `troutFrom`).
   *  Kept beside the table, never in it: the table's words are Python's (T810). Absent: none, or only some rows. */
  readonly troutFrom?: string;
  /** (T1881) the trout table's kept-elsewhere sentences (`TroutVM.elsewhere`, same order and words) where one names a page's
   *  map: that page is a link to the book. Kept beside the table as `troutFrom` is. Absent: no sentence names a page. */
  readonly troutAway?: readonly Line[];
  /** (T1563) the licence documents the whole Salmon group needs (the display frame's `salmon_stamps`), as lines "You need <stamp ›> <when>"
   *  for the Salmon card's head; absent: none (a tidal water, or a release before T1563) */
  readonly salmonStamps?: readonly Line[];
}
export type KeepBlock = "strip" | "inherited" | "banner" | { caveat: number } | { group: number } | { plain: number } | "otherFish" | "possession" | "whereNot"
  | "outside" | "trout";

// ── (T810 N) the trout and char table (trout-table-contract.md 2.3, 2.12): every text the payload's, drawn unchanged ──
/** One band of a keep box's right column ("up to the 5", "only 3", "only 1 of these 4"), over rows `from`..`to`; `date`:
 *  the small line under its white box (`DateSet.band`; a nested band's is always null: the date set names no nested band). */
export interface TroutBandVM { readonly from: number; readonly to: number; readonly text: string;
  readonly kind: "upto" | "own" | "shared" | "possession" | "size"; readonly date: string | null }
/** One fish row. `split` (trout 5): a merged hatchery+wild row ("… if wild"), never with an origin or a label. `origin` null on a plain row AND on a merged twin (trout 4: key = the fish, its first line "<size> if
 *  wild"); `date`: its own last line (`DateSet.row`); `coming`: its sheet's coming-change sentences (`DateSet.sheet`);
 *  `a11y`: its screen-reader label (payload texts in payload order, joined by ". "). `tag` (T907): the row's tributary
 *  source as a tag beside its name, in the box tag's look ("Lake’s rule"), Python's words (`TRow.tag`, "Trout Lake’s
 *  tributaries"); null: none (or a release from before T907, whose rows carry only `TRow.down`, which this app no longer
 *  draws: owner 2026-11-19 ~06:55, "simialr to how it has "this water"", instead of the grey line). */
export interface TroutRowVM {
  readonly key: string; readonly fish: string; readonly name: string; readonly origin: "hatchery" | "wild" | null;
  readonly label: string | null; readonly split: boolean; readonly tag: string | null; readonly sub: string | null; readonly lines: readonly string[]; readonly quiet: readonly string[];
  /** (T1563) the licence documents this row's fish need, as lines "You need <stamp ›> <when>" (`tree.ts` `stampLine`), each said
   *  under the first row that has it; a stamp an earlier row of the table already said is left out. [] where none */
  readonly stamps: readonly Line[];
  readonly src: readonly number[]; readonly sheet: FishSheet; readonly coming: readonly string[]; readonly date: string | null;
  readonly a11y: string;
}
/** A keep box, or the Release / Closed group under them; `date`: the strip date, or the column date under the word. */
export interface TroutBoxVM {
  readonly kind: "keep" | "release" | "closed"; readonly head: string; readonly label: string | null; readonly strip: string | null;
  /** (T810 G2 Q4) the possession every row shares, drawn on its own line under the box's top line (keep only) */
  readonly possession: string | null;
  readonly tag: string | null; readonly date: string | null; readonly rows: readonly TroutRowVM[]; readonly bands: readonly TroutBandVM[];
  /** (trout 4) the nested bands (`Box.inner`, kind "shared" / "size"): each over 2+ rows inside ONE band (never that band
   *  whole), none overlapping; drawn inside its band's white box. [] on a release or closed box. */
  readonly inner: readonly TroutBandVM[];
}
/** The table under the Trout and char entry. `top.lead` has its day slot filled; `top.sub` (trout 4): the exception, drawn
 *  as the lead's subtitle (the full sentence is `lead + ", " + sub`); `card`: the card-level date (`DateSet.card`), the
 *  grey line under the top line; `fold`:
 *  the entry's folded row (`name` the app's entry word); the links are the app's navigation words, null where hidden. */
export interface TroutVM {
  readonly kind: "table";
  readonly top: { readonly lead: string; readonly sub: string | null; readonly second: string | null; readonly date: string | null };
  readonly card: string | null;
  readonly fold: { readonly name: string; readonly value: string; readonly tone: "keep" | "release" | "closed" | "none"; readonly date: string | null };
  readonly hatchLink: string | null;
  readonly boxes: readonly TroutBoxVM[];
  readonly together: Together | null;
  readonly year: YearBar | null;
  readonly elsewhere: readonly string[]; readonly elsewhereLink: string | null;
  readonly src: readonly number[];
  /** the rows-frame rows the table replaces (Q-D4): drawn nowhere else */
  readonly covers: readonly number[];
}
/** A trout frame that broke the contract (`trout.ts` `checkTrout`): reported, no table drawn; `covers` still names the rows
 *  it would have replaced (never drawn by the old card instead). */
export interface TroutRefusedVM { readonly kind: "refused"; readonly why: string; readonly covers: readonly number[] }
/** `also` (T670 K1): the sentences after the lead — fish whose possession differs, then the water's own possession limits —
 *  drawn under the row; `value` is "" when the water's own limits are the only possession rules. */
export interface PossessionVM { readonly label: string; readonly value: string; readonly says: string; readonly also: readonly string[];
  readonly rule: RuleKey; readonly term: "possession_quota"; readonly open: SheetKey }

/** page v36 waterStrip0 + prototype flagBar / flagLegend / snap runsOf */
export interface StripVM {
  readonly status: "open" | "closed";        // golden keep.strip.statusClass (tidal/outside → StripVM null)
  readonly line: readonly { kind: "status" | "when" | "soon" | "soonOpen" | "later"; text: string }[];
  /** (T1944) "No ice fishing", on an open winter day where the book bans it (`ice.ts`); absent: not said at the top */
  readonly ice?: string;
  readonly runs: readonly { bits: number | null; days: number }[];   // per-day display_frame.strip over the VIEWED year, run-length (golden bar[].flex)
  readonly todayAt: number;                 // bookIndex(day)/365 → the marker
  readonly months: readonly string[];       // words.MONTH1
  readonly legend: readonly { bit: number; mark: "✓" | "✕" | null; label: string }[];   // golden text = (mark ? mark + " " : "") + label
}

/** page v36 inheritedHtml */
export interface InheritedVM { readonly label: string; readonly lines: readonly { says: Line; caution: string | null }[] }

/** page v36 closersAt / closedBanner; prototype dedupe */
export interface BannerVM {
  readonly kind: "closed" | "tidal";
  readonly big: readonly string[];          // headline phrases left after "say each sentence once" (often empty)
  readonly paras: readonly string[];
  readonly chain: readonly { text: string; scope: string; rule: RuleKey; book: Line;
    /** (T1611) the areas this outright closure (`closingAreas` form "in") closes the part by, by name; absent: none named */
    areas?: readonly string[];
    /** (T1811) who made this closure, when it is a local authority's and not the synopsis's (`facts.cited.body`); absent: the synopsis */
    by?: string;
    /** (T1988) who may open this closure, in the closure's own first words ("Closed unless opened by Parks Canada"); absent: nobody may */
    unless?: string;
    /** (T1052) what the line's Source links are about for a screen reader, where `text` is too long to name it ("Nelson
     *  Creek’s row"); absent: `text` */
    about?: string }[];  // .closechain li
  readonly reopen: { text: string; day: Day } | null;  // (T1344) said as words only: no link, the day never moves by a tap in the card
  readonly merged: { label: string; items: readonly { text: string; level: string | null; rule: RuleKey | null; book: Line }[] } | null;   // page v36 mergedHtml
  /** (T1820) DFO closes the water (a finfish closure): when the app last checked with DFO; the banner's Source line is DFO's page */
  readonly dfo?: { readonly checked: string | null };
  /** (T1658) the paragraph (one of `paras`) that says DFO's finfish closure keeps the water closed past the book's day */
  readonly dfoLine?: string;
  /** (T1052) the closure(s) here close the salmon too, by the same rule, all year (`closedWithSalmon`): the banner says it
   *  for both and the Salmon row of the species list is not drawn. (T1126) Also for part of the year: then no `schedule`,
   *  both calendars stay. Absent: the banner speaks for game fish only. */
  readonly salmon?: true;
  /** (T1207, owner 2026-11-26 "One block "Salmon and game fish" with one year bar") present exactly when `salmon` is and the closure stands all year: the ONE
   *  status block the Keep tab draws for both fish in place of the Salmon block and the Game fish block: its name and the
   *  tag of whose rule closes it (the rule book: `closedWithSalmon` joins only closures the book makes). Absent: two blocks. */
  readonly schedule?: { readonly title: string; readonly tag: string; readonly label: string };
}

/** prototype per-article block; page v36 cardBlock / treeBlock / rowTitle / scopeBadge */
export interface GroupVM {
  readonly row: number;                     // index into rows frame rows[]
  /** (T892) the group's sheet names a deciding step "<that water> · its tributaries" for all its fish: its fold row in
   *  the one table says so ("Duck Lake’s rule for its tributaries", flow.ts `downLine`). Absent: none. */
  readonly from?: string;
  readonly title: string;                   // page v36 rowTitle(row)
  readonly scope: string | null;            // head kicker, null when moved to the share (moveTag)
  readonly head: GroupHeadVM;
  readonly origin: OriginVM | null;         // the .ghd.gsub block
  readonly year: { label: string; says: string } | null;   // the .gyear year window (plainrow.ts yearWindowOf), under the head
  readonly tree: readonly TreeNodeVM[] | null;   // root's children when header.tier === tree[0].id, else tree[]
  readonly notKept: readonly NotKeptVM[];
  readonly worked: { label: string; says: string | null; lines: readonly { at: "here" | "elsewhere"; q: string; a: string }[] } | null;   // q carries ":" for at=here
  readonly more: { text: string; open: SheetKey };   // "See every regulation line ›" → src:r<i>
}
export interface GroupHeadVM {
  readonly form: "a" | "b" | null;          // a REGION total over a stream share; null otherwise
  readonly rootTier: string | null;         // header.tier id
  readonly lead: Line | null;               // form a: headline words with its n big
  readonly leadN: number | null;            // the share lead's number; golden head.leadN is its string form
  readonly words: Line;                     // the root tier's words, its n big
  readonly ofTotal: boolean;                // form a: words prefixed by words.OF_THE
  readonly whyHere: string | null;          // root why_here (cap)
  readonly shareOf: Line | null;            // form b only: "↳ " + shortOf(relTier)
  readonly terms: readonly string[];        // the daily_quota ⓘ
  readonly nolimit: boolean;
  readonly exception: string | null;        // (T479) "This water’s own limit": the root tier's over_region; null: none
  /** (T481) under a region's total, where it is first shown: "Fishing more than one water today? ›" (the row's `multi:r<row>`
   *  sheet); null: the total is a water's own, or there is none */
  readonly multi?: Line | null;
}
export interface OriginVM { readonly says: Line; readonly tag: string | null; readonly howtell: boolean; readonly book: Line }

/** prototype tnode / tierH / tierWords / kt */
export type TreeNodeVM = TierVM | KindVM | ReleaseRowVM;
export interface TierVM {
  readonly t: "tier"; readonly tier: "total" | "own" | "share" | "count" | "size"; readonly tid: string;
  readonly kicker: string | null;           // the moved scope tag over the share (tagShare); null when folded
  readonly exception: string | null;        // (T479) "This water’s own limit": the stored tier's over_region; null: none
  readonly line: Line;                      // tierWords: boldN(says, n) + size extra's 2nd number "big2" + root ⓘ + book.
                                            // (T18) folded: [] — or, with no tier origin, the tier's fresh Rule book link alone
  readonly folded: boolean;                 // (T18, v38 int1) form a's share that says no more than the head's lead: no kicker, no words
  readonly relation: string | null;         // (T18, rows 28) an own tier's relation to the share and the total (nbsp'd), under its line
  readonly sub: string | null;              // own tier: cap(why_here)
  readonly origin: OriginVM | null;         // tier.origin with How to tell and the root's book when group.origin is null
  readonly band: boolean;                   // tier === "size": the tinted SizeBand wraps this node
  readonly children: readonly TreeNodeVM[];
}
/**
 * (T480, owner 2026-11-07: "Why is size written now in 2 different styles? We need to commit to a single style.") A
 * kind's size, every form in ONE style: the size words in a chip, what happens outside it as plain words beside it. All
 * three are the store's words laid out (`size_rule` "must be 60 cm (24 in) or longer; release any shorter" → chip "60 cm
 * (24 in) or longer" + then "release any shorter"; a slot's "release any between …" → lead "release any" + chip "between
 * …"; a `detail` size → the chip alone). `def`: the steelhead's DEFINITION (what counts as one here — "rainbow trout over
 * 50 cm (20 in)"), not a limit: lead `WORDS.COUNTS_AS_STEELHEAD`, its ⓘ after the chip.
 */
export interface SizeVM {
  /** the whole words as stored (nbsp'd): the row's accessible text and the SEO page's */
  readonly text: string;
  readonly lead: string | null;
  readonly chip: string;
  readonly then: string | null;
  /** the store's `size_rule` (a rule on the count line it hangs from) */
  readonly rule: boolean;
  readonly def: boolean;
}
export interface KindVM {
  readonly t: "kind"; readonly kind: string; readonly species: readonly string[];
  readonly folded: boolean; readonly zero: boolean;
  readonly says: Line | null;               // null when folded; boldN(says, n) (no bold when n===0); + "How to tell ›" for hatchery-only steelhead
  readonly size: SizeVM | null;             // (T480) the one size style: words, the chip, its consequence
  readonly qualifiers: string | null;       // sizeOf(detail).q joined ", " (a definition's words are in its chip instead)
  readonly pictures: readonly FishPicVM[];  // FIRST after the sentence + chip
  readonly also: readonly string[];         // also_counts[].says (cap)
  readonly duty: Line | null;               // duties.map(dutyWords).join(" · ") + link "Steelhead stamp ›" {tab:"licence"}
  readonly stamps: readonly Line[];         // (rows 31) one per stored stamp: "You need" + link "<name> ›" {tab:"licence"} + when
  readonly presence: Line | null;           // presOf(k).says + ⓘ steelhead
}
export interface ReleaseRowVM { readonly t: "release"; readonly names: string; readonly pictures: readonly FishPicVM[] }
/** caption "Brook trout ›"; sil: no image. name: fishName(c) — a11y "What a <name> looks like". */
export type FishPicVM = { readonly code: string; readonly name: string; readonly caption: string; readonly open: SheetKey; readonly sil: false } | { readonly code: string; readonly name: string; readonly sil: true };
export interface NotKeptVM { readonly status: "closed" | "release"; readonly says: string;
  /** (T475 ask 2) the glossary term the line's ⓘ opens (a closed fish: what an accidental hook means); null: none */
  readonly term: string | null; readonly whose: Line; readonly mark: "✕" | null; readonly presence: Line | null; readonly pictures: readonly FishPicVM[];
  /** (rows 31) one line per stored stamp of a released fish, drawn after its pictures */
  readonly stamps: readonly Line[] }
export interface PlainRowVM {                                         // golden keep.plainRows (T19b)
  readonly row: number; readonly title: string;
  readonly pill: { kind: "release" | "closed"; text: string; term: string } | null;
  readonly scope: string | null; readonly sum: string | null;
  readonly week: { status: string | null; says: string; parts: readonly { days: string; says: string; today: boolean; book: Line }[]; notes: readonly Line[] } | null;   // (T19b) + status, notes (page v36 weekHtml)
  readonly presence: Line | null; readonly names: string | null;
  readonly whichFish: string | null;        // (T19b) the folded "Which fish (N)" label when the names are > 5, else null
  readonly release: { names: string; pictures: readonly FishPicVM[] } | null;   // prototype krel28
  readonly ladder: LadderVM; readonly more: { text: string; open: SheetKey };
}
export interface LadderVM {                                           // "How this was decided" (page v36 ladderHtml)
  readonly label: string;
  readonly sections: readonly { q: string | null; result: string | null; steps: readonly LadderStepVM[] }[];   // q null: the members form (T36's other: sheet)
  readonly lost: readonly { text: string; status: string; rule: RuleKey; book: Line }[];
  /** (T216) the angler's explanation, in layers (base → this water → exceptions); the Keep form only (story.ts) */
  readonly story?: DecidedStoryVM;
  /** (T883, proposal) the fish sheet's "How this was decided": the steps in order, then the answer (flow.ts) */
  readonly flow?: FlowVM;
  /** (T883 item 2, owner 2026-12-16 "B: Python steps + region (Rec.)") the rail the fish sheet DRAWS: Python's steps
   *  (`Decided.decided`) with the row's answer line under the last; one rail per set of the row's fish Python decided
   *  alike, each named (`fish`) where there are several. Absent: a row of no fish (Python decides per fish), `flow` is drawn. */
  readonly rails?: readonly FlowRailVM[];
}
/** (T883 item 2) one rail of a fish sheet: `fish` "For largemouth bass and smallmouth bass" where the row has several, else null */
export interface FlowRailVM { readonly fish: string | null; readonly flow: FlowVM }
/** (T883, proposal) one step of a fish's "How this was decided": who says it (kicker), the rule's words, what it did
 *  (none for the rule that sets the answer: the answer line says it), and its printed page ("p.21 ↗"). */
export interface FlowStepVM {
  readonly kicker: string; readonly says: Line; readonly tag: string | null;
  /** won: it holds; lost: replaced or lifted (greyed); quiet: changed nothing (folded); note: a restatement (review 6) */
  readonly tone: "won" | "lost" | "quiet" | "note"; readonly book: Line; readonly rule: RuleKey | null;
  /** the same kicker as the step before: drawn once (the page moves to the words' line) */
  readonly repeat?: true;
  /** a weekday part in force on the viewed day: its tag ("Today" / the weekday) in the accent, the word never colour alone */
  readonly today?: true;
  /** the data's restates notes under the step (the combined-quota note) */
  readonly notes?: readonly string[];
}
/** (T883, proposal) every fish sheet's "How this was decided", trout and other fish alike: the steps that made the
 *  answer in reading order (base → this water → what narrows it, a replaced rule in its place, quietly), the answer, the
 *  other rules (possession, duties) one line each, and the rules that changed nothing (folded). */
export interface FlowVM {
  readonly steps: readonly FlowStepVM[];
  /** the answer line at the rail's end, whole ("So: Release every one here.") */
  readonly result: string | null;
  readonly other: readonly FlowStepVM[]; readonly otherHead: string;
  readonly quiet: readonly FlowStepVM[]; readonly quietHead: string;
  /** (T892) the waters a deciding step names "<that water> · its tributaries", when they hold for every fish of the row:
   *  what the Keep tab's table row says (flow.ts `downLine`). Absent: none. */
  readonly down?: readonly string[];
}
/** (T216) "How this was decided" for an angler: which rules applied today, layer by layer, what each did and why. */
export interface DecidedStoryVM {
  readonly intro: string;
  readonly notes: readonly string[];          // a two-region stretch, tidal water
  readonly layers: readonly DecidedLayerVM[];
  readonly answer: string | null;             // "Today’s answer: Closed here."
}
export interface DecidedLayerVM { readonly n: number; readonly head: string; readonly steps: readonly DecidedStepVM[] }
export interface DecidedStepVM {
  readonly says: Line;                        // the rule's plain sentence (the ladder's words)
  readonly verdict: string;                   // "Sets the answer", "Replaced", "Lifted here" …
  readonly tone: "won" | "lost" | "same";
  readonly why: string;                       // plain words: stricter wins, closures beat openings, the water's own rule …
  readonly where: readonly string[];          // on part of the water, federal, DFO
  readonly book: Line;                        // this rule's printed page
  readonly by: Line;                          // the rule that beat / lifted it, with its printed page; [] for none
  readonly rule: RuleKey;
}
export interface CaveatVM {                                           // page v36 inPartHtml / sideHtml / anglerClosures / timedHtml / uncertainHtml (T15b)
  /** (T796) `note`: a section's note from the release (core `section_note`), Python's own sentence as `title`, no items */
  readonly kind: "note" | "partclosed" | "inpart" | "side" | "angler" | "timed" | "place" | "soon"; readonly hot: boolean;
  readonly title: string; readonly calm: string | null;
  readonly items: readonly CaveatItemVM[]; readonly later: readonly CaveatItemVM[] | null;
  /** (T208, inpart) the distinct area tags of its items ("Outlet area only (see map 1)"), drawn on the folded head; `areaNow`:
   *  an area rule is in force on the day, so the block opens unfolded. Absent when no item has an area. */
  readonly areas?: readonly string[]; readonly areaNow?: boolean;
  /** (T1722, place) the area is land the map draws in the park green, so the block's bar wears it as the area's tag does. Absent: the bar's own colour. */
  readonly land?: "park";
}
export interface CaveatItemVM { readonly what: Line; readonly where: string | null; readonly rule: RuleKey | null; readonly fish: string | null; readonly book: Line;
  /** (T208) a rule held on an undrawn part of the water that the book shows on a map ("Outlet area only (see map 1)"): `what`
   *  stays the rule's own words (the golden's); the component draws the tag before it and sets the item apart. `map`: the link to the synopsis page that shows it. */
  readonly area?: { readonly tag: string; readonly map: Line | null };
  /** (T372) a salmon caveat item's DFO words for its place (limits, sizes, notes, gear), each a line under it */
  readonly detail?: readonly string[];
  /** (T898) a closure of every day from `after` minutes after sunset to `before` minutes before sunrise: the moment's stored
   *  hours window (the pipeline's `solar` + `offset_min` ends), so a screen gives the day's real times without reading
   *  `where`. Absent for any other item. */
  readonly daylight?: { readonly after: number; readonly before: number } }

export interface OtherFishKeyVM { readonly status: "release" | "closed"; readonly says: string; readonly term: string }
export interface OtherFishRowVM{ readonly thumb: string | null; readonly name: string; readonly value: string;
  readonly tone: "keep" | "release" | "closed" | "nolimit";   // decided in core, never the component
  readonly week: string | null; readonly sizeHint: string | null; readonly open: SheetKey;   // open = `other:o${i}`
  /** (T1877) the last day of a limit that ends while the water stays open ("until Jul 2, then release"), under the name;
   *  absent: it runs all year, or ends only when the whole water closes (the top of the page says that day) */
  readonly until?: string;
  /** (T797 E5) the row's stored sizes, each a line under its name ("Only 1 over 90 cm."); (T1873) the lengths that must
   *  go back come first ("30 cm or longer. Only 1 over 45 cm."); absent: none */
  readonly sizes?: readonly string[];
  /** (T1031) what the row's picture opens: its species sheet on Identification (`other:o${i}|id`); absent: no picture */
  readonly id?: SheetKey;
  /** (rows 32) the row's stored `stamps`, each a tree.ts stampLine ("You need <document ›> <when>"), drawn under the row */
  readonly stamps: readonly Line[];
  /** (T670 K2) the row's fish its number does not hold for — released or closed by their own rule (the store's "back"
   *  conditions), each in the rule's stored sentence; drawn under the row, in the status colour. [] for none */
  readonly back: readonly { readonly status: "release" | "closed"; readonly says: string; readonly rule: RuleKey }[];
  /** (T892) the row's answer rests on another water's row carried down to its tributaries — the sheet's "<that water> ·
   *  its tributaries" step — said under the name ("Kootenay River’s rule for its tributaries", flow.ts `downLine`).
   *  Absent: the water's own rules, its region's, or B.C.'s. */
  readonly from?: string }
export interface WhereNotVM { readonly heading: string; readonly scope: string | null; readonly items: readonly { text: Line; rule: RuleKey }[] }

// ── 2.3 Gear tab (prototype buildGear; page v36 gearParts) ─────────────────────────────────────────────────────────
export interface GearVM {
  readonly closed: string | null;           // closedUntil() — then nothing else
  /** (T30, D20 b) on a water the strip does not govern (tidal): the Keep banner's paragraphs under `closed` (its headline) */
  readonly closedMore: readonly string[];
  readonly day: string | null;              // dayLine() (golden gear.day; null on a closed day)
  readonly mode: { value: string; terms: readonly string[]; changes: readonly ChangeVM[]; src: SourceLineVM | null } | null;
  readonly lines: readonly GearLineVM[];    // Lines · Hooks · Weight on the line, only parts the summary sentence names
  readonly bait: BaitVM | null;
  /** (T900) the section's ONE source line: every row's and the Bait item's rules together, drawn once under the section
   *  instead of under each row (`srcs:gear` opens the Sources sheet of all of them); null on a day with no items */
  readonly src: SourceLineVM | null;
}
export interface GearLineVM { readonly k: "lines" | "hook" | "weight"; readonly label: string; readonly values: readonly string[]; readonly terms: readonly string[]; readonly changes: readonly ChangeVM[]; readonly src: SourceLineVM | null;
  /** (T30) the ⓘ after each value (`terms` is their union): one id an ⓘ, two or more one "What these words mean" */
  readonly valueTerms: readonly (readonly string[])[] }
export interface ChangeVM { readonly chip: "Now" | "Next"; readonly when: string; readonly says: string; readonly inForce: boolean;
  /** (T1670) in force on the page's day, in words that name it ("· applies on May 15") */
  readonly mark?: string }
export interface SourceLineVM {
  readonly who: string;                     // includes the trailing " ›" exactly as golden
  readonly aria: string;
  readonly open: SheetKey;                  // srcs:…
  readonly keys: readonly RuleKey[];        // feeds the srcs: sheet
  /** (T215) `box`: the cited rows on that PDF page (the rules' `book_box`), for the opened PDF's highlight */
  readonly pages: readonly { printed: number; pdf: number; box?: readonly BookBox[];
    /** (T2123) the water's own rule-book page, marked "(this water)" as at the foot of the page */ own?: true }[];
}
export interface BaitVM { readonly label: string; readonly notes: readonly Line[];
  readonly list: YesNoVM; readonly src: SourceLineVM | null }
export type YesNoVM = readonly { col: "ok" | "no"; head: "Allowed" | "Not allowed";
  /** (T900) a "Not allowed" column of bare names (no note, no ⓘ; three or more) is drawn as one wrapped line, not a row each */
  inline: boolean;
  /** (T35) terms: glossary ids for an ⓘ after the name (the set_line ⓘ on an allowed "Set lines"); [] for none */
  /** (T922) `notes`: one capitalised, full-stopped sentence per condition; [] for none */
  items: readonly { mark: "✓" | "✕"; name: string; notes: readonly string[]; terms: readonly string[] }[] }[];

// ── 2.4 Methods tab ────────────────────────────────────────────────────────────────────────────────────────────────
export interface MethodsVM {
  readonly closed: string | null;
  readonly closedMore: readonly string[];   // (T30/T32) as GearVM.closedMore
  readonly ways: { label: string; list: YesNoVM; src: SourceLineVM | null } | null;
  readonly boats: { label: string; items: readonly string[]; src: SourceLineVM | null } | null;
  readonly reference: { label: "Reference"; title: string; sub: string; groups: readonly { head: string; items: readonly string[] }[]; src: SourceLineVM | null } | null;
}

// ── 2.5 Licence tab (prototype licence(); page v36 licParts) ────────────────────────────────────────────────────────
export interface LicenceVM {
  readonly question: string | null; readonly questionTerms: readonly string[];
  readonly axes: readonly { axis: "age" | "res"; aria: string; options: readonly { value: string; text: string; checked: boolean }[] }[];
  readonly label: string;                   // static licence.profile_labels[profileIx]
  readonly blocks: readonly LicenceBlockVM[];          // draw order (no source line: owner 2026-11-04)
}
export interface NeedItemVM { readonly name: string; readonly terms: readonly string[]; readonly when: string; readonly price: string | null;
  /** (T670 G7, RULINGS Li13) how the book sells this document here, for this angler: each p.7 classified-water licence
   *  term the stored answer carries, in the book's words (`verbatim`); [] for none */
  readonly book: readonly string[];
  /** (T973, owner 2026-11-20 13:22) a Classified Waters unit carried through a water whose own line prints none: why it
   *  may not apply, behind a fold; absent on every other row */
  readonly why?: string;
  /** (T1940, owner 2026-12-24, q-words-97) where the class comes from, when the law says it and the water's own book line
   *  does not: the words behind a closed line, the law's page under them (`tabSources.classLawSourcesOf`) */
  readonly law?: string;
  /** (T2144) the link that sells it and says today's price, on its own line: the basic licence's row (else the last priced one) */
  readonly buy?: { readonly label: string; readonly url: string };
  /** (T2205) THE CARD'S OWN VIEW OF THE ROW, beside the whole words above. `short`: what the card says under the name, without what its
   *  heading has said ("You need", "Also, only if…"); null: nothing left to say; absent: `when` as it is */
  readonly short?: string | null;
  /** the price in pieces, the yearly one first; absent: none */
  readonly prices?: readonly PriceVM[];
  /** the fish whose picture stands beside it: a code of the fish art */
  readonly fish?: string;
  /** the closed line `book` stands behind; absent: `book` is drawn open (a limit on a visitor's licence is never hidden) */
  readonly bookFold?: string;
  /** several documents bought together, a line each; absent: the name says it */
  readonly each?: readonly { readonly name: string; readonly prices: readonly PriceVM[] }[] }
export interface PriceVM { readonly amount: string; readonly per: string }
/** `onRow` (T2205): a row of the list says all of this box, so the cards leave it out */
export type LicenceBlockVM =
  | { cls: "classbox"; head: string; terms: readonly string[]; body: string; why?: string; law?: string; onRow?: true }
  | { cls: "classbox youth"; head: string; terms: readonly string[]; body: string; onRow?: true }
  | { cls: "flag"; text: string } | { cls: "scopenote"; text: string }
  | { cls: "needs"; label: string; items: readonly NeedItemVM[]; onlyIf: { label: string; items: readonly NeedItemVM[] } | null; priceNote: string | null }
  | { cls: "paper"; lead: string; strong: string; tail: string }
  | { cls: "nymbox"; label: string; says: string; note: string }
  | { cls: "muted"; text: string }
  | { cls: "lostlist lopen"; label: string; cards: readonly { forWho: string; label: string; paths: readonly string[] }[] };

// ── 2.6 Sheets ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** a list item: its words, then (bold, in ink) the words it stresses — the prototype's `ul.posx li b` */
export interface ListItem { readonly line: Line; readonly strong: string | null }
export interface SheetVM { readonly key: SheetKey; readonly title: string; readonly sub: string | null; readonly blocks: readonly SheetBlock[];
  /** (T1031) THE SPECIES SHEET's tabs, "Identification | Sources": `blocks` are the selected tab's (`on`); each tab is its
   *  own key, so a tab press opens that key in this sheet's place (one sheet however reached; a deep link names its tab).
   *  Absent: a sheet with no tabs. */
  readonly tabs?: readonly SheetTabVM[] }
/** (T1031) one tab of a sheet: its words, the key it opens, whether it is the one drawn */
export interface SheetTabVM { readonly label: string; readonly open: SheetKey; readonly on: boolean }
export type SheetBlock =
  | { k: "para"; text: Line; tone?: "plain" | "small" | "note" | "mono" }   // mono (T36): the rule sheet's key + fields JSON        // note = "⚑ …" rule notes
  | { k: "example"; text: Line }
  | { k: "head"; text: string }
  | { k: "quote"; text: string }
  | { k: "list"; items: readonly ListItem[]; ordered?: false; tone?: "small" }   // small: the possession examples (.posx)
  | { k: "fold"; summary: string; body: readonly SheetBlock[]; open: false }   // ALWAYS closed by default
  | { k: "term"; id: string; title: string; body: readonly SheetBlock[] }
  | { k: "rule"; title: string; level: string; applies: readonly string[]; book: Line; open: SheetKey;
      /** (T1559) the book's exact words, drawn quoted under the title */
      quote?: string }
  | { k: "value"; text: Line }
  | { k: "weekBox"; day: string; scope: string | null; status: string; says: string }
  | { k: "ladder"; q: string | null; result: string | null; steps: readonly LadderStepVM[] }
  /** (T883, proposal) "How this was decided" as one flow, the same on every fish sheet */
  | { k: "flow"; flow: FlowVM }
  | { k: "sources"; groups: readonly { where: string; rows: readonly SourceRowVM[] }[];
      /** (T36) the "Overruled (N)" cards: drawn as page v36 srcCard (quoted words, then whose, then the role), one group per card */
      overruled?: true }
  | { k: "pictures"; pics: readonly FishPicVM[] }
  | { k: "image"; code: string; file: string; alt: string; credit: string; width: number; height: number }
  /** (T344) a group's fish, one page each, swiped between ("Whitefish" → lake, mountain) */
  | { k: "swipe"; pages: readonly SheetVM[] }
  | { k: "adipose"; figures: readonly { variant: "wild" | "clipped"; caption: Line }[] }
  | { k: "pages"; line: Line }
  | { k: "source"; line: Line }
  | { k: "link"; line: Line }
  /** (T36) an other-fish row drawn as its Keep group (prototype g28 article): T37 draws it with the Keep tab's group component */
  | { k: "group"; group: GroupVM;
      /** false: the group's title is not drawn (the sheet's title says it) — the prototype drops a head title with no scope tag */
      titled: boolean;
      /** (T883) false: the card does not draw its "See every regulation line ›"; the sheet draws it after its flow */
      more?: false }
  /** (T36) the row's title with its scope tag run on (page v36 .rtitle + .scope: "Black crappie" "Region 2-wide") */
  | { k: "rowTitle"; title: string; scope: string | null };
export interface LadderStepVM { readonly level: string;
  readonly lines: readonly { text: Line; tag: string | null; rule: RuleKey | null; won: boolean; applies: readonly string[]; book: Line; today?: boolean; days?: string;
    notes?: readonly string[] }[] }   // (T19b) notes: the data's restates notes under a winning line (prototype buildKeep rnote)
export interface SourceRowVM { readonly key: RuleKey | null; readonly title: string | null; readonly quote: string; readonly role: string; readonly book: Line;
  /** (T36) an overruled card: the rule's ⚑ notes, and whether it reached this water through a tributary or from downstream (ⓘ tributaries) */
  readonly notes?: readonly string[]; readonly trib?: boolean;
  /** (T1496, owner 2026-12-10 "B: all folded") a DFO source's plain summary line, said OUTSIDE DFO's words ("Region 2 · Chehalis
   *  River: 2 rules for chinook"), over the fold that holds them (`folded`: starts closed) */
  readonly sum?: string; readonly folded?: true }
export interface SheetCtx { readonly inp: RegsInputs; readonly page: Omit<RegsPage, "sheet">; readonly today: Day;
  /** (T36 part 2) the page's hydrated answers (place, settled day, card model, fish manifest) the row sheets (src:, other:)
   *  read — page.ts hands its own; absent: those sheets are null */
  readonly env?: KeepEnv }
