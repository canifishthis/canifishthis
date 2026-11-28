/**
 * (T221, owner 2026-10-28 — a TRY) THE AT-A-GLANCE TABLE: the Keep tab's species list ("Other fish": picture, name, the
 * day's answer on the right) also carries the quota groups (Trout and char) and the DFO Salmon card as FOLDED rows —
 * each opening, in place, to its full card. This file words those two kinds of row; the component draws them beside the
 * Other fish rows it already has. (Owner 2026-10-28) a folded row says NO count — "5 a day" misread as the whole group's
 * answer — and a status word only where it is true for every row of the card ("closed", "check DFO"); else none.
 * (T227, owner 2026-10-28) A card that is one closed-all-year statement (Region 4's "no fishing for salmon … until
 * further notice") is a plain "closed" row with no Details: there is nothing more to see.
 */
import type { GroupVM, KeepVM, StripVM, TreeNodeVM, TroutVM } from "./regs/model";
import { RULE_BOOK } from "./sourceNames";
import { SALMON_WORDS, type SalmonBookVM, type SalmonCardVM, type SalmonStripVM } from "./salmon";

export const GLANCE_WORDS = {
  /** the table's head once it holds more than the other fish */
  head: "Species and limits",
  /** the fold's affordance, closed and open */
  show: "Details",
  hide: "Hide",
} as const;

/**
 * (T879, owner 2026-11-18 ~20:53, approved ~22:58) "Two headers, one table": both status blocks first, each named by the fish
 * it speaks for and tagged with whose rules they are, then ONE species list whose every row wears the same tag. The tag
 * words are these; a block's tag and its rows' tag are the same word, so a row is matched to its block by eye.
 */
export const SOURCE_WORDS = {
  /** a row's or a block's tag, by its rule source */
  tag: { dfo: "DFO", bc: "B.C." },
  /** a salmon bar some of whose days are the rule book's (core `SalmonSourceBy`) */
  salmonTag: { dfo: "DFO", both: `DFO + ${RULE_BOOK}`, book: RULE_BOOK },
  /** the two blocks' names, the tag beside each */
  salmon: "Salmon",
  game: "Game fish",
  /** (T1207) the ONE block's name where one closure shuts both for the whole year (`closedWithSalmon`); its tag is `salmonTag.book` */
  both: "Salmon and game fish",
  /** (T1207) what a screen reader says for the one block's header: both fish and the status */
  bothLabel: "Salmon and game fish: closed all year",
} as const;

/** (T531) the rule source a species row's answer comes from. */
export type SpeciesSource = "dfo" | "bc";

/** One folded row: the picture's code, the name, the status word true for the whole card (null: none) and its tone. */
export interface GlanceRowVM {
  /** (T531) whose rule answers this row: DFO's salmon feed, or the B.C. synopsis rules. (T879) The tag the row wears in the one list. */
  readonly source: SpeciesSource;
  readonly thumb: string | null;
  readonly name: string;
  readonly value: string | null;
  /** (T810 N) "none": the trout table's fold tone as shipped (`Fold.tone`, nothing to keep), taken with no mapping */
  readonly tone: "keep" | "release" | "closed" | "nolimit" | "none";
  /** (T810 N) the trout fold's small date beside its value (`DateSet.fold`, "until Mar 31"), drawn as shipped. Absent: none. */
  readonly date?: string;
  /** (T227) false: nothing more to see — a plain row, no "Details" (a water whose salmon are one closed-all-year line) */
  readonly fold?: boolean;
  /** (T759, owner 2026-11-15: "mark the folded row") the card carries a DFO issue banner: the folded row wears a small mark, so a banner inside is not missed. Absent: none. */
  readonly issue?: boolean;
  /** (T796, owner 2026-11-16 15:19: "we need to make sure it says where the closure is from") on a plain closed row
   *  (`fold` false) that is the rule book's closure: each closure's words (page, line, dates) and where it is from,
   *  said under the row — the card behind it is never drawn there */
  readonly book?: readonly SalmonBookVM[];
  /** (T892, owner 2026-11-19 "The table should say if it came from tributaries too..") the row's answer rests on another
   *  water's row carried down to its tributaries: one line under the name, the words core's (flow.ts `downLine`). Absent: none. */
  readonly from?: string;
}

/** The first picture a group's tree shows — a rainbow trout where the group has one (the picture anglers know it by). */
function thumbOf(nodes: readonly TreeNodeVM[]): string | null {
  const codes: string[] = [];
  const walk = (ns: readonly TreeNodeVM[]) => {
    for (const n of ns) {
      if (n.t === "tier") walk(n.children);
      else for (const p of n.pictures) if (!p.sil) codes.push(p.code);
    }
  };
  walk(nodes);
  return codes.includes("RB") ? "RB" : codes[0] ?? null;
}

/** A quota group's folded row: its title and picture, no count (owner 2026-10-28: a group's number misleads); (T892) its
 *  tributary line (`GroupVM.from`). */
export function groupGlance(g: GroupVM): GlanceRowVM {
  return { source: "bc", thumb: thumbOf(g.tree ?? []), name: g.title, value: null, tone: "keep", ...(g.from ? { from: g.from } : {}) };
}

/**
 * (T810 N) THE TROUT AND CHAR ENTRY'S FOLDED ROW, from the trout table: its value, tone and date
 * exactly as Python ships them (`Fold.value` "Up to 5", `Fold.tone`, `DateSet.fold`). The 2026-10-28 "a folded row says
 * no count" rule is lifted for the trout fold only (owner 2026-11-16 15:47: "the better text like 2 or 4 with expand
 * arrow"): the count is the table's own words, not a group's number. The picture: a rainbow trout where the table holds
 * one, else its first fish. (T892) `from`: `KeepVM.troutFrom`, the fold's tributary line.
 */
export function troutGlance(t: TroutVM, from?: string): GlanceRowVM {
  const fish = t.boxes.flatMap((b) => b.rows.map((r) => r.fish));
  return { source: "bc", thumb: fish.includes("RB") ? "RB" : fish[0] ?? null, name: t.fold.name, value: t.fold.value, tone: t.fold.tone,
           ...(t.fold.date !== null ? { date: t.fold.date } : {}), ...(from ? { from } : {}) };
}

/**
 * The Salmon card's folded row: its title, and its status word ("closed", "check DFO", "to be determined" …) only when every row of the
 * card has that status; else none. (T372, the trout way) an undrawn DFO place is the card's caveat, not its answer.
 */
export function salmonGlance(card: SalmonCardVM): GlanceRowVM {
  // (T759) a DFO issue banner lives inside the card: the row is marked, and a closed-all-year row still opens to it
  const issue = card.issues.length > 0;
  const mark = issue ? { issue: true as const } : {};
  if (card.closedOnly) return { source: "dfo", thumb: "CO", name: card.title, value: SALMON_WORDS.status.closed.toLowerCase(), tone: "closed", fold: issue, ...mark,
                                 ...(card.book.length ? { book: card.book } : {}) };
  const all = card.rows.map((r) => r.status);
  const s = all.length && all.every((x) => x === all[0]) ? all[0]! : null;
  if (s === null || s === "varies") return { source: "dfo", thumb: "CO", name: card.title, value: null, tone: "keep", ...mark };
  const word = SALMON_WORDS.status[s];
  // (T882) every row DFO's own "To be determined": the row says so, never "check DFO"
  const tbd = s === "check" && card.rows.every((r) => r.statusLabel === SALMON_WORDS.tbd.status);
  return { source: "dfo", thumb: "CO", name: card.title,
           value: tbd ? SALMON_WORDS.tbd.day : s === "check" ? word.replace(/^Check/, "check") : word.toLowerCase(),
           tone: s === "closed" ? "closed" : s === "release" ? "release" : "keep", ...mark };
}

/** (T531) The status a DFO block says when it has no year bar (a salmon row with no DFO calendar): the row's word, capital first; null: none. */
export function dfoBlockStatus(row: GlanceRowVM): string | null {
  return row.value ? row.value.charAt(0).toUpperCase() + row.value.slice(1) : null;
}

/**
 * (T1189, owner 2026-11-27 23:35 "S1, slimmer") THE CARD'S TWO FAMILY LINES: the Rules tab says what each family of fish is
 * today in one short line ("Salmon: open", "Trout & char: open, keep 2 a day"), the family the map shows first; the other
 * family's year block sits behind a fold. The names are the map switch's own (`SALMON_WORDS.toggle.rail`).
 *
 * The line is the ONE place a verdict is worded: the strip's open / closed decides first (a closed strip with a quota table
 * says closed), then the table's own tone (release only, closed, none to keep), then its quota; a next change the strip
 * announces rides on the line. The fold hides a block only when the block adds nothing but its year bar to the line
 * (`familyMore`): else it is open on arrival, and the reader can still shut it.
 */
export type MapFamily = "standard" | "salmon";
export const FAMILY_WORDS = {
  open: "open", closed: "closed", releaseOnly: "release only", varies: "varies",
  /** an open trout day with one daily quota: "open, keep 2 a day" */
  keep: (n: string) => `keep ${n} a day`,
  /** an open trout day whose table is not one quota ("2 or 5 a day", "Up to 4 brown, 20 brook"): the limits are the table's */
  limitsVary: "limits vary by fish",
  /** the salmon line while its card is on its way or could not come (the Try again is the card's own) */
  wait: { loading: "checking…", failed: "couldn’t load" },
} as const;

/** what the salmon side of the card is: its year bar, a bare DFO status, or still on its way / failed */
export type SalmonFamilyIn =
  | { readonly kind: "strip"; readonly strip: Pick<SalmonStripVM, "status" | "word" | "soon" | "runs">; readonly issue: boolean }
  | { readonly kind: "bare"; readonly row: Pick<GlanceRowVM, "value" | "tone" | "issue"> }
  | { readonly kind: "wait"; readonly state: "loading" | "failed" };
export interface FamilyFacts {
  readonly salmon: SalmonFamilyIn;
  readonly game: Pick<StripVM, "status" | "line" | "runs">;
  readonly trout: TroutVM | null;
  /** a timed or daylight-only closure is drawn under the game-fish bar */
  readonly timed: boolean;
}
export type FamilyMoreWhy =
  | "salmon-state" | "salmon-gear" | "salmon-notice" | "salmon-wait"
  | "trout-timed" | "trout-date" | "trout-release" | "trout-marks";

export interface FamilyLineVM {
  readonly family: MapFamily; readonly name: string; readonly word: string;
  /** the colour class: open, release only, closed, or any other answer (check DFO, varies, still loading, could not load) */
  readonly tone: "open" | "release" | "closed" | "unsure";
  /** why this family's block holds more than the line says (it is then open on arrival), else null */
  readonly more: FamilyMoreWhy | null;
}
/**
 * (T1189) DOES THE TAB DRAW THE TWO FAMILY LINES? Where the page has a game-fish bar to sit beside the salmon block and does not
 * say both fish in one closed-banner status block (`banner.schedule`). Where it does not (no game-fish bar: a closed water, an
 * outside or tidal page; or the one-block schedule) there is no second block to order, and the tab is as it was.
 */
export const familyApplies = (keep: Pick<KeepVM, "strip" | "order" | "banner">): boolean =>
  !!keep.strip && keep.order.includes("strip") && !keep.banner?.schedule;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** the game-fish bit marks of a run: release stripes 2, fly only 4, flies 8, bait ban 16 (closed is 1: the verdict's) */
const MARKS = 2 | 4 | 8 | 16;

/**
 * (T1189) DOES A FAMILY'S BLOCK HOLD MORE THAN ITS ONE LINE SAYS? The trigger that says so, or null when the block is
 * the year bar over a plain open / plain closed. Every trigger is a thing a reader must not find hidden by default:
 *   salmon-state   any answer but plain open / closed (release only, check DFO, varies, to be determined)
 *   salmon-gear    a bait / fly gear mark on the salmon bar
 *   salmon-notice  a live DFO notice on the card
 *   salmon-wait    the card is still coming or failed: its place holds the wait and the Try again
 *   trout-timed    a timed or daylight-only closure line under the bar
 *   trout-date     the table's date note ("until Mar 31, then …")
 *   trout-release  the table is release only or none to keep
 *   trout-marks    a release or gear mark on the game-fish bar
 * A next change ("closes Dec 5") is not one: the line carries it.
 */
export function familyMore(family: MapFamily, f: FamilyFacts): FamilyMoreWhy | null {
  if (family === "salmon") {
    const s = f.salmon;
    if (s.kind === "wait") return "salmon-wait";
    if (s.kind === "bare") return s.row.issue ? "salmon-notice" : s.row.tone === "release" || s.row.value === null || (s.row.value !== FAMILY_WORDS.open && s.row.value !== FAMILY_WORDS.closed) ? "salmon-state" : null;
    if (s.issue) return "salmon-notice";
    if (s.strip.status !== "open" && s.strip.status !== "closed") return "salmon-state";
    return s.strip.runs.some((r) => r.gear !== 0) ? "salmon-gear" : null;
  }
  if (f.timed) return "trout-timed";
  if (f.trout?.fold.date) return "trout-date";
  if (f.trout && (f.trout.fold.tone === "release" || f.trout.fold.tone === "none")) return "trout-release";
  return f.game.runs.some((r) => ((r.bits ?? 0) & MARKS) !== 0) ? "trout-marks" : null;
}

const soonOf = (t: { kind: string; text: string } | undefined | null) => (t ? `, ${lowerFirst(t.text)}` : "");

function salmonLine(s: SalmonFamilyIn): Pick<FamilyLineVM, "word" | "tone"> {
  if (s.kind === "wait") return { word: FAMILY_WORDS.wait[s.state], tone: "unsure" };
  if (s.kind === "bare") {
    const w = s.row.value ?? FAMILY_WORDS.varies;
    return { word: w, tone: s.row.tone === "closed" ? "closed" : s.row.tone === "release" ? "release" : s.row.value === FAMILY_WORDS.open ? "open" : "unsure" };
  }
  const st = s.strip.status;
  return { word: lowerFirst(s.strip.word) + soonOf(s.strip.soon), tone: st === "open" || st === "release" || st === "closed" ? st : "unsure" };
}

function gameFishSaid(f: FamilyFacts): Pick<FamilyLineVM, "word" | "tone"> {
  const soon = soonOf(f.game.line.find((l) => l.kind === "soon" || l.kind === "soonOpen"));
  const closed = { word: FAMILY_WORDS.closed + soon, tone: "closed" as const };
  if (f.game.status === "closed") return closed;
  const t = f.trout?.fold ?? null;
  if (!t) return { word: FAMILY_WORDS.open + soon, tone: "open" };
  if (t.tone === "closed") return closed;
  if (t.tone === "release") return { word: `${FAMILY_WORDS.open}, ${FAMILY_WORDS.releaseOnly}${soon}`, tone: "release" };
  if (t.tone === "none") return { word: `${FAMILY_WORDS.open}, ${lowerFirst(t.value)}${soon}`, tone: "release" };
  const one = /^(\d+) a day$/.exec(t.value);
  return { word: `${FAMILY_WORDS.open}, ${one ? FAMILY_WORDS.keep(one[1]!) : FAMILY_WORDS.limitsVary}${soon}`, tone: "open" };
}

export function familyLines(first: MapFamily, f: FamilyFacts): readonly [FamilyLineVM, FamilyLineVM] {
  const N = SALMON_WORDS.toggle.rail;
  const salmon: FamilyLineVM = { family: "salmon", name: N.salmon, ...salmonLine(f.salmon), more: familyMore("salmon", f) };
  const trout: FamilyLineVM = { family: "standard", name: N.standard, ...gameFishSaid(f), more: familyMore("standard", f) };
  return first === "salmon" ? [salmon, trout] : [trout, salmon];
}
