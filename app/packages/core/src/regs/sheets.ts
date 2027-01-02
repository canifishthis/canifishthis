/**
 * T36 — the sheets a Regulations page opens, as `SheetVM`s of blocks (components draw blocks and never compute).
 *
 * Ports (regs-v11.html @ 7fb6809f, inventory names): `sheetHtml` (rule / gl / pos / hatch branches), `glossBody`, `pageLink`,
 * `bookLinks`, `appliesOf`, `head`; page_v36.js: `openRule`, `levelTag`, `clean`, `adiposeHtml` and the hatch sheet's
 * `openSheet` title. `sheetLines` is golden.mjs's sheet extraction (`lines()` per block, `books()`, `details`, nested keys).
 *
 * Owner rule 2026-10-21: nothing here decides a regulation. Every sentence is the store's (`RuleFacts.applies/plain/book`,
 * the export rule's label/verbatim/fields, the glossary term, the rows answers' `group.possession` examples, the Keep tab's
 * possession sentence); this file only selects them for a key and orders them as the prototype's sheet does.
 *
 * Built: `rule:`, `gl:` (one term or several), `pos:pos`, `hatch` (part 1), `share:` (T475: the headline's ⓘ — like `src:`,
 * a row's own sheet, no golden key); `srcs:`, `src:`, `sp:`, `other:`
 * (part 2: sheets/sources.ts, sheets/fish.ts, sheets/other.ts); (T810 P) `tf:` and `src:trout` (sheets/trout.ts). No `parts`: the Parts sheet is removed (T698, owner
 * 2026-11-12 "Remove the screen"; the water's Map view lists its parts by name).
 */
import { ruleBook, ruleBookLine } from "./book";
import type { GlossaryTerm, RegsInputs, RuleView, Statics } from "./inputs";
import { plain, squash, text, type Line, type Run } from "./line";
import type { FlowStepVM, GroupVM, SheetBlock, SheetCtx, SheetVM } from "./model";
import { parseSheetKey, type SheetKey } from "./sheetKey";
import { WORDS } from "./words";
import { ladderAt } from "./ladder";
import { ruleSub } from "./level";
import { clean, lc } from "./names";
import { rowTitle } from "./grouphead";
import type { TreeTier } from "../answers.generated";
import { srcSheet, srcsSheet } from "./sheets/sources";
import { speciesSheet } from "./sheets/species";
import { ALL_SOURCES_KEY, allSourcesSheet } from "./sheets/allsources";
import { TROUT_SOURCES_KEY, troutSourcesSheet } from "./sheets/trout";
import { fmtDay } from "./strip";
import { tableCovers } from "./others";

const para = (s: string, tone?: "small" | "note" | "mono"): SheetBlock => (tone ? { k: "para", text: [text(s)], tone } : { k: "para", text: [text(s)] });

const shutsAllYear = (r: RuleView): boolean => r.f.take === 0 && r.f.may_target === false && !r.f.when;
/**
 * (T1105) Whether an inherited closure gives way here to this water's own row, for every fish it speaks about: the pipeline's
 * verdict (ladder step 3c, reason `own_row`), read off the day's frame. A closure carries that reason for nothing else
 * (`test_t1053_all_year_closure_yields.py` pins it), and on every day of the year alike. False without a frame, where it still
 * holds for one fish, and where the own row closes all year too (Still Creek): "does not apply here" could read as open there.
 */
function replacedByOwnRow(inp: RegsInputs, r: RuleView): boolean {
  if (r.via !== "trib" || !shutsAllYear(r) || !inp.frames) return false;
  const L = ladderAt(inp.frames.ladder, inp.statics.ladderReasons as readonly string[], inp.statics.ladderReasonState as readonly string[]);
  const said = [...(L?.values() ?? [])].flatMap((o) => [o.none, o.hatchery, o.wild]).flatMap((m) => m.get(r.rix) ?? []);
  return said.length > 0 && said.every((v) => v.reason === "own_row" && v.by !== undefined && !shutsAllYear(inp.rules.get(v.by)));
}

/** (T1105) The release words a rule's row as "This water’s own row in the <book>: <water>."; on a page that only inherits the
 *  rule the row is the other water's. Any other sentence stays as it is. */
export function theirRow(applies: string): string {
  const m = /^This water’s own row in the ([^:]+): ((?:[^.]*\bSt\. )?[^.]+)\.(?= |$)/.exec(applies);
  return m ? WORDS.SHEET_THEIR_ROW(m[2]!, m[1]!) + applies.slice(m[0].length) : applies;
}

/** (T1105: first, where it holds, that this water's own rule replaces it.) sheetHtml rule branch over openRule: applies paragraphs, the exact words, the plain sentence, notes, the technical fold,
 *  the book pages. */
function ruleSheet(key: SheetKey, r: RuleView, ctx: SheetCtx): SheetVM {
  const f = r.facts;
  const blocks: SheetBlock[] = [
    ...(replacedByOwnRow(ctx.inp, r) ? [para(WORDS.SHEET_REPLACED(ctx.page.header.name))] : []),
    ...[f?.applies, f?.applies_trib].filter((a): a is string => !!a).map((a) => para(r.via === "trib" ? theirRow(a) : a)),
    { k: "head", text: WORDS.SHEET_EXACT },
    { k: "quote", text: clean(r.export.verbatim) },
    ...(f?.plain ? [para(f.plain, "small")] : []),
    ...r.notes.map((n) => para(WORDS.SHEET_NOTE + n, "note")),
    { k: "fold", summary: WORDS.SHEET_TECH, open: false,
      body: [{ k: "para", tone: "mono", text: [text(r.key), text(" "), text(JSON.stringify(r.export.fields, null, 1))] }] },
    { k: "pages", line: ruleBook(r) },
  ];
  return { key, title: clean(r.export.label || WORDS.SHEET_RULE), sub: ruleSub(r), blocks };
}

/** prototype pageLink: a PRINTED page as a bare book run, its PDF page from the one printed → PDF map (`Statics.pdfPages`);
 *  a page the map lacks is unlinked (pdf null). */
const pageRun = (inp: { readonly statics: Pick<Statics, "pdfPages"> }, printed: number, boxes?: GlossaryTerm["boxes"]): Run => {
  const pdf = inp.statics.pdfPages[printed] ?? null;
  // (T1380) where the term's definition stands on that page, to highlight; a release built before it carries none
  const box = boxes?.filter((b) => b.pdf === pdf);
  return { t: "book", printed, pdf, bare: true, ...(box?.length ? { box } : {}) };
};

/** prototype glossBody: the plain words, the example, the book's own words folded, then "Rule book" + the pages. */
export function glossBlocks(inp: { readonly statics: Pick<Statics, "pdfPages"> }, t: GlossaryTerm): SheetBlock[] {
  const out: SheetBlock[] = [para(t.says)];
  if (t.example) out.push({ k: "example", text: [text(WORDS.SHEET_FOR_EXAMPLE), text(" "), text(t.example)] });
  // (T288) a p.80 definition's plain words ARE the book's: no fold repeating them
  if (t.quote && squash(t.quote) !== squash(t.says))
    out.push({ k: "fold", summary: WORDS.SHEET_BOOK_WORDS, open: false, body: [{ k: "quote", text: t.quote }] });
  if (t.pages.length) {
    const line: Run[] = [text(WORDS.BOOK)];
    for (const p of t.pages) line.push(text(" "), pageRun(inp, p, t.boxes));
    out.push({ k: "pages", line });
  }
  return out;
}

const termOf = (inp: RegsInputs, id: string): GlossaryTerm | null => inp.statics.glossary.terms.find((t) => t.id === id) ?? null;

/** sheetHtml gl branch: one term → its own sheet; several → "What these words mean" with a section per term. */
function glossSheet(key: SheetKey, inp: RegsInputs, ids: readonly string[]): SheetVM | null {
  const terms = ids.map((id) => termOf(inp, id)).filter((t): t is GlossaryTerm => !!t);
  if (!terms.length) return null;
  if (terms.length === 1) return { key, title: terms[0]!.term, sub: null, blocks: glossBlocks(inp, terms[0]!) };
  return { key, title: WORDS.TERMS_MANY, sub: null,
    blocks: terms.map((t) => ({ k: "term", id: t.id, title: t.term, body: glossBlocks(inp, t) })) };
}

const norm1 = (t: string | null | undefined): string => squash(t || "").toLowerCase();

/** the rules' group code for every trout and char */
const TROUT_CHAR = "TROUT_CHAR";

/**
 * (T1971) The trout and char example from THIS water's numbers. The trout row carries its total's rule (`pool`: the daily
 * quota that possession multiplies, p.80) and the number kept here (`daily`). Where the region gives fewer of the total
 * from streams, the example says which number is doubled (the pipeline's own sentence, `card.possession_of`). Null: no trout
 * or char is kept on this day; no one total stands behind the row; one of them has another possession limit (Region 7's
 * lake and bull trout: 1 day's fish) or a daily limit above the total (Kootenay Lake's 10 rainbow). One sentence about
 * "trout and char" would be wrong for that fish. Never a number of another water.
 */
function troutPossession(inp: RegsInputs, by: RuleView | null): { example: string; doubles: string | null } | null {
  const perDaily = by?.f.per_daily;
  if (!by || typeof perDaily !== "number") return null;
  const isGroup = (x: RuleView): boolean => ((x.f.species ?? []) as readonly string[]).includes(TROUT_CHAR);
  const kept = (inp.frames?.rows.rows ?? []).filter((r) => r.kind === "keep" || r.kind === "no_limit");
  const row = kept.find((r) => r.kind === "keep" && r.pool !== null && isGroup(inp.rules.get(r.pool)));
  if (!row || row.pool === null || row.daily === null) return null;
  const pool = inp.rules.get(row.pool), total = pool.f.take;
  if (typeof total !== "number") return null;
  const others = kept.filter((r) => r.members.some((m) => pool.species.includes(m)));
  if (others.some((r) => r.daily === null || r.daily > total)) return null;
  const daysOf = (fish: string): unknown[] => {
    const f = inp.frames?.rows.fish[fish];
    return [f?.hatchery, f?.wild].flatMap((x) => (x?.roles ?? []).filter(([, role]) => role === "possession")
      .map(([rix]) => inp.rules.get(rix).f.per_daily).filter((n) => n !== undefined));
  };
  const days = others.flatMap((r) => r.members).filter((m) => pool.species.includes(m)).map(daysOf);
  if (!days.every((d) => d.length && d.every((n) => n === perDaily))) return null;
  const example = WORDS.POSSESSION_EXAMPLE(total, total * perDaily, perDaily);
  if (row.daily === total) return { example, doubles: null };
  const fromStreams = [...(inp.ruleset?.reach ?? []), ...(inp.ruleset?.trib ?? [])].map((rix) => inp.rules.get(rix)).some((r) =>
    r.export.entry_id === pool.export.entry_id && r.f.within === pool.export.rule_id && r.f.water === "stream"
    && r.f.take === row.daily && !r.f.lengths && isGroup(r));
  return fromStreams ? { example, doubles: WORDS.POSSESSION_DOUBLES(perDaily, total, row.daily) } : null;
}

/** sheetHtml pos branch: the Keep tab's possession sentence, the term's plain words unless they restate it, the examples
 *  with this water's numbers (trout and char, then the rows' own; none when there is none, T1971), the line on two regions,
 *  the book's words folded, then "Source ›" + the rule's pages. */
function possessionSheet(key: SheetKey, ctx: SheetCtx): SheetVM | null {
  const o = ctx.page.keep.possession;
  if (!o) return null;
  const t = termOf(ctx.inp, o.term), r = ctx.inp.rules.byKey?.(o.rule) ?? null;
  const blocks: SheetBlock[] = [para(o.says)];
  if (t && t.says && norm1(t.says) !== norm1(o.says)
      && !norm1(t.says).includes(norm1(o.says).replace(/^possession: ?/, "").replace(/\.$/, ""))) blocks.push(para(t.says, "small"));
  const stored = (ctx.inp.frames?.rows.rows ?? []).flatMap((row) => row.group?.possession ?? []);
  const trout = troutPossession(ctx.inp, r);
  const own = [...(trout && !stored.some((p) => p.example === trout.example) ? [trout] : []), ...stored];
  if (own.length) {
    blocks.push({ k: "example", text: [text(WORDS.SHEET_FOR_EXAMPLE)] });
    blocks.push({ k: "list", tone: "small", items: own.map((p) => ({ line: [text(p.example)], strong: p.doubles || null })) });
  }
  blocks.push(para(WORDS.POSSESSION_TWO_REGIONS, "small"));
  if (t?.quote) blocks.push({ k: "fold", summary: WORDS.SHEET_RULE_BOOK_WORDS, open: false, body: [{ k: "quote", text: t.quote }] });
  const book = ruleBookLine(r);
  blocks.push({ k: "source", line: [{ t: "link", s: WORDS.SHEET_SOURCE_LINK, open: `rule:${o.rule}` }, ...(book.length ? [text(" "), ...book] : [])] });
  return { key, title: WORDS.POSSESSION, sub: null, blocks };
}

/** (T475 ask 1) the headline's ⓘ: the stored `headline.info` of card row `rowIx` — how the share stands to the regional
 *  total, the card's own kept-elsewhere examples (each the store's, gate-proved), then "Source ›" + the share rule's pages.
 *  Null when the row carries none. */
function shareSheet(key: SheetKey, ctx: SheetCtx, rowIx: number): SheetVM | null {
  const info = ctx.env?.card?.rows[rowIx]?.raw.group?.headline?.info;
  if (!info) return null;
  const r = ctx.inp.rules.get(info.by);
  const blocks: SheetBlock[] = [para(info.says)];
  if (info.examples.length) {
    blocks.push({ k: "example", text: [text(WORDS.SHEET_FOR_EXAMPLE)] });
    blocks.push({ k: "list", tone: "small", items: info.examples.map((w) => ({ line: [text(w.q)], strong: w.a })) });
  }
  if (!r.missing) {
    const book = ruleBookLine(r);
    blocks.push({ k: "source", line: [{ t: "link", s: WORDS.SHEET_SOURCE_LINK, open: `rule:${r.key}` }, ...(book.length ? [text(" "), ...book] : [])] });
  }
  return { key, title: info.title, sub: null, blocks };
}

/**
 * (T481, owner 2026-11-07) "Fishing more than one water today? ›" under a region's total: how that total holds across
 * waters, in the water's own numbers — every one the store's (the row's tree: the root total and its scope, the share and
 * where it counts from; the title is rowTitle's). Null where the row's root is not a region's total.
 */
function multiSheet(key: SheetKey, ctx: SheetCtx, rowIx: number): SheetVM | null {
  const row = ctx.env?.card?.rows[rowIx], root = row?.raw.group?.tree[0];
  const scope = root && root.n != null && !root.whose ? / across (.+?)(?:, (?:lakes|streams) included)?$/.exec(root.says)?.[1] : null;
  if (!row || !root || root.n == null || !scope) return null;
  // (T1407, owner 2026-12-07) a total drawn from two regions' tables (the store's `scope.both`, RULINGS Z4) is each
  // region's own quota over its own waters, never one limit across both: the sheet says this water's number only
  const group = lc(rowTitle(row, ctx.inp)), both = !!row.raw.scope?.both;
  const head = !both ? WORDS.MULTI_TOTAL(scope, root.n, group)
    : (ctx.inp.item?.kind ?? ctx.inp.key?.kind) === "lake" ? WORDS.MULTI_HERE_LAKE(root.n, group) : WORDS.MULTI_HERE_WATER(root.n, group);
  const items: string[] = [head];
  const share = root.children.find((c): c is TreeTier => c.node === "tier" && c.tier === "share");
  const from = share ? /from (this stream|this lake|streams|lakes)/.exec(share.says)?.[0] : null;
  // (T1407 review) a two-region row says nothing about other waters (the owner's pick): no share line there
  if (!both && share && share.n != null && from) items.push(WORDS.MULTI_SHARE(share.n, from, root.n));
  items.push(WORDS.MULTI_OWN, WORDS.MULTI_POSSESSION);
  const blocks: SheetBlock[] = [{ k: "list", items: items.map((s) => ({ line: [text(s)], strong: null })) }];
  const r = ctx.inp.rules.get(root.by);
  if (!r.missing) {
    const book = ruleBookLine(r);
    blocks.push({ k: "source", line: [{ t: "link", s: WORDS.SHEET_SOURCE_LINK, open: `rule:${r.key}` }, ...(book.length ? [text(" "), ...book] : [])] });
  }
  return { key, title: WORDS.MULTI_TITLE, sub: null, blocks };
}

/** sheetHtml hatch branch over page v36 adiposeHtml: the two fins, the plain how-to, then the hatchery_wild term. */
function hatchSheet(key: SheetKey, inp: RegsInputs): SheetVM {
  const hw = termOf(inp, "hatchery_wild");
  const blocks: SheetBlock[] = [
    { k: "adipose", figures: [
      { variant: "wild", caption: [text(WORDS.SHEET_HATCH_WILD), text(WORDS.SHEET_HATCH_WILD_CAP)] },
      { variant: "clipped", caption: [text(WORDS.SHEET_HATCH_CLIPPED), text(WORDS.SHEET_HATCH_CLIPPED_CAP)] }] },
    para(WORDS.SHEET_HATCH_LOOK, "small"),
  ];
  // the prototype's .htw: the term under a small heading, its words small (sub) — a note under the drawings, not a second sheet
  if (hw) blocks.push({ k: "head", text: hw.term }, ...glossBlocks(inp, hw).map((b): SheetBlock => (b.k === "para" ? { ...b, tone: "small" } : b)));
  return { key, title: WORDS.SHEET_HATCH_TITLE, sub: WORDS.SHEET_HATCH_SUB, blocks };
}

/** The sheet a key opens on this page; null when the key does not apply here (or its kind is not built yet). Never throws. */
export function sheetOf(ctx: SheetCtx, key: SheetKey): SheetVM | null {
  if (!parseSheetKey(key)) return null;
  if (key.startsWith("rule:")) { const r = ctx.inp.rules.byKey?.(key.slice(5)) ?? null; return r ? ruleSheet(key, r, ctx) : null; }
  if (key.startsWith("gl:")) return glossSheet(key, ctx.inp, key.slice(3).split(","));
  if (key === "pos:pos") return possessionSheet(key, ctx);
  if (key === "hatch") return hatchSheet(key, ctx.inp);
  if (key === ALL_SOURCES_KEY) return allSourcesSheet(ctx, (k) => sheetOf(ctx, k));
  if (key.startsWith("srcs:")) return srcsSheet(ctx, key);
  if (key === TROUT_SOURCES_KEY) {
    // (T810 P) the trout table's sheets: only where today's table is drawn (a table, not refused)
    const t = ctx.page.keep.trout;
    return t?.kind === "table" ? troutSourcesSheet(key, t, ctx.inp.rules, `${ctx.page.header.name}${WORDS.DOT}${fmtDay(ctx.page.day)}`) : null;
  }
  // (T1031) the species sheets, Identification | Sources: a trout row's (`tf:`), an Other fish row's (`other:`), a fish's (`sp:`)
  const species = speciesSheet(ctx, key);
  if (species !== undefined) return species;
  // (T810 S) a row's own sheets are the other fish's: a row the trout table covers opens none (its sheets are `tf:`)
  const rowOf = (at: number): number | null => { const ix = +key.slice(at); return tableCovers(ctx.inp).includes(ix) ? null : ix; };
  if (key.startsWith("src:r")) { const ix = rowOf(5); return ix === null ? null : srcSheet(ctx, key, ix); }
  if (key.startsWith("share:r")) { const ix = rowOf(7); return ix === null ? null : shareSheet(key, ctx, ix); }
  if (key.startsWith("multi:r")) { const ix = rowOf(7); return ix === null ? null : multiSheet(key, ctx, ix); }
  return null;
}

// ── the golden comparison form ────────────────────────────────────────────────────────────────────────────────────────

export interface SheetLines {
  title: string; sub: string | null; folds: { summary: string; open: false }[];
  pages: { text: string; pdf: number | null }[]; lines: string[]; nested: string[];
}

/** One run's sheet key (golden `nested`: data-open / data-rule / data-gl), in document order. A `src:` link is not one: the
 *  page opens a row's sources by `data-src`, which the golden's nested keys do not list. */
function keysOf(l: Line, out: string[]): void {
  for (const r of l) {
    if (r.t === "link" && typeof r.open === "string") { if (!r.open.startsWith("src:") && !r.open.startsWith("share:") && !r.open.startsWith("multi:")) out.push(r.open); }
    else if (r.t === "term") out.push(`gl:${r.ids.join(",")}`);
  }
}

/** Every sheet key a drawn VM opens (a group's pictures, ⓘ terms, links), in the VM's field order — the nested keys of a
 *  `group` block, whose lines the caller words. */
function keysDeep(x: unknown, out: string[]): void {
  if (Array.isArray(x)) { for (const y of x) keysDeep(y, out); return; }
  if (!x || typeof x !== "object") return;
  const o = x as Record<string, unknown>;
  if (o.t === "term" && Array.isArray(o.ids)) { out.push(`gl:${(o.ids as string[]).join(",")}`); return; }
  if (o.t === "link") { if (typeof o.open === "string" && !o.open.startsWith("src:") && !o.open.startsWith("share:") && !o.open.startsWith("multi:")) out.push(o.open); return; }
  if (typeof o.code === "string" && typeof o.open === "string" && o.sil === false) { out.push(o.open); return; }
  for (const [k, v] of Object.entries(o)) if (k !== "more") keysDeep(v, out);
}

/** Every linked book page a drawn VM holds, in its field order (a `group` block's pages). */
function booksDeep(x: unknown, out: SheetLines["pages"]): void {
  if (Array.isArray(x)) { for (const y of x) booksDeep(y, out); return; }
  if (!x || typeof x !== "object") return;
  const o = x as Record<string, unknown>;
  if (o.t === "book") { if (typeof o.pdf === "number") out.push({ text: plain([o as Run]), pdf: o.pdf }); return; }
  for (const v of Object.values(o)) booksDeep(v, out);
}

/** Options of the comparison form: the Keep group's drawn lines (the Keep tab's own projection — a `group` block is drawn
 *  by the Keep group component, so its words are compared the way the Keep parity compares them). */
export interface SheetLinesOpts { readonly groupLines?: (g: GroupVM) => readonly string[] }

/** golden.mjs `books()`: every LINKED page (an `a.book`) in order; an unlinked page is not a link. */
function booksOf(l: Line, out: SheetLines["pages"]): void {
  for (const r of l) if (r.t === "book" && r.pdf !== null) out.push({ text: plain([r]), pdf: r.pdf });
}

/**
 * The sheet as golden.mjs records it: the title and sub, every fold (closed), every linked book page, one text line per
 * block (golden `lines()`: a fold's summary, then its body; a term's title, then its body; a list's items one each), the
 * nested sheet keys. Runs of one Line concatenate as is, then collapse (contracts §1 plain()); separate elements of one
 * drawn line (a ladder line's words, tag, where it applies and pages; a rule row's title, level, applies and pages) join
 * with one space. A `link` block is the prototype's inline `.linkrow` button: it ends the line before it.
 */
export function sheetLines(vm: SheetVM, opts: SheetLinesOpts = {}): SheetLines {
  const out: SheetLines = { title: vm.title, sub: vm.sub, folds: [], pages: [], lines: [], nested: [] };
  const nested: string[] = [];
  const line = (l: Line) => { const s = plain(l); if (s) out.lines.push(s); booksOf(l, out.pages); keysOf(l, nested); };
  const str = (s: string) => { const t = squash(s); if (t) out.lines.push(t); };
  /** one drawn line of separate elements (one space between them) */
  const parts = (...xs: (string | Line | null | undefined)[]) => {
    const s = squash(xs.map((x) => (x == null ? "" : typeof x === "string" ? x : plain(x))).filter(Boolean).join(" "));
    if (s) out.lines.push(s);
    for (const x of xs) if (x && typeof x !== "string") booksOf(x, out.pages);
  };
  const walk = (bs: readonly SheetBlock[]): void => {
    for (const b of bs) {
      switch (b.k) {
        case "para": case "example": case "value": line(b.text); break;
        case "pages": case "source": line(b.line); break;
        case "link": {
          const s = plain(b.line), last = out.lines.length - 1;
          if (s && last >= 0) out.lines[last] = squash(`${out.lines[last]} ${s}`); else if (s) out.lines.push(s);
          booksOf(b.line, out.pages); keysOf(b.line, nested); break;
        }
        case "head": case "quote": str(b.text); break;
        case "list": b.items.forEach((it) => line(it.strong ? [...it.line, text(" "), text(it.strong)] : it.line)); break;
        case "fold": out.folds.push({ summary: b.summary, open: false }); str(b.summary); walk(b.body); break;
        case "term": str(b.title); walk(b.body); break;
        case "adipose": b.figures.forEach((f) => line(f.caption)); break;
        case "rule": parts(b.title, ...(b.level ? [b.level] : []), ...(b.quote ? [WORDS.SHEET_QUOTED(b.quote)] : []), ...b.applies, b.book); nested.push(b.open); break;
        case "image": str(b.credit); break;
        case "pictures":
          str(b.pics.flatMap((p) => (p.sil ? [] : [p.caption])).join(" "));
          for (const p of b.pics) if (!p.sil) nested.push(p.open);
          break;
        case "rowTitle": str(b.title + (b.scope ?? "")); break;
        case "weekBox": parts(b.day, b.scope); str(b.status); str(b.says); break;
        case "ladder":
          if (b.q) str(b.q);
          if (b.result) str(WORDS.CHECK + b.result);
          for (const st of b.steps) {
            str(st.level);
            for (const l of st.lines) {
              parts(l.text, l.tag, ...l.applies, l.book); keysOf(l.text, nested);
              if (l.rule) nested.push(`rule:${l.rule}`);
              (l.notes ?? []).forEach(str);
            }
          }
          break;
        case "flow": {
          // (T883) a step: its kicker (once), its words, what it did and its page on one line; then the answer; the other
          // rules (words, then whose and page); the folded ones
          const step = (s: FlowStepVM, rail: boolean) => {
            if (rail) {
              if (!s.repeat) parts(s.kicker, s.book);
              parts(s.says, s.tag, s.repeat ? s.book : null);
            } else { parts(s.says); parts(s.kicker, s.tag, s.book); }
            keysOf(s.says, nested);
            if (s.rule) nested.push(`rule:${s.rule}`);
            (s.notes ?? []).forEach(str);
          };
          b.flow.steps.forEach((s) => step(s, true));
          if (b.flow.result) str(WORDS.CHECK + b.flow.result);
          if (b.flow.other.length) { str(b.flow.otherHead); b.flow.other.forEach((s) => step(s, false)); }
          if (b.flow.quiet.length) {
            out.folds.push({ summary: b.flow.quietHead, open: false }); str(b.flow.quietHead); b.flow.quiet.forEach((s) => step(s, false));
          }
          break;
        }
        case "sources":
          for (const g of b.groups) {
            if (!b.overruled) str(g.where);
            for (const r of g.rows) {
              if (b.overruled) {
                if (r.key) nested.push(`rule:${r.key}`);   // the card itself opens its rule; its ⓘ sits inside it
                if (r.trib) { str(WORDS.TERM_ONE); nested.push("gl:tributaries"); }
                str(WORDS.SHEET_QUOTED(r.quote)); str(g.where); str(r.role); (r.notes ?? []).forEach((n) => str(WORDS.SHEET_NOTE + n));
              } else { parts(r.title, r.quote); parts(r.role, r.book); }
            }
          }
          break;
        case "group":
          if (!opts.groupLines) throw new Error("sheetLines: a group block's lines are the Keep group's — pass opts.groupLines");
          out.lines.push(...opts.groupLines(b.titled ? b.group : { ...b.group, title: "" }));
          keysDeep(b.group, nested); booksDeep(b.group, out.pages);
          break;
      }
    }
  };
  walk(vm.blocks);
  out.nested = [...new Set(nested)];
  return out;
}
