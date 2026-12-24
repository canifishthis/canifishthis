/**
 * (T1052, owner 2026-11-24 ~12:33: "One block, both calendars (Recommended)") A WATER CLOSED TO ALL FISHING, SALMON
 * INCLUDED, SAYS IT ONCE. Nelson Creek (book p.25, "No Fishing") drew the same closure twice: the Salmon row of the
 * species list ("Closed to all fishing by the B.C. Synopsis (p.25): No Fishing (all year)", the salmon card's `book`) and
 * the game-fish "Closed all year" banner ("No fishing for any game fish. This water"). (T1207: the two calendars become one block too, below.) The two
 * statements become the banner alone: "Closed to all fishing all year, salmon included", the book row's line and its
 * source. The Salmon row is not drawn (`BannerVM.salmon`).
 *
 * No rule is read here: both halves are the pipeline's answers, and they are joined only where THE DATA says they are
 * the same closure — every salmon species on every chain of the page answers today by the rule book's closures alone
 * (`SalmonCardVM.todayBy` "book": the book places the pipeline put first in the chains, T796 A5), the rule keys
 * (`entry::rule`) of those closures (`SalmonCardVM.book`) are exactly the ones the banner's chain cites, each closing the
 * salmon every day of its own year (`bookAllYear`, the release's `static` year), the game fish closed every day too (the
 * banner has no reopening), and none is a closure another authority may lift (`facts.unless_opened`: a National Park's
 * "unless opened under the National Parks Fishing Regulations" is not "closed to all fishing all year"). Anything else
 * keeps today's two statements: salmon closed by DFO (or by another rule), a DFO notice,
 * a DFO finfish closure or an undrawn DFO place on the card, a merged "closed all year on N stretches" banner, a page
 * with no salmon card. A closure for part of the year: one headline line, two calendars (`partYear`, T1126, below).
 *
 * (T1207, owner 2026-11-26) The same gate decides the ONE schedule: `banner.schedule` names the single status block
 * ("Salmon and game fish", tagged with the rule book) the Keep tab draws in place of the two; the screen only draws it. A page
 * that fails the gate has no `schedule`, so it draws its two blocks as before: it splits again by itself.
 */
import type { SalmonBarStatus, SalmonCardVM } from "../salmon";
import { namesEveryGameFish } from "./caveats";
import { closedGate } from "./describe";
import type { RegsInputs, RuleIndex, RuleView } from "./inputs";
import type { CaveatItemVM, Day, RegsPage } from "./model";
import { SOURCE_WORDS } from "../glance";
import { clean, gameFish } from "./names";
import { text } from "./line";
import { LOCAL_WORDS, WORDS } from "./words";
import { localClosureLine } from "./banner";
import { bookIndex, fmtDay } from "./strip";
import { PLACE_WORDS } from "../place";

/** A closure the banner cites that the part's rules do not hold: the page and its rules disagree (a programming error). */
export class OneClosureError extends Error {
  override readonly name = "OneClosureError";
}

/**
 * (T1413 / T1052 leftover, owner 2026-12-11 "Hold the wait (Recommended)") COULD THE SALMON CARD STILL MAKE THIS PAGE ONE
 * BLOCK? The page-side half of `closedWithSalmon`'s gate, read before the card is in: a closed banner (all year, or T1126 for
 * part of it), no merged stretches, a chain of closures, none of them "unless opened". Where it holds, the water screen keeps its
 * loading wait until the card lands (bounded), so a step to another part or day never draws the two statements first and
 * then merges. Where it does not, the card can never merge the page, and nothing waits for it.
 */
export function mayCloseWithSalmon(page: RegsPage, rules: RuleIndex): boolean {
  const b = page.keep.banner;
  if (!b || b.kind !== "closed" || b.merged !== null || !b.chain.length) return false;
  return b.chain.every((c) => { const r = rules.byKey?.(c.rule) ?? null; return !!r && !r.facts?.unless_opened; });
}

/**
 * The page as THE ONE all-closed statement leaves it (see the file head), or the page as it is. `card`: the page's
 * salmon card (null: none); `rules`: the part's rules (`RegsInputs.rules`), whose book row and line the statement names.
 */
export function closedWithSalmon(page: RegsPage, card: SalmonCardVM | null, rules: RuleIndex): RegsPage {
  const b = page.keep.banner;
  // (#131 review) no `page.status` / `b.kind` / empty-chain guard: only a closed day's banner carries a chain (the tidal
  // banner's is empty), and the two rule sets below must be equal and not empty, so any other page fails there
  if (!card || !b || b.merged !== null) return page;
  if (b.reopen !== null) return partYear(page, b, card, rules);
  // (T1207) the whole salmon year is the book's (`year.by`), not only today: the one block's year bar mixes no DFO days, so its tag is true all year
  if (card.todayBy !== "book" || card.year?.by !== "book" || !card.closedOnly || card.issues.length || card.finfish.length || card.caveat || card.side) return page;
  const salmon = new Set(card.book.map((x) => x.rule));
  const game = new Set(b.chain.map((c) => c.rule as string));
  // the salmon's closures that stand all year (a subset of `salmon` whatever the card lists)
  const allYear = new Set([...salmon].filter((k) => card.bookAllYear?.includes(k)));
  // NEVER DROP A SOURCE (#131 review MED 1): every salmon closure is one the banner cites (the Salmon row and its Source
  // line go, so a closure the banner does not cite would leave the page and its every-source sheet), and every closure the
  // banner cites is one of the salmon's that stands all year
  if (!salmon.size || [...salmon].some((k) => !game.has(k)) || [...game].some((k) => !allYear.has(k))) return page;
  const views = b.chain.map((c): RuleView => {
    const r = rules.byKey?.(c.rule) ?? null;
    if (!r) throw new OneClosureError(`closedWithSalmon: the banner's closure ${c.rule} is not one of the part's rules`);
    return r;
  });
  if (views.some((r) => r.facts?.unless_opened)) return page;
  // (#131 review MED 3) each line keeps the level the banner gave it ("This water", "Federal / parks", "Named area" …)
  const chain = b.chain.map((c, i) => {
    const r = views[i]!, row = r.export.prov.entry_name, line = clean(r.export.verbatim);   // as `describe` reads it
    if (!row || !line) throw new OneClosureError(`closedWithSalmon: closure ${c.rule} has no book row name or line`);
    // (T1512) a local authority's closure names the authority and quotes it (`localClosureLine`), never a book row
    const quote = r.via === "trib" ? WORDS.BOOK_ROW_TRIBS(row, line) : WORDS.BOOK_ROW_READS(row, line);
    // (T1611 pick A, owner 2026-12-18) a closure of a park or reserve names it first, in the words the reserve line already says (T1199)
    return { ...c, text: localClosureLine(r) ?? (c.areas ? WORDS.AREA_THEN_ROW(PLACE_WORDS.noFishingIn(c.areas), quote) : quote), about: WORDS.BOOK_ROW_OF(row) };
  });
  // (T1512) the one block's tag is whose rule closes it: every closure a local authority's (T981) is "Local rule", never the book's
  const local = views.every((r) => !!r.facts?.cited);
  return { ...page, keep: { ...page.keep, banner: { ...b, big: [WORDS.CLOSED_ALL_FISHING_YEAR], paras: [], chain, salmon: true,
    // (T1207) the one status block for both fish: the closures are the rule book's (`card.todayBy` and `card.year.by` "book", checked above)
    schedule: { title: SOURCE_WORDS.both, tag: local ? LOCAL_WORDS.TAG : SOURCE_WORDS.salmonTag.book, label: SOURCE_WORDS.bothLabel } } } };
}

/**
 * (T1126, owner 2026-12-16 "C: one line, 2 blocks (Rec.)") A WATER CLOSED TO ALL FISHING FOR PART OF THE YEAR BY ONE
 * CLOSURE SAYS IT ONCE. Buckley Creek (book p.50, "No Fishing Nov 1-Apr 30") drew a Salmon row ("Closed to all fishing by
 * the B.C. Synopsis (p.50): …") and the game-fish banner ("Closed · opens again May 1", "No fishing for any game fish
 * Nov 1–Apr 30."). The two become one headline line, "Closed to all fishing until May 1, salmon included", and the
 * banner's closure lines and their sources; the Salmon row is not drawn (`salmon`). Both calendars stay (no `schedule`):
 * the salmon's year may be DFO's after the book's closure ends, and its own block says so.
 *
 * The gate is T1052's, but for the year: the page's salmon answer today by the rule book's closures alone (`todayBy`
 * "book"), those closures are exactly the ones the banner cites (no source dropped, none added), no DFO notice, finfish
 * closure, undrawn or one-bank DFO place, and no "unless opened" closure. Anything else keeps the two statements.
 *
 * (T1658, owner 2026-12-22: marked a bug) THE DAY IT NAMES IS THE GAME FISH'S, so the line says what the salmon are on that day,
 * read from the card's own year: they may be fished for (open, or release only) and "salmon included" is true; they are still
 * closed (Bugaboo Creek, DFO's closure all year) and the line says so; not one answer (check DFO, the part's sections differ,
 * no year on the card) and the two statements stay.
 */
function partYear(page: RegsPage, b: NonNullable<RegsPage["keep"]["banner"]>, card: SalmonCardVM, rules: RuleIndex): RegsPage {
  const reopen = b.reopen!;
  if (card.todayBy !== "book" || card.issues.length || card.finfish.length || card.caveat || card.side) return page;
  const salmon = new Set(card.book.map((x) => x.rule));
  const game = new Set(b.chain.map((c) => c.rule as string));
  if (!salmon.size || salmon.size !== game.size || [...salmon].some((k) => !game.has(k))) return page;
  for (const c of b.chain) {
    const r = rules.byKey?.(c.rule) ?? null;
    if (!r) throw new OneClosureError(`closedWithSalmon: the banner's closure ${c.rule} is not one of the part's rules`);
    if (r.facts?.unless_opened) return page;
  }
  const then = salmonOn(card, reopen.day), day = fmtDay(reopen.day);
  const big = then === "open" || then === "release" ? WORDS.CLOSED_ALL_FISHING_UNTIL(day)
    : then === "closed" ? WORDS.CLOSED_ALL_UNTIL_SALMON_CLOSED(day) : null;
  if (big === null) return page;
  return { ...page, keep: { ...page.keep, banner: { ...b, big: [big], paras: b.dfoLine ? [b.dfoLine] : [], salmon: true } } };
}

/** (T1658) The page's salmon on a day of the book's year, as the card's year bar draws it; null: the card has no bar. */
function salmonOn(card: SalmonCardVM, day: Day): SalmonBarStatus | null {
  let left = bookIndex(day);
  for (const r of card.year?.bars[0]?.runs ?? []) { if (left < r.days) return r.status; left -= r.days; }
  return null;
}

/**
 * (T1674, r6-combos-2) THE BOOK'S CLOSED HOURS HOLD FOR SALMON TOO. Campbell River in Surrey (book p.22, "No Fishing from
 * 21:00 hours to 05:00 hours each day, Aug 1-Dec 31") stood under the game fish alone, while the salmon part gave DFO's
 * "one hour after sunset", which is later on an August evening. Book p.77 (RULINGS L25): when fresh waters are closed to
 * fishing, that applies to salmon as well.
 *
 * The lines are the page's own timed items (`timedOf`: the stored moments), only those of a closure of every game fish,
 * none that another authority may lift. None on a day the salmon is closed (hours to fish under "Closed today" would read as
 * open by day), and none where the book's hours are the
 * ones DFO's own line already gives (one hour after sunset to one hour before sunrise).
 */
export function salmonBookHours(page: RegsPage, card: SalmonCardVM, inp: RegsInputs): readonly CaveatItemVM[] {
  if (card.headlineStatus === "closed") return [];
  const game = gameFish(inp.statics.exportSpecies);
  return page.keep.caveats.filter((c) => c.kind === "timed").flatMap((c) => c.items).filter((x) => {
    if (!x.rule || !x.where || (card.hours && x.daylight?.after === 60 && x.daylight.before === 60)) return false;
    const r = inp.rules.byKey?.(x.rule) ?? null;
    if (!r) throw new OneClosureError(`salmonBookHours: the timed item's rule ${x.rule} is not one of the part's rules`);
    return closedGate(r) && namesEveryGameFish(r, game) && !r.facts?.unless_opened;
  }).map((x) => ({ ...x, what: [text(WORDS.SALMON_BOOK_HOURS(x.where!))], where: null }));
}
