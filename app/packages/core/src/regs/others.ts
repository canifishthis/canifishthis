/**
 * T19 — which rows the Keep tab draws in full and the compact "Other fish" list ("Whitefish · 15 a day ›", "Kokanee" with
 * "Weekends: keep 5 · Weekdays: release" under it).
 *
 * Owner rule 2026-10-21: each row's kind, daily take, members, weekday status and group are the store's (`rows_row`); the
 * day's status is the settled store answer. This file SPLITS the rows for display and words each other-fish row's stored
 * answer; it decides no regulation. (T810 S) Which rows are trout and char is Python's: the trout table's `covers` (the
 * rows-frame rows today's trout cell replaces, contract Q-D4). Page v36's hand trout list is gone. The licence documents a row's fish
 * need (prototype round UR7 stampsFor on an Other fish row) are the store's (rows 32 `Row.stamps`, the pipeline's
 * `stamps.row_stamps`); each is drawn as tree.ts `stampLine` words it.
 *
 * Ports (inventory names @ 7fb6809f): page v36 rowsHtml (its hand trout list, rowsHtml.short), renderCard's rows condition;
 * prototype buildKeep Other fish (owk, the v33 size hint), thumb.
 */
import type { CardModel, CardStatus, HydRow } from "./card";
import { rowDown, type LadderSeams } from "./decided";
import { downLine } from "./flow";
import type { Settled } from "./settle";
import type { FishManifest } from "./fish.generated";
import { parentRow, rowTitle } from "./grouphead";
import { BOOK_DAYS, bookIndex, closedOnBookDay, fmtDay, runOf } from "./strip";
import { stampLine } from "./tree";
import type { RegsInputs } from "./inputs";
import type { Day, OtherFishKeyVM, OtherFishRowVM } from "./model";
import { cap, clean, lcNames, Names } from "./names";
import { RUN_THEN, WORDS } from "./words";

/** (T810 N) The rows-frame rows a trout table replaces (its `covers`, contract Q-D4). */
export type TableCovers = readonly number[];

/**
 * (T810 N, S) The rows today's trout cell replaces (`inp.trout.covers`); [] where the cell has none (a NULL cell, Q-D3:
 * no trout or char fish here, or the banner or the tidal page speaks) or the tap has no cell at all. The trout section
 * is required from rows 34 (`SECTION_NAMES`): a tap with a cell and no `trout` is refused, never read as "no table".
 */
export function tableCovers(inp: RegsInputs): TableCovers {
  if (inp.trout === undefined && inp.cell) throw new TroutSectionMissing();
  return inp.trout?.covers ?? [];
}

/** A tapped cell's inputs without the trout section (required from rows 34): built by something other than the store. */
class TroutSectionMissing extends Error {
  constructor() { super("regs: a cell's inputs carry no trout section (required from rows 34)"); this.name = "TroutSectionMissing"; }
}

/** page v36 renderCard: rows are drawn only on a day the store does not call closed (and that has its rows frame). */
export const rowsDrawn = (card: CardModel): boolean => card.status !== "closed" && !!card.ctx.status && !card.missingRows;

/**
 * page v36 rowsHtml, (T810 S) split by the trout table's `covers` (`TableCovers`): those rows are the table's, never
 * `main` or `rest`; the other fish are every row NOT in `covers`. Beside a table, two or more others are the compact list
 * (`rest`); fewer are drawn in full, as today (owner 2026-11-16 "Stays as today"). With no table (`covers` empty) every
 * row is drawn in order and `rest` is null (no Other fish list). No rows on a closed day.
 */
export function splitRows(card: CardModel, covers: TableCovers): { main: readonly number[]; rest: readonly number[] | null } {
  if (!rowsDrawn(card)) return { main: [], rest: null };
  const cov = new Set(covers), others = card.rows.map((_, i) => i).filter((i) => !cov.has(i));
  return others.length < 2 || others.length === card.rows.length ? { main: others, rest: null } : { main: [], rest: others };
}

/**
 * (T670 K4/K5) THE FULL ROWS NOTHING DRAWS: a row of `main` that is no parent's child (grouphead.ts `parentRow`), has no
 * stored group headline (so no card) and holds a pool (so no plain row) — page v36's legacy pooled card, never ported.
 * Such a row is drawn as a line of the compact list, its stored answer in one word and its full article one tap down
 * (`other:oN`), like every row of `rest`. (T810 S) The trout ones (Region 8's "20 brook trout from streams", p.68; the
 * Duncan River's "bull trout daily quota = 2", p.36) are the table's rows now (`covers`); this is for the other fish.
 */
export function looseRows(card: CardModel, covers: TableCovers): readonly number[] {
  return splitRows(card, covers).main.filter((i) => {
    const r = card.rows[i]!;
    return !parentRow(card, r) && !r.raw.group?.headline && !!r.pool;
  });
}

/** The rows of the compact list, in the order drawn: the loose full rows, then `rest`. Null: no list.
 *  `other:oN` is the N-th of these (sheets/other.ts reads the same list). */
export function listRows(card: CardModel, covers: TableCovers): readonly number[] | null {
  const loose = looseRows(card, covers), { rest } = splitRows(card, covers);
  return loose.length || rest ? [...loose, ...(rest ?? [])] : null;
}

/** page v36 rowsHtml.short: the row's stored answer in a word or two ((T2015) "release it": "release" alone is translated wrongly). */
export function shortValue(kind: CardStatus, daily: number | null): string {
  return kind === "keep" ? `${daily}${WORDS.A_DAY}` : kind === "nolimit" ? WORDS.NO_LIMIT : kind === "closed" ? WORDS.CLOSED_LC : WORDS.ROW_RELEASE;
}

/**
 * (T1877, owner 2026-12-24: "a kokanee or burbot limit that ends soon says so") THE LAST DAY OF A LIMIT, in the trout
 * lines' words: "until Jul 2, then release". Read from the row's stored year strip on day `d`. Null on a day the fish may
 * not be kept, for a limit that runs all year, for a limit that ends because the whole water closes (the page's bar says
 * that day, and one fish that said it would make the others look open longer), and for a weekday row, whose own line tells it.
 */
export function untilOf(row: HydRow, inp: RegsInputs, d: Day): string | null {
  if (row.raw.week || (row.kind !== "keep" && row.kind !== "nolimit")) return null;
  const run = runOf(row.year, d);
  if (run.now !== "keep" || run.all) return null;
  const then = run.then!, last = bookIndex(run.until!), next = last < bookIndex(d) ? WORDS.NEXT_YEAR : "";
  if (then === "closed" && closedOnBookDay(inp, (last + 1) % BOOK_DAYS.length)) return null;
  return WORDS.UNTIL_THEN(fmtDay(run.until!) + next, then === "release" ? WORDS.RELEASE_LC : RUN_THEN[then]!);
}

/** a stored tree or kind list that holds a size in its words */
const SIZE_IN_GROUP = /"size_rule":"[^"]|"detail":"[^"]*\d+ cm/;

/**
 * (T670 K2) THE FISH OF A ROW THAT MUST GO BACK: a row's stored conditions of kind "back" — members the row's number does
 * not hold for, each released or closed by its own rule (the Peace River's whitefish row keeps 15 lake whitefish while
 * "Mountain whitefish catch and release", p.66). Each is said in the rule's stored sentence ("Release every mountain
 * whitefish."), else the rule's label; the row's one word ("15 a day") is never the whole answer for them.
 */
export function backOf(r: HydRow): OtherFishRowVM["back"] {
  return (r.conds ?? []).flatMap((c) => {
    const st = c.status;
    if (c.c !== "back" || !c.r || (st !== "release" && st !== "closed")) return [];
    return [{ status: st, says: c.r.facts?.plain ?? clean(c.r.export.label), rule: c.r.key }];
  });
}

/** What a row says of its sizes: the sentences drawn under its name, and whether a stored size is left that none says. */
export interface SizeSay { readonly lines: readonly string[]; readonly unsaid: boolean }
/** One size sentence; `who`: the fish it holds, null when they are exactly the row's. */
interface SizeSentence { readonly who: string | null; readonly says: string }

/**
 * (T1873) AN ITEM'S STORED BANDS IN SENTENCES (`items[].bands`, [from, to, take]): first every length that no band
 * keeps, which must go back ("30 cm or longer." / "None from 36 to 44 cm." / "None over 30 cm."), then a smaller number
 * for the big fish ("Only 1 over 90 cm.") where the row's group stores no limit from that size (`said`). A smaller
 * number that has no sentence here (fish that may share it with others, or a band that ends) is `unsaid`, never dropped.
 * `alone`: the item is the row's one fish, so nothing shares the number.
 */
function bandSays(bands: readonly (readonly [number, number | null, number | null])[], daily: number | null, alone: boolean,
  said: ReadonlySet<number>): { back: string[]; caps: string[]; unsaid: boolean } {
  const kept = bands.filter(([, , take]) => take !== 0).map(([from, to, take]) => ({ from, to: to ?? Infinity, take })).sort((a, b) => a.from - b.from);
  const back: string[] = [], caps: string[] = [];
  if (!kept.length) return { back, caps, unsaid: bands.length > 0 };
  let at = 0, unsaid = false;
  for (const b of kept) {
    if (b.from > at) back.push(at === 0 ? WORDS.SIZE_FROM(b.from) : WORDS.SIZE_GAP(at, b.from));
    at = Math.max(at, b.to);
    if (b.take === null || daily === null || b.take >= daily) continue;
    if (b.to !== Infinity) unsaid = true;
    else if (b.from > 0 && !said.has(b.from)) { if (alone) caps.push(WORDS.SIZE_ONLY(b.take, b.from)); else unsaid = true; }
  }
  if (at !== Infinity && !said.has(at)) back.push(WORDS.SIZE_NONE(at));
  return { back, caps, unsaid };
}

/**
 * (T797 E5, owner 2026-12-07 "A: line under name"; T1873, owner 2026-12-24: "The list shows every size rule of the fish")
 * A ROW'S STORED SIZES, said under its name. Two stored places, both read: the size groups on the row's group
 * (`buckets[].sizes`, `card.py` "a size cap is a BOXED GROUP") that hold any of the row's fish, and the row's own bands
 * (`bandSays`), which alone hold the lengths that must go back. Region 7B's Arctic grayling reads "30 cm or longer. Only
 * 1 over 45 cm.". The numbers, sizes, fish, nested limits and the fish not counted are the store's; this only words
 * them, every stored part. A sentence whose fish are not exactly the row's names them, on its own line; the others stand
 * together on the first. `unsaid`: the row stores a size no sentence says, and the `· size limit` hint stays.
 */
export function sizeLines(r: HydRow, inp: RegsInputs): SizeSay {
  const g = r.raw.group;
  const sp = inp.statics.exportSpecies, mine = new Set(r.members);
  const same = (a: readonly string[], b: ReadonlySet<string>) => a.length === b.size && a.every((x) => b.has(x));
  const whoOf = (codes: readonly string[]) => (same(codes, mine) ? null : Names(sp, codes, WORDS.AND));
  const one = (n: number, cm: number) => (n === 0 ? WORDS.SIZE_NONE(cm) : WORDS.SIZE_ONLY(n, cm));
  const groups = (g?.buckets ?? []).flatMap((b) => b.sizes ?? []).filter((s) => s.species.some((x) => mine.has(x)));
  const grouped = groups.map((s): SizeSentence => {
    const its = new Set(s.species);
    // (review of #695) every stored part is said: a nested limit on only some of the group's fish names them, and the
    // fish the limit does not count are named after it
    const then = s.then.map((t) => WORDS.SIZE_AND + (same(t.species, its) ? one(t.n, t.over_cm)
      : t.n === 0 ? WORDS.SIZE_NONE_OF(lcNames(sp, t.species, WORDS.OR), t.over_cm)
        : WORDS.SIZE_ONLY_OF(t.n, lcNames(sp, t.species, WORDS.OR), t.over_cm)));
    return { who: whoOf(s.species), says: one(s.n, s.over_cm) + (s.species.length > 1 ? WORDS.SIZE_BETWEEN : "") + then.join("")
      + (s.not_counting.length ? WORDS.SIZE_NOT_COUNTING + lcNames(sp, s.not_counting, WORDS.AND) : "") };
  });
  // a fish of the row that must go back whole is said by `backOf`, and one with a row of its own by that row
  const own = (r.items ?? []).filter((it) => it.bands && !it.back && !it.xref).map((it) => {
    const said = new Set(groups.filter((s) => it.members.every((m) => s.species.includes(m)))
      .flatMap((s) => [s.over_cm, ...s.then.filter((t) => it.members.every((m) => t.species.includes(m))).map((t) => t.over_cm)]));
    return { who: whoOf(it.members), ...bandSays(it.bands!, r.daily, r.members.length === 1, said) };
  });
  const all: readonly SizeSentence[] = [...own.flatMap((x) => x.back.map((says) => ({ who: x.who, says }))), ...grouped,
    ...own.flatMap((x) => x.caps.map((says) => ({ who: x.who, says })))];
  const whole = all.filter((s) => s.who === null).map((s) => cap(s.says) + WORDS.SIZE_END).join(" ");
  const lines = [...(whole ? [whole] : []), ...all.flatMap((s) => (s.who === null ? [] : [s.who + WORDS.COLON_SP + s.says + WORDS.SIZE_END]))];
  // a size held only by the row's tree or by a condition, with nothing here to say it, keeps the hint
  const stored = g ? SIZE_IN_GROUP.test(JSON.stringify(g.tree ?? g.kinds ?? [])) : (r.conds ?? []).some((c) => c.c === "size");
  return { lines, unsaid: own.some((x) => x.unsaid) || (stored && !lines.length) };
}

/** prototype Other fish: one compact row per list row (`listRows`), opening its full row as a sheet; null when there is no list.
 *  (T892) `from`: the row's sheet names a deciding step "<that water> · its tributaries" for all its fish (`rowDown`: the
 *  sheet's own flow, built with the same `seams`). */
export function otherFishOf(card: CardModel, inp: RegsInputs, fish: FishManifest, covers: TableCovers, settled: Settled,
  seams: LadderSeams): readonly OtherFishRowVM[] | null {
  const list = listRows(card, covers);
  if (!list) return null;
  return list.map((ix, i): OtherFishRowVM => {
    const r = card.rows[ix]!;
    const from = downLine(rowDown(r, { card, settled, inp, seams }));
    const thumb = r.members.find((c) => (fish[c]?.length ?? 0) > 0) ?? null;
    const sizes = r.kind === "keep" ? sizeLines(r, inp) : null, until = untilOf(r, inp, settled.day);
    return {
      thumb,
      name: rowTitle(r, inp), value: shortValue(r.kind, r.daily), tone: r.kind,
      week: r.raw.week?.status ?? null,
      ...(until ? { until } : {}),
      // (T797 E5, T1873) every stored size is said whole under the name; the hint stays while one is left unsaid
      sizeHint: sizes?.unsaid ? WORDS.SIZE_HINT : null,
      ...(sizes?.lines.length ? { sizes: sizes.lines } : {}),
      open: `other:o${i}`,
      // (T1031) its picture opens the row's species sheet on Identification (the row, on Sources)
      ...(thumb !== null ? { id: `other:o${i}|id` as const } : {}),
      stamps: (r.raw.stamps ?? []).map(stampLine),
      back: backOf(r),
      ...(from ? { from } : {}),
    };
  });
}

/** prototype round UR6 Other fish `okey`: the glossary term each status word of the list stands for. */
export const OTHER_FISH_KEY_TERMS: readonly (readonly ["release" | "closed", string])[] = Object.freeze([
  ["release", "catch_and_release"], ["closed", "no_fishing_for"]] as const);

/** prototype okey: under the list, one line per status word a row shows (release, then closed), in the glossary's own
 *  plain words (`says`) with its ⓘ; a term the glossary lacks draws nothing. */
export function otherFishKeyOf(rows: readonly OtherFishRowVM[] | null, inp: RegsInputs): readonly OtherFishKeyVM[] {
  if (!rows) return [];
  return OTHER_FISH_KEY_TERMS.flatMap(([status, term]) => {
    const says = rows.some((r) => r.tone === status || r.back.some((b) => b.status === status))
      ? inp.statics.glossary.terms.find((t) => t.id === term)?.says.trim() : "";
    return says ? [{ status, says, term }] : [];
  });
}

/** The rows drawn as groups (T21's `KeepVM.groups`): the drawn full rows (`splitRows.main`, minus page v36's parent rows)
 *  whose stored group has a headline. */
export function groupRows(card: CardModel, drawn: ReadonlySet<number>, covers: TableCovers): readonly number[] {
  return splitRows(card, covers).main.filter((i) => drawn.has(i) && !!card.rows[i]!.raw.group?.headline);
}
