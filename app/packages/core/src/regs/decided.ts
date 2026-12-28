/**
 * "How this was decided" (T19b): the ladder a row folds under it — what decides it, level by level, each rule's sentence,
 * its role and its Rule book page; then "Rules that don’t apply here (N)". The Keep tab's form (no `members`) and the
 * form T36's `other:` sheet uses (`members` + `res`).
 *
 * Named decided.ts, not the ticket's ladder.ts: T07's ladder.ts (ladderAt, the verdict decoder) already holds that name.
 *
 * Owner rule 2026-10-21 (decisions.md, "The backend answers; the app only reads"): every role here is the PIPELINE's — `rows_decided.roles` [rix, role, by] (which
 * rule governs, contains, narrows, is replaced, agrees, falls away, is moot, and by what) and the ladder's stored lifts
 * (`settled.lifted`). This file gathers them per row (page v36 rowSources), sorts them for reading (the roles the page
 * counts as deciding first, then by level) and words them; it never decides a role. The roles it groups as "deciding"
 * (WINS) and the questions they answer (LADDER_Q) are page v36's reading tables, not a ranking of rules. The result line
 * ("Closed here.", "Release every one here.") is the stored row kind in words.
 *
 * Ports (inventory names, regs v38 @ 7fb6809f): page_v36 rowSources, ladderHtml (+ its line / steps / forFish / subsetOf),
 * WINS, SAYS, QORDER, LOSES, byName, levelHead, say, shortLabel, sameSet; prototype buildKeep restates notes (rnote).
 */
import type { CardModel, HydRow } from "./card";
import { closedGate } from "./describe";
import type { RegsInputs, RuleView } from "./inputs";
import { text, type Line, type Run } from "./line";
import type { FlowRailVM, FlowVM, LadderStepVM, LadderVM } from "./model";
import { cap, clean, lcNames } from "./names";
import type { Settled } from "./settle";
import { ruleBook } from "./book";
import { LADDER_Q, LEVEL_HEAD, LOSES, SAYS, WORDS, pageWaterNoun } from "./words";
import { storyOf } from "./story";
import { flowOf, flowOfDecided, type DownScope } from "./flow";
import { DECIDE } from "./decidedWords";
import { reportFailure } from "../failure";

/** One rule's place in a row's ladder (page v36 rowSources item): its role and what it lost to, for which fish. */
export interface LadderItem {
  readonly r: RuleView; readonly role: string;
  /** The rule that replaced / lifted / agrees with it (page v36 `by`, here the rule itself). */
  readonly by: RuleView | null;
  readonly spp: ReadonlySet<string>;
  /** (T883) a trout rule whose stored role holds for one origin's fish only: the flow says which ("Wild ones: …") */
  readonly origin?: "hatchery" | "wild";
}

/** The roles page v36 reads as deciding a row (WINS), and their reading order (QORDER). */
export const WINS: readonly string[] = Object.freeze(["also", "governs", "contains", "narrows", "limit", "floor", "season", "possession_cap", "duty", "possession"]);
export const QORDER: readonly string[] = Object.freeze(["governs", "contains", "narrows", "also", "floor", "limit", "season", "possession_cap", "duty", "possession"]);
const wins = (role: string): number => (WINS.includes(role) ? 1 : 0);

/** The seams a sibling lane owns (T17 rowTitle / scopeOf). */
export interface LadderSeams {
  /** T17 grouphead.ts `rowTitle` (page v36 rowTitle). */
  readonly rowTitle: (row: HydRow, inp: RegsInputs) => string;
  /** T17 grouphead.ts `scopeOf` (page v36 scopeOf) — read for a pool row's result line only. */
  readonly scopeOf?: (row: HydRow, inp: RegsInputs) => string | null;
}
export interface LadderEnv { readonly card: CardModel; readonly settled: Settled; readonly inp: RegsInputs; readonly seams: LadderSeams;
  /** (T883) build the fish sheet's flow too (the other: sheet asks; the Keep tab does not draw it) */
  readonly flow?: true }

/** page v36 say: a rule's plain sentence (answers display.rules[].plain), "" for none. */
export const say = (r: RuleView): string => r.facts?.plain ?? "";

/** page v36 shortLabel(label, row): a rule label shortened for the ladder; the exact words stay in the rule sheet. */
export function shortLabel(label: string, title: string): string {
  let x = clean(label || "");
  if (title && x.toLowerCase().startsWith(title.toLowerCase() + " — ")) x = x.slice(title.length + 3);
  return cap(x.replace(/ per day/g, WORDS.SHORT_A_DAY).replace(/, all species combined/, "")
    .replace(/\(none under (\d+) cm\)/, WORDS.SHORT_CM_PLUS).replace(/\(no more than (\d+) over (\d+) cm\)/, WORDS.SHORT_MAX_OVER)
    .replace(/possession quota is 2 daily quotas/, WORDS.SHORT_HOLD).replace(/ — /g, WORDS.SHORT_COLON).replace(/\s+:/g, ":")
    .replace(/\s+/g, " ").trim());
}

const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/**
 * page v36 rowSources: every role of every member's stored hatchery and wild answer (the rows frame of the card's
 * segment, once per rule + role + by, with the fish it holds for), plus the day's stored lifts of a rule naming one of the
 * row's fish (role "lifted"); one item per rule — a deciding role before any other — deciding roles first, then by level.
 */
export function rowSources(row: HydRow, card: CardModel, settled: Settled, inp: RegsInputs): readonly LadderItem[] {
  const f = card.ctx.s >= 0 ? inp.year?.rowsBySeg[card.ctx.s] ?? null : null;
  const agg = new Map<string, { r: RuleView; role: string; by: RuleView | null; spp: Set<string> }>();
  for (const S of row.allMembers) {
    if (!card.R[S]) continue;
    const a = f?.fish[S];
    for (const d of [a?.hatchery, a?.wild]) {
      if (!d) continue;
      // page hydRes: the roles keyed by rule key (a later entry for the same key replaces the earlier one, in its place)
      const roles = new Map<string, { r: RuleView; role: string; by: RuleView | null }>();
      for (const [rix, role, by] of d.roles) { const r = inp.rules.get(rix); roles.set(r.key, { r, role, by: by == null ? null : inp.rules.get(by) }); }
      for (const v of roles.values()) {
        const k = `${v.r.key}|${v.role}|${v.by?.key ?? ""}`;
        let it = agg.get(k);
        if (!it) agg.set(k, it = { ...v, spp: new Set() });
        it.spp.add(S);
      }
    }
  }
  for (const [ix, by] of settled.lifted) {
    const r = inp.rules.get(ix);
    if (r.species.some((s) => row.allMembers.includes(s))) agg.set(r.key + "lift", { r, role: "lifted", by: inp.rules.get(by), spp: new Set() });
  }
  const best = new Map<string, LadderItem>();
  [...agg.values()].sort((a, b) => wins(b.role) - wins(a.role)).forEach((it) => { if (!best.has(it.r.key)) best.set(it.r.key, it); });
  return [...best.values()].sort((a, b) => wins(b.role) - wins(a.role) || a.r.rank - b.r.rank);
}

const winItem = (r: RuleView): LadderItem => ({ r, role: "governs", by: null, spp: new Set() });

/** (T1673) `rowSources`, or the row's own rule where its fish have no stored answer ("Protected species"): never an empty list
 *  for a row that a rule decides. */
export function rowItems(row: HydRow, card: CardModel, settled: Settled, inp: RegsInputs): readonly LadderItem[] {
  const items = rowSources(row, card, settled, inp);
  return items.length || !row.win ? items : [winItem(row.win)];
}

/** (T892) A row's stored answers, one per fish × origin it covers (the rows frame's hatchery and wild answer of each of
 *  its fish, as rowSources reads them): what the table row's tributary line is checked against (flow.ts `DownScope`). */
function rowScope(row: HydRow, card: CardModel, inp: RegsInputs): DownScope {
  const f = card.ctx.s >= 0 ? inp.year?.rowsBySeg[card.ctx.s] ?? null : null;
  const cells = row.allMembers.filter((S) => card.R[S]).flatMap((S) => {
    const a = f?.fish[S];
    return [a?.hatchery, a?.wild].flatMap((d) => (d ? [d] : []));
  });
  return { cells, rules: inp.rules };
}

/** (T892) The waters the row's fish sheet names "<that water> · its tributaries" on a deciding step, for every fish of
 *  the row (`FlowVM.down`): the sheet's own flow (`ladderOf` with `flow`), so the Keep tab's row says what the sheet says. */
export function rowDown(row: HydRow, env: Omit<LadderEnv, "flow">): readonly string[] {
  return ladderOf(row, { ...env, flow: true }).flow?.down ?? [];
}

/** page v36 byName: the replacing rule named by its level (its own rank, not the part's). */
function byName(b: RuleView | null, inp: RegsInputs): string {
  if (!b || b.missing) return WORDS.BY_ABOVE;
  const rk = b.baseRank;
  return rk === 0 ? WORDS.BY_WATER(pageWaterNoun(inp))
    : rk === 3 ? WORDS.BY_REGION(b.export.prov.entry_name || WORDS.REGION)
    : rk === 4 ? WORDS.BY_BC : WORDS.BY_ABOVE;
}

/** page v36 levelHead: a level's words (rank 0: the water's name). */
const levelHead = (k: number, inp: RegsInputs): string =>
  LEVEL_HEAD[String(k)] ?? (inp.item?.name || inp.place?.name || WORDS.THIS_WATER);

type StepLine = LadderStepVM["lines"][number];

/**
 * page v36 ladderHtml. No `members`: the Keep tab's form — the four questions in LADDER_Q order, each with its steps (levels
 * high → low) and the first with the row's result; then the rules that don't apply. With `members` (T36's `other:`
 * sheet): one section of the deciding rules for those fish (no possession), `res` its result, nothing lost.
 */
export function ladderOf(row: HydRow, env: LadderEnv, members?: readonly string[], res?: string): LadderVM {
  const { inp, card, settled, seams } = env;
  const title = seams.rowTitle(row, inp);
  const items: LadderItem[] = rowItems(row, card, settled, inp)
    .filter((it) => !members || !it.spp.size || [...it.spp].some((S) => members.includes(S)));
  // No role is re-classified here (owner rule 2026-10-21): page v36 moved a deciding record_retention rule to "duty"; the
  // pipeline stores it so since rows 31 (`rows.stored_role`), so it is read under "Other rules" as stored.
  // `fields.record_retention` only words the tag.

  // the fish a line is listed for when fewer than the row's (or the item's): its sentence for them is the data's (subsets)
  const forFish = (it: LadderItem): string[] | null => {
    if (!it.spp.size || it.spp.size >= row.allMembers.length) return null;
    const spp = [...it.spp];
    if (members && (spp.every((S) => members.includes(S)) || sameSet(spp.filter((S) => members.includes(S)), members))) return null;
    return spp.filter((S) => !members || members.includes(S));
  };
  const words = (it: LadderItem): { text: Line; missing: boolean } => {
    const fish = forFish(it), ss = fish ? (it.r.facts?.subsets ?? []).find((x) => sameSet(x.fish as readonly string[], fish)) ?? null : null;
    if (fish && !ss) return { text: [text(WORDS.MISSING_SUBSET(it.r.key, fish.join(", ")))], missing: true };
    const main = ss?.plain || say(it.r) || shortLabel(it.r.export.label, title);
    const runs: Run[] = [text(main)];
    if (ss && !ss.plain) runs.push(text(" "), text(ss.for));
    return { text: runs, missing: false };
  };
  const applies = (r: RuleView) => [r.facts?.applies, r.facts?.applies_trib].filter((x): x is string => !!x);
  const wonTag = (it: LadderItem): string => {
    let st = SAYS[it.role] ?? it.role;
    if (it.r.f.record_retention) st = WORDS.RECORD_IT;
    if (it.r.export.type === "stop_fishing_after_quota") st = WORDS.STOP_FISHING;
    if (it.role === "governs" && it.r.kind === "gate") st = closedGate(it.r) ? WORDS.TAG_CLOSED : WORDS.TAG_RELEASE;
    return st;
  };
  const lostTag = (it: LadderItem): string =>
    LOSES[it.role] === "Replaced" ? WORDS.REPLACED_BY(byName(it.by, inp)) : LOSES[it.role] ?? WORDS.DOESNT_APPLY;
  const line = (it: LadderItem): StepLine => {
    const w = words(it);
    return w.missing ? { text: w.text, tag: null, rule: null, won: true, applies: [], book: [] }
      : { text: w.text, tag: wonTag(it), rule: it.r.key, won: true, applies: applies(it.r), book: ruleBook(it.r) };
  };
  // (T190) A step per level — and at the region level, per REGION: a piece in two regions (T183) carries both regions'
  // rules, and one "Region 3" heading over Region 5's lines named the wrong table. One region: one step, as before.
  const steps = (list: readonly LadderItem[]): LadderStepVM[] => {
    const by = new Map<string, { k: number; its: LadderItem[] }>();
    [...list].sort((a, b) => b.r.rank - a.r.rank).forEach((it) => {
      const key = it.r.rank === 3 ? `3|${it.r.export.prov.entry_name || ""}` : String(it.r.rank);
      const g = by.get(key);
      if (g) g.its.push(it); else by.set(key, { k: it.r.rank, its: [it] });
    });
    return [...by.values()].map(({ k, its }) => {
      const name = its[0]!.r.export.prov.entry_name || "";
      return { level: k === 3 ? name || WORDS.THE_REGION : k === 2 && name.length < 40 ? name : levelHead(k, inp), lines: its.map(line) };
    });
  };

  const sections: { q: string | null; result: string | null; steps: LadderStepVM[] }[] = [];
  let keepResult: string | null = null;
  if (members) {
    const won = items.filter((i) => WINS.includes(i.role) && i.role !== "possession").sort((a, b) => QORDER.indexOf(a.role) - QORDER.indexOf(b.role));
    sections.push({ q: null, result: res ?? null, steps: steps(won) });
  } else {
    keepResult = res ?? (row.kind === "nolimit" ? WORDS.RES_NOLIMIT : row.pool ? poolResult(row, env) : row.kind === "closed" ? WORDS.RES_CLOSED : WORDS.RES_RELEASE);
    LADDER_Q.forEach(([q, roles], i) => {
      const its = items.filter((it) => roles.includes(it.role));
      if (its.length) sections.push({ q, result: i === 0 ? keepResult : null, steps: steps(its) });
    });
  }
  const wonSay = new Set(items.filter((i) => WINS.includes(i.role)).map((i) => say(i.r)).filter(Boolean));
  const lost = members ? [] : items.filter((i) => !WINS.includes(i.role) && i.role !== "agrees" && !wonSay.has(say(i.r))
    && !(i.by && !i.by.missing && shortLabel(i.by.export.label, title) === shortLabel(i.r.export.label, title)));
  // (T216) the angler's explanation, every stored item in layers (the Keep form only; the other: sheet keeps the ladder)
  const story = members ? null : storyOf(items, (it) => words(it).text, inp, keepResult);
  // (T883, proposal) the fish sheet's one flow: the same items, in reading order, with the row's answer last
  const flow = members || !env.flow ? null
    : flowOf(items, (it) => words(it).text, inp.item?.name || inp.place?.name || "", keepResult, rowScope(row, card, inp));
  // (T883 item 2) what the sheet draws: Python's steps, the row's answer line (`flow.result`: the region's pool too)
  const rails = flow ? railsOf(row, card, inp, flow) : null;
  return {
    label: WORDS.DECIDED, sections, ...(story ? { story } : {}), ...(flow ? { flow } : {}), ...(rails ? { rails } : {}),
    lost: lost.map((it) => {
      const w = words(it);
      return w.missing ? { text: w.text.map((r) => (r.t === "text" ? r.s : "")).join(""), status: "", rule: it.r.key, book: [] }
        : { text: w.text.map((r) => (r.t === "text" ? r.s : "")).join(""), status: lostTag(it), rule: it.r.key, book: ruleBook(it.r) };
    }),
  };
}

/** (#1034 review) The row's answer line (core's) and Python's answer for some of its fish do not say the same. */
export class DecidedAnswerMismatch extends Error {
  override readonly name = "DecidedAnswerMismatch";
}

/** (T883 item 2) A fish of the row whose answer carries no Python rail: a release from before the T883 data build. */
export class DecidedRailMissing extends Error {
  override readonly name = "DecidedRailMissing";
}

/**
 * (T883 item 2, owner 2026-12-16 "B: Python steps + region (Rec.)") THE RAILS A FISH SHEET DRAWS. Each fish of the row
 * (those the card answers) has Python's "How this was decided" on its answer (`Decided.decided`, the same on its hatchery
 * and wild answer). Fish whose rails are the same share one; a row whose fish were decided by different rules (bass by
 * "No fishing for bass", perch by "No fishing for yellow perch": 965 rows of the live release) draws one rail per set,
 * each named, in the row's fish order: never one fish's rail for another. (T1673) A rule that changed nothing for one fish (`aside`:
 * "No fishing for bass", which says the same) does not part them: the rules that did are the rail, and the shared rail
 * lists every such rule once. The row's answer line (`today.result`, core's:
 * "So: 15 a day here, for all of Region 2 together.") goes under the last rail where every set has the same answer and core's
 * line agrees with it; else each rail ends with its own answer (below).
 * No fish answered (a row naming no fish): null, the sheet draws core's rail. A release with no Python rail on any answer
 * of the frame (cut before the T883 data build, as the committed test fixtures): null, core's rail, as the trout sheet.
 * A fish with no rail where the frame's other answers carry one: reported (`DecidedRailMissing`) and null, so the sheet
 * draws core's rail, never a rail of the other fish only.
 */
export function railsOf(row: HydRow, card: CardModel, inp: RegsInputs, today: FlowVM): FlowRailVM[] | null {
  const f = card.ctx.s >= 0 ? inp.year?.rowsBySeg[card.ctx.s] ?? null : null;
  const per = row.allMembers.filter((S) => card.R[S]).map((S) => {
    const a = f?.fish[S];
    return [S, (a?.hatchery ?? a?.wild)?.decided ?? null] as const;
  });
  if (!per.length) return null;
  // a release cut before the T883 data build carries no rail on ANY answer of the frame: the sheet draws core's rail, as
  // the trout sheet does for it; a frame where some answers carry one and a fish of this row does not is broken data
  if (!Object.values(f!.fish).some((a) => (a.hatchery ?? a.wild)?.decided)) return null;
  const gone = per.filter(([, d]) => !d).map(([S]) => S);
  if (gone.length) { reportFailure(new DecidedRailMissing(`no Python rail (Decided.decided) for ${gone.join(", ")} (row of ${row.allMembers.join(", ")})`)); return null; }
  const sets = new Map<string, { fish: string[]; d: NonNullable<(typeof per)[number][1]> }>();
  for (const [S, d] of per) {
    const k = JSON.stringify({ ...d!, aside: [] });
    const g = sets.get(k);
    if (!g) { sets.set(k, { fish: [S], d: d! }); continue; }
    g.fish.push(S);
    const has = new Set(g.d.aside.map((x) => JSON.stringify(x))), more = d!.aside.filter((x) => !has.has(JSON.stringify(x)));
    if (more.length) g.d = { ...g.d, aside: [...g.d.aside, ...more] };
  }
  const all = [...sets.values()], sp = inp.statics.exportSpecies;
  // THE ANSWER LINE (#1034 review HIGH). Core's row line ("So: 15 a day here, for all of Zone B together.") is drawn only for
  // a set whose Python answer it agrees with (`agrees`); a set Python answers otherwise (Zone B's mountain whitefish:
  // "Release every one here." beside the lake whitefish's 15) ends with its own answer, Python's words. One answer for
  // every set: one line, under the last rail. A disagreement core cannot word is reported, and Python's answer is drawn.
  const core = today.result?.startsWith(DECIDE.RESULT) ? today.result.slice(DECIDE.RESULT.length) : null;
  const agrees = (py: string) => core === py || (!!row.pool && row.kind === "keep" && row.daily !== null
    && py === DECIDE.KEEP_CHECK(String(row.daily)) && !!core?.startsWith(WORDS.RES_POOL(String(row.daily))));
  const answers = [...new Set(all.map((g) => g.d.answer))];
  const line = (py: string, fish: readonly string[]): string => {
    if (agrees(py)) return today.result!;
    if (answers.length === 1 || (row.pool && py.startsWith(DECIDE.KEEP_HEAD)))
      reportFailure(new DecidedAnswerMismatch(`row of ${row.allMembers.join(", ")}: core says ${JSON.stringify(core)}, Python says ${JSON.stringify(py)} for ${fish.join(", ")}`));
    return DECIDE.RESULT + py;
  };
  return all.map((g, i) => ({
    fish: all.length > 1 ? DECIDE.FOR_FISH(lcNames(sp, g.fish)) : null,
    // `down`: the waters the Keep tab's row line names (core's, `rowDown`), carried so the line and this rail are checked together
    flow: { ...flowOfDecided(g.d, inp.rules),
      result: answers.length > 1 ? line(g.d.answer, g.fish) : i === all.length - 1 ? line(g.d.answer, g.fish) : null,
      ...(today.down ? { down: today.down } : {}) },
  }));
}

/** page v36 ladderHtml's pool result: "<daily> a day here", and the region total it counts toward (T17 scopeOf). */
function poolResult(row: HydRow, env: LadderEnv): string {
  // (T1407, owner 2026-12-07 "A: Talk about this lake") a total drawn from two regions' tables (`scope.both`, RULINGS Z4)
  // is this water's own number, never a total across both regions: the answer says the water's number only
  const s = row.raw.scope?.both ? null : env.seams.scopeOf?.(row, env.inp) ?? null, take = env.inp && row.pool ? (row.pool.f.take as number | undefined) : undefined;
  return WORDS.RES_POOL(String(row.daily))
    + (s && take !== row.daily ? WORDS.RES_COUNT_TOWARD(String(take), s) : s ? WORDS.RES_ALL_OF(s) : "") + ".";
}

/** prototype buildKeep (rows 15 Q2): a restating rule's note (`row.restates[]`, the data's words) under the winning line
 *  it restates — the first won line of that rule, in section order. A week row draws its restates in its week block. */
export function withRestates(l: LadderVM, row: HydRow, inp: RegsInputs): LadderVM {
  const rs = row.raw.restates ?? [];
  if (!rs.length || row.raw.week) return l;
  const notes = new Map<StepLine, string[]>();
  for (const x of rs) {
    const key = inp.rules.get(x.of).key;
    const hit = l.sections.flatMap((s) => s.steps.flatMap((st) => st.lines)).find((ln) => ln.won && ln.rule === key);
    if (hit) notes.set(hit, [...(notes.get(hit) ?? []), x.says]);
  }
  if (!notes.size) return l;
  return { ...l, sections: l.sections.map((s) => ({ ...s, steps: s.steps.map((st) => ({ ...st,
    lines: st.lines.map((ln) => (notes.has(ln) ? { ...ln, notes: notes.get(ln)! } : ln)) })) })) };
}
