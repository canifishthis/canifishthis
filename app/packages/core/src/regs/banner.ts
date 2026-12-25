/**
 * The banner drawn in place of the answers on a closed day (T14): the headline, the run sentence, the chain of closures
 * that together cover the run (each with its level and Rule book page), the reopening link — after the prototype's "say
 * each sentence once" pass against the year strip — and "Closed all year on N stretches"; and the tidal banner.
 *
 * Owner rule 2026-10-21 (decisions.md, "The backend answers; the app only reads"): every answer drawn here is the PIPELINE's —
 * - closed on a day is the display frame's `status` (one frame per book day: `inp.year.displayByDay`); the closures that
 *   close it are the frame's decided `closers` (display 18: page v36 closersAt's choice of `closing`, made by the pipeline,
 *   `display.closers_of`); "unless opened" is the frame's decided `unless_opened`;
 * - the day it reopens is the first day whose stored frame is not "closed" (T13 `nextOpen`, a read);
 * - each closure's words are its stored facts (`describe`, T06) and `facts.unless_opened`; its level is the part's rank.
 * The chain lists each stored closer once, in day order.
 *
 * Ports (inventory names @ 7fb6809f): page_v36 closedBanner (+ closeTxt), mergedHtml, tidalHtml, waterSegs;
 * prototype buildKeep's "say each sentence once" pass and the closechain rewrite (with its integration-1 fix: a sentence
 * the rewrite would leave with no words is kept whole).
 */
import { closingAreas, closureLine } from "../place";
import { ruleBookLine } from "./book";
import { partNameOf } from "./header";
import { describe } from "./describe";
import type { Cited } from "../answers.generated";
import type { DisplayFrame, RegsInputs, RuleView } from "./inputs";
import type { BannerVM, Day, StripVM } from "./model";
import type { Settled } from "./settle";
import { BOOK_DAYS, bookIndex, displayOnBookDay, fmtDay, nextOpen, runOf, waterSegs } from "./strip";
import { rangeTxt } from "./time";
import { LOCAL_WORDS, RANK_LEVEL, WORDS } from "./words";
import { reportFailure } from "../failure";


/** The closures that close the water on one day: its stored display frame's decided `closers` (display 18, the
 *  pipeline's page-v36 closersAt choice), as this part's rules; none on a day that is not closed. */
export function closersAt(inp: RegsInputs, frame: DisplayFrame | null): readonly RuleView[] {
  return frame && frame.status === "closed" ? (frame.closers ?? []).map((ix) => inp.rules.get(ix)) : [];
}

/** The banner before "say each sentence once" (page v36 closedBanner / tidalHtml + the closechain rewrite). */
export interface RawBanner {
  readonly kind: BannerVM["kind"];
  readonly big: string | null; readonly para: string | null; readonly golink: string | null;
  readonly chain: BannerVM["chain"]; readonly reopen: Day | null; readonly merged: BannerVM["merged"];
}

/** prototype closechain rewrite: the shared "No fishing for any game fish" goes (the run sentence says it), "from streams,"
 *  is capitalised; a sentence left with no words is kept whole. */
const LEAD = new RegExp(`^${WORDS.NO_FISHING_FOR}${WORDS.ANY_GAME},?\\s*`);
const STREAMS = new RegExp(`^${WORDS.FROM_STREAMS.trim()},\\s*`);
export function chainText(t0: string): string {
  const t1 = t0.replace(LEAD, "").replace(STREAMS, WORDS.FROM_STREAMS_CAP);
  return (/[A-Za-z]/.test(t1) ? t1 : t0).trim();
}

/** (T1720) the words of the kind of place a local authority closed. A release built before the kind was shipped holds one
 *  local closure, Lost Lagoon, a city's park; every later one says its kind (the model requires it). */
const localWords = (c: Omit<Cited, "place"> & { readonly place?: Cited["place"] }) => LOCAL_WORDS.PLACE[c.place ?? "city_park"];

/** page RANK[rank].t: the level a rule speaks at, as this part ranks it; (T1512) a local authority's closure (T981,
 *  `facts.cited`) speaks as the kind of place it is ("City park"), never "Federal / parks" (the rank it shares with a superior closure). */
export const levelOf = (r: RuleView): string => (r.facts?.cited ? localWords(r.facts.cited).LEVEL : RANK_LEVEL[String(r.rank)] ?? "");

/** (T1512) a release built before the authority's short name was shipped (`cited.body`): the line says the rule as before */
export class LocalClosureUnnamed extends Error {
  constructor(readonly rule: string) { super(`local closure ${rule}: the release ships no authority name (cited.body); rebuild the data`); this.name = "LocalClosureUnnamed"; }
}

/**
 * (T1512, owner 2026-12-10 "A: name the board, quote it") A LOCAL AUTHORITY'S CLOSURE SAID AS ITSELF: "The Vancouver Park
 * Board closes Lost Lagoon: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”" (its short name, its water,
 * its page's words), never "The B.C. Synopsis row for … reads …" (it is no Synopsis row). null: not a local closure, or a
 * release without the name (reported, `LocalClosureUnnamed`: the caller says the rule as it always did).
 */
export function localClosureLine(r: RuleView): string | null {
  const c = r.facts?.cited;
  if (!c) return null;
  const water = r.export.prov.entry_name;
  if (!c.body || !water) { reportFailure(new LocalClosureUnnamed(r.key)); return null; }
  return localWords(c).CLOSES(c.body, water, c.quote);
}

/** page mergedHtml: several stretches closed all year that are one picker choice, each with the closure that closes it. */
export function mergedOf(inp: RegsInputs): BannerVM["merged"] {
  const g = inp.item?.picker?.choices.find((c) => c.parts.includes(inp.partIx));
  if (!g || !g.closed || g.parts.length < 2 || !inp.mergedParts) return null;
  return {
    label: WORDS.MERGED(g.parts.length, g.sections),
    items: inp.mergedParts.map((p) => ({
      // (T517) each part by the one name function (`partNameOf`, over its end tokens): no stored label
      text: `${partNameOf(inp, p.partIx, null)}${WORDS.DOT}${p.sections} ${p.sections > 1 ? WORDS.SECTIONS : WORDS.SECTION}`,
      level: p.broad ? levelOf(p.broad) : null,
      rule: p.broad?.key ?? null, book: ruleBookLine(p.broad),
    })),
  };
}

/** The chain of closures over the closed run holding `day`, and the stored `unless_opened` rules met on it (page
 *  closedBanner): every day of the run, first to last, its `closersAt` appended in order, each once.
 *  (T1078) Nothing reopens (`reopen` null): the closures that close the YEAR (`yearChain`), with no run. */
export function chainOf(inp: RegsInputs, settled: Settled, day: Day, reopen: Day | null):
  { rules: readonly RuleView[]; unless: ReadonlySet<number>; run: { from: Day; until: Day } | null } {
  const unless = new Set<number>();
  const mark = (f: DisplayFrame | null) => { if (f && f.status !== "tidal") for (const ix of f.unless_opened ?? []) unless.add(ix); };
  mark(settled.status);
  if (!reopen) return { rules: yearChain(inp, settled, day, mark), unless, run: null };
  const rules: RuleView[] = [];
  const run = runOf(waterSegs(inp), day);
  if (!run.all) {
    let i = bookIndex(run.from!);
    const end = bookIndex(run.until!);
    for (let g = 0; g < 366; g++) {
      const f = displayOnBookDay(inp, i);
      mark(f);
      for (const r of closersAt(inp, f)) if (!rules.some((x) => x.rix === r.rix)) rules.push(r);
      if (i === end) break;
      i = (i + 1) % BOOK_DAYS.length;
    }
  }
  return { rules, unless, run: run.all ? null : { from: run.from!, until: run.until! } };
}

/**
 * (T1078, Kirkup Creek: "Closed all year" cited only its Nov 1–Jun 14 closure) THE CLOSURES THAT CLOSE THE YEAR when nothing
 * reopens, read off the stored frames' decided `closers` (display 18; nothing is chosen here). A closure that is a closer
 * on every book day closes the year alone and is the one cited: the day's first (`settled.broad[0]`) when it is one, as
 * the banner has always cited it, else the lowest rank (the water's own row before a region's), then the stored order (T1251: the
 * most upstream row first). When none does, the closures close it TOGETHER: every day's closers,
 * from `day` round the year, each once, and the `unless_opened` of every frame met (`mark`), as a closed run is read.
 */
function yearChain(inp: RegsInputs, settled: Settled, day: Day, mark: (f: DisplayFrame | null) => void): RuleView[] {
  const met: RuleView[] = [], days = new Map<number, number>(), frames: (DisplayFrame | null)[] = [];
  for (let g = 0, i = bookIndex(day); g < BOOK_DAYS.length; g++, i = (i + 1) % BOOK_DAYS.length) {
    const f = displayOnBookDay(inp, i);
    frames.push(f);
    for (const r of closersAt(inp, f)) {
      if (!days.has(r.rix)) met.push(r);
      days.set(r.rix, (days.get(r.rix) ?? 0) + 1);
    }
  }
  const alone = met.filter((r) => days.get(r.rix) === BOOK_DAYS.length), first = settled.broad[0];
  if (alone.length) {
    // two closures may each close the whole year: the day's first when it is one, else the part's rank (as `broadOf` orders:
    // the water's own row before a region's), then the STORED order (T1251: the pipeline puts the most upstream row
    // first), read off one fixed book day; never the order they were met in from the selected day
    const stored = closersAt(inp, displayOnBookDay(inp, 0)).map((r) => r.rix);
    const byRank = [...alone].sort((a, b) => a.rank - b.rank || stored.indexOf(a.rix) - stored.indexOf(b.rix));
    return [alone.find((r) => r.rix === first?.rix) ?? byRank[0]!];
  }
  for (const f of frames) mark(f);
  return met;
}

/** page closedBanner (closed day) or tidalHtml (tidal water), before the dedupe; null where neither is drawn. */
export function rawBanner(inp: RegsInputs, settled: Settled): RawBanner | null {
  const f = settled.status;
  if (inp.key?.tidal || f?.status === "tidal") {   // (T42) edge.ts edgeKind: a tidal key or a tidal display frame
    if (f?.status !== "tidal") return null;   // page: missing(…) — the store always carries the tidal frame
    return { kind: "tidal", big: WORDS.TIDAL_WATER, para: f.note, golink: null, chain: [], reopen: null, merged: null };
  }
  if (f?.status !== "closed") return null;
  const merged = mergedOf(inp);
  const b = settled.broad[0];
  if (!b) return { kind: "closed", big: WORDS.STRIP_CLOSED, para: null, golink: null, chain: [], reopen: null, merged };
  const sp = inp.statics.exportSpecies, day = inp.day;
  const reopen = nextOpen(inp, day);
  const { rules, unless, run } = chainOf(inp, settled, day, reopen);
  // (T1199 pick D) a closure of a kind of area names the area closing this part, where the release ships the facts
  const pp = inp.partPlace;
  const closeTxt = (r: RuleView) => {
    const u = unless.has(r.rix);
    const t = u ? (r.facts?.unless_opened || WORDS.NO_WORDS(r.key)) : describe(r, sp) + ".";
    return pp ? closureLine(t, r.export.parts?.where, pp.fact, pp.areas, u) : t;
  };
  const list = (rules.length ? rules : [b])
    .filter((r, i, a) => a.findIndex((x) => describe(x, sp) === describe(r, sp) && x.rank === r.rank) === i);
  return {
    kind: "closed",
    big: reopen ? WORDS.CLOSED_OPENS_AGAIN(fmtDay(reopen)) : WORDS.CLOSED_ALL_YEAR,
    para: reopen && run ? WORDS.NO_FISHING_RUN(rangeTxt(md(run.from), md(run.until))) + (list.length > 1 ? WORDS.TOGETHER : "")
      // (T1078) closed all year by closures that close it together: the run sentence for the year, then the chain
      : !reopen && list.length > 1 ? WORDS.NO_FISHING_RUN(WORDS.ALL_YEAR_SPAN) + WORDS.TOGETHER : null,
    golink: reopen ? WORDS.OPENS_AGAIN_LINK(fmtDay(reopen)) : null,
    chain: list.map((r) => {
      // (T1611) the areas this closure closes the part by, named, for the one all-closed block (`closedWithSalmon`)
      // only an outright closure's areas ("in" form): a park's "after" line keeps its own words (T1199)
      const hit = pp ? closingAreas(r.export.parts?.where, pp.fact, pp.areas) : null;
      const names = hit?.form === "in" ? hit.names : undefined;
      const by = r.facts?.cited?.body;
      return { text: localClosureLine(r) ?? chainText(closeTxt(r)), scope: levelOf(r), rule: r.key, book: ruleBookLine(r), ...(names ? { areas: names } : {}),
               ...(by ? { by } : {}), ...(unless.has(r.rix) && r.facts?.unless_opened ? { unless: unlessLead(r.facts.unless_opened) } : {}) };
    }),
    reopen, merged,
  };
}
const md = (d: Day) => d.month * 100 + d.day;

/** prototype "say each sentence once": the strip's words first, then the headline's phrases, the paragraphs and the link's
 *  sentences — each said before (case, punctuation and "again" aside) is dropped; a headline with nothing left goes. */
export function sayOnce(strip: StripVM | null, raw: RawBanner): BannerVM {
  const seen = new Set<string>();
  const key = (t: string) => t.toLowerCase().replace(/\bagain\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const fresh = (t: string) => { const k = key(t); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; };
  for (const l of strip?.line ?? []) fresh(l.text);
  const big = raw.big === null ? [] : (() => { const ph = raw.big.split(" · ").filter(fresh); return ph.length ? [ph.join(" · ")] : []; })();
  const paras = raw.para !== null && fresh(raw.para) ? [raw.para] : [];
  const reopen = raw.golink !== null && raw.reopen
    ? { text: raw.golink.replace(/\.\s+/g, ".\n").split("\n").filter(fresh).join(" "), day: raw.reopen } : null;
  return { kind: raw.kind, big, paras, chain: raw.chain, reopen, merged: raw.merged };
}

/** (T1988) The first words of a stored "unless opened" sentence, before what else it asks: "Closed unless opened by Parks Canada". */
export const unlessLead = (words: string): string => words.split(" — ")[0]!.replace(/\.$/, "");

/** The banner of the selected day `inp.day`, said once against its year strip; null where none is drawn. */
export function bannerOf(inp: RegsInputs, settled: Settled, strip: StripVM | null): BannerVM | null {
  const raw = rawBanner(inp, settled);
  return raw && sayOnce(strip, raw);
}
