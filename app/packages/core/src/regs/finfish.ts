/**
 * (T796 A6, owner 2026-11-16, question 30: "Closes the whole page (Recommended)") A DFO "FINFISH CLOSURE" CLOSES THE
 * WHOLE PAGE. DFO prints it on ten rows (Stamp 4, Nitinat 3, Somass, Sproat, Tahltan): on its dates ALL fishing is closed
 * on the stretch, trout included — not only salmon. The pipeline and the feeds worker mark the closed verdict it answers
 * with `f: 1` (`deliver.salmon.verdict_on`, the worker's `salmon.ts`); the Salmon card collects DFO's words of those
 * verdicts on the page's drawn chains that day (`SalmonCardVM.finfish`, core `finfishToday`). Here the provincial page
 * is closed from them, the way a closed day of the book draws it (`keepOf`): the status and the header dot closed, the
 * year strip's word closed, DFO's words as the closed banner, no rows, no Other fish, no Possession, no Licence tab,
 * no gear and no methods (T1678: the Nitinat said closed to all fishing, then "Allowed: Angling (rod and line)").
 * Nothing about the provincial rules themselves changes: the next day DFO's closure does not hold, the page is its own.
 *
 * (T1658, owner 2026-12-22: marked a bug) AND THE PAGE'S YEAR HOLDS ITS DATES. The closure was laid over the shown day alone, so
 * the Tahltan said "Opens Jul 1" (the book's day) over a bar open from July, on a river DFO closes to all fishing until Aug 31.
 * Its days (`SalmonCardVM.finfishYear`) are closed days of the page's year bar, and every day the page names (when it opens, the
 * closure coming in the next weeks, the closed banner's day) is read from the two together.
 *
 * (T1781, owner 2026-12-22: marked a bug) AND NO FISH OPENED FROM THE PAGE ANSWERS "KEEP". The page's `sheet` still read the open day, so a fish opened from the
 * Facts tab said "Keep · counts toward the 2, here, today" on the closed Stamp. That day a fish opens its looks alone
 * (`looksAlone`). Keys nothing on the closed page opens (a rule's own sources) still answer as the page's.
 */
import { keepOrder } from "./keep";
import type { BannerVM, Day, RegsPage, SheetVM, StripVM } from "./model";
import type { SheetKey } from "./sheetKey";
import { WORDS } from "./words";
import { SALMON_WORDS, type FinfishYear } from "../salmon";
import { BOOK_DAYS, fmtDay, laterWords, soonWords } from "./strip";

const BOOK_YEAR = 365;

/** The page as DFO's finfish closure leaves it that day: closed, DFO's words the banner. `finfish`: the Salmon card's
 *  `finfish` (DFO's words; [] none); `year`: its `finfishYear`. A page that is not open (closed already, tidal, outside B.C.,
 *  unknown) is its own, but for the day it opens. */
export function closeForFinfish(regs: RegsPage, finfish: readonly string[], year: FinfishYear = [],
                                /** the card's "Checked with DFO …" line */ checked: string | null = null): RegsPage {
  const page = finfishYearOver(regs, finfish, year);
  if (!finfish.length || page.status !== "open") return page;
  const k = page.keep;
  const shut = (bar: StripVM): StripVM => {
    const { ice: _openDaysOnly, ...rest } = bar;   // (T1944) "No ice fishing" is said on an open day only
    return { ...rest, status: "closed",
      line: [{ kind: "status", text: WORDS.STRIP_CLOSED }, ...rest.line.filter((l) => l.kind === "when" || l.kind === "soonOpen")] };
  };
  const strip = k.strip && shut(k.strip);
  const banner = { kind: "closed" as const, big: [SALMON_WORDS.finfishHead], paras: [SALMON_WORDS.finfishAll, SALMON_WORDS.finfishWords(finfish)], dfo: { checked }, chain: [], reopen: null, merged: null };
  const caveats = k.caveats.filter((c) => c.kind === "note" || c.kind === "partclosed");   // (T796) the notes stay
  const keep = { ...k, strip, banner, caveats, groups: [], plainRows: [], trout: null, otherFish: null, otherFishKey: [], possession: null,
                 order: keepOrder({ strip: !!strip, inherited: !!k.inherited, banner: true, caveats, rows: [],
                                    otherFish: false, possession: false, whereNot: !!k.whereNot }) };
  const header = { ...page.header, dot: "closed" as const, tabs: page.header.tabs.filter((t) => t.tab !== "licence") };
  return { ...page, status: "closed", header, keep, licence: null, gear: null, methods: null, sheet: looksAlone(page.sheet) };
}

/** (T1784, owner 2026-12-22: "facts tab shouldnt need dfo closures??? … it shouldnt need rules... just does facts???") The page as
 *  the Facts tab opens a fish from it: what the fish looks like, on every day, and never an answer. A fish's picture key is the only
 *  one that opens, and its sheet leads nowhere else: "How to tell a hatchery fish" stood there only on a day the row had a hatchery
 *  rule, and its page says what must go back. */
export const factsPage = (regs: RegsPage): RegsPage => {
  const looks = looksAlone(regs.sheet);
  return { ...regs, sheet: (key) => {
    const vm = key.startsWith("sp:") ? looks(key) : null;
    return vm && { ...vm, blocks: vm.blocks.filter((b) => b.k !== "link") };
  } };
};

/** (T1781) The page's sheets on a day DFO closes it: a fish's picture key opens what the fish looks like, with no Sources tab, and
 *  the keys of the open day's answers (a trout row, an Other fish row, a fish's own Sources) open nothing. Any other sheet
 *  (a word, a rule, the lists of rules) is the page's own. */
function looksAlone(sheet: RegsPage["sheet"]): RegsPage["sheet"] {
  return (key: SheetKey): SheetVM | null => {
    if (/^(tf|other):/.test(key) || /^sp:.*\|src$/.test(key)) return null;
    const vm = sheet(key);
    if (!vm || !key.startsWith("sp:")) return vm;
    const { tabs: _answers, ...looks } = vm;
    return { ...looks, sub: null };   // (T1784) the row's label under the name ("Hatchery only") is the open day's answer too
  };
}

/** (T1658) The page's year with DFO's finfish days closed in it: the bar and its key, the day it opens or next closes, and the
 *  closed banner's day. The page as it is where DFO has no such closure, or it draws no year bar. */
function finfishYearOver(page: RegsPage, finfish: readonly string[], year: FinfishYear): RegsPage {
  const strip = page.keep.strip;
  if (!strip || !strip.runs.length || !year.some((r) => r.words.length)) return page;
  const dfo = year.flatMap((r) => Array.from({ length: r.days }, () => r.words));
  const book = strip.runs.flatMap((r) => Array.from({ length: r.days }, () => r.bits));
  const bits = book.map((b, i) => (dfo[i]!.length ? 1 : b));
  const closed = (i: number) => ((bits[i % BOOK_YEAR] ?? 0) & 1) === 1;
  const today = Math.round(strip.todayAt * BOOK_YEAR);
  const openNow = strip.status === "open" && !finfish.length;
  const opens = openNow ? null : nextFrom(today, (i) => !closed(i));
  const next = openNow ? soonWords(today, closed) : null;
  const later = openNow ? laterWords(today, closed) : null;
  const line: StripVM["line"] = [...strip.line.filter((l) => l.kind === "status" || l.kind === "when"),
    ...(opens !== null ? [{ kind: "soonOpen" as const, text: WORDS.OPENS(fmtDay(BOOK_DAYS[opens]!)) }] : []),
    ...(next !== null ? [{ kind: "soon" as const, text: next }] : []),
    ...(later !== null ? [{ kind: "later" as const, text: later }] : [])];
  const runs: { bits: number | null; days: number }[] = [];
  for (const b of bits) { const l = runs[runs.length - 1]; if (l && l.bits === b) l.days++; else runs.push({ bits: b, days: 1 }); }
  const keep = { ...page.keep, strip: { ...strip, line, runs, legend: withClosedKey(strip.legend, bits) },
                 banner: page.keep.banner && laterReopen(page.keep.banner, dfo, opens) };
  return { ...page, keep };
}

/** the first book day after `from` (wrapping, up to a year on) that `is`; null: none */
function nextFrom(from: number, is: (i: number) => boolean): number | null {
  for (let k = 1; k <= BOOK_YEAR; k++) if (is((from + k) % BOOK_YEAR)) return (from + k) % BOOK_YEAR;
  return null;
}

/** the bar's key once DFO's days are closed in it: a closed entry, and no entry whose days are all gone */
function withClosedKey(legend: StripVM["legend"], bits: readonly (number | null)[]): StripVM["legend"] {
  const drawn = (bit: number) => bits.some((b) => (bit === 1 ? ((b ?? 0) & 1) === 1 : ((b ?? 0) & 1) === 0 && (bit === 0 || ((b ?? 0) & bit) !== 0)));
  const kept = legend.filter((l) => drawn(l.bit));
  return kept.some((l) => l.bit === 1) ? kept
    : [...kept, { bit: 1, mark: "✕" as const, label: WORDS.STRIP_CLOSED.toLowerCase() }].sort((a, b) => a.bit - b.bit);
}

/** The closed banner naming the day the water really opens: the book's day where DFO's closure does not hold then, else the first
 *  day after it, with DFO's words for the days between (`dfo`); closed on every day of the year between them: no day. */
function laterReopen(b: BannerVM, dfo: readonly (readonly string[])[], opens: number | null): BannerVM {
  if (!b.reopen) return b;
  const was = BOOK_DAYS.findIndex((d) => d.month === b.reopen!.day.month && d.day === b.reopen!.day.day);
  if (opens === was) return b;
  const words = new Set<string>();
  for (let i = was; i !== (opens ?? (was + BOOK_YEAR - 1) % BOOK_YEAR); i = (i + 1) % BOOK_YEAR) for (const w of dfo[i]!) words.add(w);
  const dfoLine = SALMON_WORDS.finfishThen([...words]);
  const day: Day | null = opens === null ? null : BOOK_DAYS[opens]!;
  const old = fmtDay(b.reopen.day);
  return { ...b, big: day ? b.big.map((t) => t.split(old).join(fmtDay(day))) : [WORDS.CLOSED_ALL_YEAR], paras: [...b.paras, dfoLine], dfoLine,
           reopen: day && { text: b.reopen.text.split(old).join(fmtDay(day)), day } };
}
