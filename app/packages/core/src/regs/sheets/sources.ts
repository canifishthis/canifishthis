/**
 * T36 part 2 — the two "where it comes from" sheets: an item's Sources (`srcs:`) and a row's every regulation line
 * (`src:rN`). (The licence's "Where each one comes from" `licsrc:` sheet is removed, owner 2026-11-04.)
 *
 * Owner rule 2026-10-21: nothing here decides a regulation. The rules an item's source line names are T30–T32's
 * (`SourceLineVM.keys`, read off the stored gear answer); a row's rules and their roles are the stored
 * `rows_decided.roles` and lifts, gathered by decided.ts `rowSources` (page v36 rowSources). This file selects them for a key and words them as the prototype's sheet does.
 *
 * Ports (regs-v11.html @ 7fb6809f): sheetHtml srcs: / src: branches, groupedSources, itemSrc (SRCS), levelOf,
 * downWater; page_v36.js openRowSources, srcCard, ROLE, WINS.
 */
import { ruleBook } from "../book";
import type { CardModel } from "../card";
import { WINS, rowSources, type LadderItem } from "../decided";
import { closedGate } from "../describe";
import { downWater, levelWord } from "../gear";
import { rowTitle } from "../grouphead";
import type { RuleView } from "../inputs";
import type { SheetBlock, SheetCtx, SheetVM, SourceLineVM, SourceRowVM } from "../model";
import { clean } from "../names";
import type { SheetKey } from "../sheetKey";
import { fmtDay } from "../strip";
import { ROLE, SRCS_SHEET, WORDS } from "../words";
import { text } from "../line";

// ── srcs: ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The source line a `srcs:` key belongs to on this page (T30 Gear: mode / lines / hook / weight / bait; T32 Methods: ways
 *  / boats / always), and the heading of the section that draws it (T1559: the sheet is titled for it, as the line's
 *  "Who says so ›" is spoken for it, T60). */
function sourceLineOf(ctx: SheetCtx, key: SheetKey): { src: SourceLineVM; what: string } | null {
  const { gear, methods } = ctx.page;
  const all: [SourceLineVM | null | undefined, string][] = [
    ...[gear?.src, gear?.mode?.src, ...(gear?.lines ?? []).map((l) => l.src), gear?.bait?.src].map((s): [SourceLineVM | null | undefined, string] => [s, WORDS.TAB_GEAR]),
    [methods?.ways?.src, methods?.ways?.label ?? ""], [methods?.boats?.src, methods?.boats?.label ?? ""],
    [methods?.reference?.src, methods?.reference?.title ?? ""]];
  const hit = all.find(([s]) => s?.open === key);
  return hit ? { src: hit[0]!, what: hit[1] } : null;
}

/** (T1559) THE GROUPS OF A `srcs:` SHEET, nearest maker first: this water's own row, a downstream water's row (one group per
 *  water), a named area, federal or park, the region's table, all of B.C. (the order `SHEET_SRC_SUB` states for a row's
 *  sheet). Each group's head names who made its rules and how many; a line every rule of the group shares ("A B.C.-wide
 *  rule — everywhere in B.C.") is said once under the head, never on each row. */
const GROUP_ORDER = [0, 1, 2, -1, 3, 4] as const;

function groupHead(r: RuleView): string {
  if (r.rank === 1) return SRCS_SHEET.FROM_DOWN(downWater(r));
  if (r.rank === 4) return SRCS_SHEET.BC;
  if (r.rank === 3) return levelWord(r);
  if (r.rank === 2) return SRCS_SHEET.AREA(r.export.prov?.entry_name ?? "");
  if (r.rank === -1) return SRCS_SHEET.FED;
  return SRCS_SHEET.WATER;
}

/** The "where it applies" line most rules of a group share, said once under its head (a lone rule's own line too); a rule
 *  whose line differs keeps its own. "" when no line is held by more than one rule of a bigger group. */
function sharedLine(lines: readonly string[]): string {
  const n = new Map<string, number>();
  for (const l of lines) if (l) n.set(l, (n.get(l) ?? 0) + 1);
  const [best, count] = [...n].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return lines.length === 1 || count > 1 ? best : "";
}

const appliesOf = (r: RuleView): string[] => [r.facts?.applies, r.facts?.applies_trib].filter((a): a is string => !!a);

function groupedBlocks(rules: readonly RuleView[]): SheetBlock[] {
  const groups = new Map<string, RuleView[]>();
  const sorted = [...rules].sort((a, b) => GROUP_ORDER.indexOf(a.rank as never) - GROUP_ORDER.indexOf(b.rank as never));
  for (const r of sorted) { const h = groupHead(r); groups.set(h, [...(groups.get(h) ?? []), r]); }
  const out: SheetBlock[] = [];
  for (const [head, rs] of groups) {
    const shared = sharedLine(rs.map((r) => appliesOf(r).join(" ")));
    const body: SheetBlock[] = [...(shared ? [{ k: "para", tone: "small", text: [text(shared)] } as const] : []),
      ...rs.map((r): SheetBlock => ({ k: "rule", title: clean(r.export.label || WORDS.SHEET_RULE), level: "",
        applies: appliesOf(r).join(" ") === shared ? [] : appliesOf(r), quote: clean(r.export.verbatim), book: ruleBook(r), open: `rule:${r.key}` }))];
    const label = `${head}${WORDS.DOT}${SRCS_SHEET.COUNT(rs.length)}`;
    out.push({ k: "head", text: label }, ...body);
  }
  return out;
}

/** sheetHtml srcs: — the rules behind one item's source line. (T1559) Titled for its section, subtitled with the water and
 *  the day, its rules grouped by who made them with the book's exact words on each row. */
export function srcsSheet(ctx: SheetCtx, key: SheetKey): SheetVM | null {
  const at = sourceLineOf(ctx, key), rules = ctx.inp.rules;
  if (!at || !rules.byKey) return null;
  const found = at.src.keys.map((k) => rules.byKey!(k)).filter((r): r is RuleView => !!r);
  return { key, title: SRCS_SHEET.TITLE(at.what), sub: `${ctx.page.header.name}${WORDS.DOT}${fmtDay(ctx.page.day)}`,
           blocks: groupedBlocks(found) };
}

// ── src:rN ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/** page v36 openRowSources `card`: the role's words, the rule it lost to (its exact words), the fish it holds for. */
function roleText(it: LadderItem, allMembers: readonly string[]): string {
  let t = ROLE[it.role] ?? it.role;
  if (it.role === "governs" && it.r.kind === "gate") t = closedGate(it.r) ? WORDS.SHEET_CLOSES_IT : WORDS.SHEET_RELEASE_ALL;
  if (it.by && !it.by.missing) t += " " + WORDS.SHEET_QUOTED(clean(it.by.export.verbatim));
  if (it.spp.size && it.spp.size < allMembers.length)
    t += WORDS.DOT + ((it.r.facts?.subsets ?? []).find((x) => sameSet(x.fish as readonly string[], [...it.spp]))?.for || WORDS.SHEET_NO_FOR);
  return t;
}

/** page v36 srcCard's "whose" line: the rule's provenance. */
const whoseOf = (r: RuleView): string => r.export.prov.who || r.export.prov.entry_name || "";

/**
 * page v36 openRowSources in the prototype's groupedSources: "These decide it (N)" — the deciding rules grouped under whose
 * they are (first seen first), each its title and exact words, its role and pages — then "Overruled (N)", folded, each
 * card as page v36 drew it. Title the row's; sub the water and the day.
 */
export function srcSheet(ctx: SheetCtx, key: SheetKey, rowIx: number): SheetVM | null {
  const env = ctx.env, card: CardModel | undefined = env?.card, row = card?.rows[rowIx];
  if (!env || !card || !row) return null;
  const items = rowSources(row, card, env.settled, ctx.inp);
  const won = items.filter((i) => WINS.includes(i.role)), lost = items.filter((i) => !WINS.includes(i.role));
  const rowVM = (it: LadderItem): SourceRowVM => ({ key: it.r.missing ? null : it.r.key, title: it.r.facts?.title || null,
    quote: clean(it.r.export.verbatim), role: roleText(it, row.allMembers), book: ruleBook(it.r) });
  const groups: { where: string; rows: SourceRowVM[] }[] = [];
  for (const it of won) {
    const where = whoseOf(it.r), g = groups.find((x) => x.where === where);
    if (g) g.rows.push(rowVM(it)); else groups.push({ where, rows: [rowVM(it)] });
  }
  const blocks: SheetBlock[] = [{ k: "head", text: WORDS.SHEET_DECIDE_IT(won.length) }, { k: "sources", groups }];
  if (lost.length) blocks.push({ k: "fold", summary: WORDS.SHEET_OVERRULED(lost.length), open: false, body: [{ k: "sources", overruled: true,
    groups: lost.map((it) => ({ where: whoseOf(it.r), rows: [{ ...rowVM(it), book: [], notes: it.r.notes,
      trib: it.r.via === "trib" || it.r.rank === 1 }] })) }] });
  return { key, title: rowTitle(row, ctx.inp), sub: WORDS.SHEET_SRC_SUB(ctx.page.header.name, fmtDay(ctx.page.day)), blocks };
}
