/**
 * T883 item 2 (owner 2026-12-16, asked "the step-by-step 'how we decided' rail. Which should it show?", shown Cultus
 * Whitefish today/A/B: "B: Python steps + region (Rec.)"): the Other fish sheet draws Python's rail (`Decided.decided`) with
 * the row's answer line under it (core's, which names the region's pool). A row whose fish Python decided by different
 * rules (the live release's 965 rows, bass and perch the commonest) draws one rail per set of fish, each named; a fish with
 * no Python rail is reported, never covered by another fish's rail. Whole strings throughout (AGENTS 33).
 */
import { afterEach, describe, expect, it } from "vitest";
import type { DecidedFlow } from "../answers.generated";
import { setFailureSink } from "../failure";
import type { CardModel, HydRow } from "./card";
import { DecidedAnswerMismatch, DecidedRailMissing, railsOf, rowItems } from "./decided";
import type { RegsInputs, RuleIndex, RuleView } from "./inputs";
import { plain } from "./line";
import type { FlowRailVM, FlowVM } from "./model";

const rule = (key: string, page: number): RuleView => ({ key, missing: false, facts: { book: [[page, page + 2]] } }) as unknown as RuleView;
const RS = new Map([[1, rule("r3bp", 41)], [2, rule("r3b", 41)], [3, rule("r3yp", 41)], [4, rule("r3pos", 40)]]);
const st = (rule: number, role: string, words: string, effect: string | null) =>
  ({ rule, role, level: "Region 3 · base rule", words, effect, by: role === "agrees" ? 1 : null }) as DecidedFlow["steps"][number];
/** Bass's rail on a Region 3 lake, as `decided_steps.flow_of` builds it: the deciding step and its "says the same" rule;
 *  perch's, decided by a rule of its own */
const flowFor = (same: [number, string]): DecidedFlow => ({
  answer: "Closed here.",
  steps: [st(1, "sets", "No fishing for bass and yellow perch", null)],
  other: [st(4, "possession", "Possession: twice the daily quota", null)],
  aside: [st(same[0], "agrees", same[1], "Says the same")],
});
const BASS = flowFor([2, "No fishing for bass"]), PERCH: DecidedFlow = { ...flowFor([1, "No fishing for bass and yellow perch"]), steps: [st(3, "sets", "No fishing for yellow perch", null)] };
const TODAY = { result: "So: Closed here." } as FlowVM;

const inputs = (fish: Record<string, DecidedFlow | null>, GROUPS: object = {}): RegsInputs => ({
  rules: { get: (ix: number) => RS.get(ix)! } as unknown as RuleIndex,
  statics: { exportSpecies: { fish: { LMB: { name: "Largemouth bass" }, SMB: { name: "Smallmouth bass" }, YP: { name: "Yellow perch" },
    LW: { name: "Lake whitefish" }, MW: { name: "Mountain whitefish" } }, groups: GROUPS } },
  year: { rowsBySeg: [{ fish: Object.fromEntries(Object.entries(fish).map(([S, d]) => [S, { hatchery: { decided: d }, wild: { decided: d } }])) }] },
}) as unknown as RegsInputs;
const card = { ctx: { s: 0 }, R: { LMB: {}, SMB: {}, YP: {}, LW: {}, MW: {} } } as unknown as CardModel;
const row = (allMembers: string[], over: Partial<HydRow> = {}) => ({ allMembers, kind: "closed", pool: null, daily: null, ...over }) as unknown as HydRow;
const shape = (rails: readonly FlowRailVM[] | null) => rails?.map((r) => ({
  fish: r.fish, steps: r.flow.steps.map((s) => [s.kicker, plain(s.says), s.tag, s.tone, plain(s.book)]),
  result: r.flow.result, other: r.flow.other.map((s) => plain(s.says)), quiet: r.flow.quiet.map((s) => [plain(s.says), s.tag]),
}));

let restore: (() => void) | null = null;
afterEach(() => { restore?.(); restore = null; });

describe("(T883 item 2) railsOf: Python's rail, the row's answer line", () => {
  it("every fish decided alike: one rail, unnamed, Python's steps, the row's answer line (core's, the region's pool) under it", () => {
    const today = { result: "So: 15 a day here, for all of Region 2 together." } as FlowVM;
    const keep = { ...BASS, answer: "Keep up to 15 a day here." };
    expect(shape(railsOf(row(["LMB", "SMB"], { kind: "keep", pool: {} as HydRow["pool"], daily: 15 }), card, inputs({ LMB: keep, SMB: keep }), today))).toEqual([{
      fish: null,
      steps: [["Region 3 · base rule", "No fishing for bass and yellow perch", null, "won", "p.41 ↗"]],
      result: "So: 15 a day here, for all of Region 2 together.",
      other: ["Possession: twice the daily quota"],
      quiet: [["No fishing for bass", "Says the same"]],
    }]);
  });

  it("fish decided by different rules: one rail per set, each named, in the row's order; the answer line under the last only", () => {
    expect(shape(railsOf(row(["LMB", "SMB", "YP"]), card, inputs({ LMB: BASS, SMB: BASS, YP: PERCH }), TODAY))).toEqual([
      { fish: "For largemouth bass and smallmouth bass",
        steps: [["Region 3 · base rule", "No fishing for bass and yellow perch", null, "won", "p.41 ↗"]],
        result: null, other: ["Possession: twice the daily quota"], quiet: [["No fishing for bass", "Says the same"]] },
      { fish: "For yellow perch",
        steps: [["Region 3 · base rule", "No fishing for yellow perch", null, "won", "p.41 ↗"]],
        result: "So: Closed here.", other: ["Possession: twice the daily quota"], quiet: [["No fishing for bass and yellow perch", "Says the same"]] },
    ]);
    // a set that is a whole group of the species book is named by it (`lcNames`): "For bass"
    const bass = railsOf(row(["LMB", "SMB", "YP"]), card, inputs({ LMB: BASS, SMB: BASS, YP: PERCH }, { BASS: { name: "Bass", members: ["LMB", "SMB"] } }), TODAY);
    expect(bass?.map((r) => r.fish)).toEqual(["For bass", "For yellow perch"]);
  });

  it("(T1673) fish decided by the same steps that differ only in an 'also says the same' rule: one rail, every quiet rule on it once", () => {
    const perch = flowFor([3, "No fishing for yellow perch"]), both: DecidedFlow = { ...perch, aside: [...BASS.aside, ...perch.aside] };
    expect(shape(railsOf(row(["LMB", "SMB", "YP"]), card, inputs({ LMB: BASS, SMB: both, YP: perch }), TODAY))).toEqual([{
      fish: null,
      steps: [["Region 3 · base rule", "No fishing for bass and yellow perch", null, "won", "p.41 ↗"]],
      result: "So: Closed here.", other: ["Possession: twice the daily quota"],
      quiet: [["No fishing for bass", "Says the same"], ["No fishing for yellow perch", "Says the same"]],
    }]);
  });

  it("a fish with no Python rail (a release before the T883 build): reported, no rails (the sheet draws core's), never the other fish's", () => {
    const seen: unknown[] = [];
    restore = setFailureSink((e) => seen.push(e));
    expect(railsOf(row(["LMB", "YP"]), card, inputs({ LMB: BASS, YP: null }), TODAY)).toBeNull();
    expect(seen.map((e) => [(e as Error).name, (e as Error).message])).toEqual([
      ["DecidedRailMissing", "no Python rail (Decided.decided) for YP (row of LMB, YP)"]]);
    expect(seen[0]).toBeInstanceOf(DecidedRailMissing);
  });

  it("a release cut before the T883 data build (no rail on any answer of the frame, the committed fixtures): core's rail, nothing reported", () => {
    const seen: unknown[] = [];
    restore = setFailureSink((e) => seen.push(e));
    expect(railsOf(row(["LMB", "YP"]), card, inputs({ LMB: null, YP: null }), TODAY)).toBeNull();
    expect(seen).toEqual([]);
  });

  it("the Keep tab row's tributary waters (core's `down`) ride on every rail, so the row line and the rail are checked together", () => {
    const today = { result: "So: Closed here.", down: ["Pine River"] } as unknown as FlowVM;
    expect(railsOf(row(["LMB", "SMB", "YP"]), card, inputs({ LMB: BASS, SMB: BASS, YP: PERCH }), today)?.map((r) => r.flow.down))
      .toEqual([["Pine River"], ["Pine River"]]);
    expect(railsOf(row(["LMB"]), card, inputs({ LMB: BASS }), TODAY)?.[0]!.flow.down).toBeUndefined();
  });

  it("a row naming no fish the card answers: no rails (Python decides per fish), nothing reported", () => {
    const seen: unknown[] = [];
    restore = setFailureSink((e) => seen.push(e));
    expect(railsOf(row([]), card, inputs({}), TODAY)).toBeNull();
    expect(railsOf(row(["XX"]), card, inputs({}), TODAY)).toBeNull();
    expect(seen).toEqual([]);
  });

  /** Zone B's whitefish on a Peace River tributary (live r-b533cb47afd5, 29 frame rows): one pooled row, 15 a day, but
   *  Python keeps lake whitefish and releases mountain whitefish (Region 7B "Release all mountain whitefish") */
  const ZB = (answer: string, words: string): DecidedFlow => ({ answer, steps: [st(1, "sets", words, null)], other: [], aside: [] });
  const LW = ZB("Keep up to 15 a day here.", "Keep up to 15 whitefish a day"), MW = ZB("Release every one here.", "Release all mountain whitefish");
  const ZONE = row(["LW", "MW"], { kind: "keep", pool: {} as HydRow["pool"], daily: 15 });
  const ZONE_LINE = { result: "So: 15 a day here, for all of Zone B together." } as FlowVM;

  it("(PR 1034 review) sets Python answers differently: each rail ends with its own answer; core's pool line only where it agrees", () => {
    const seen: unknown[] = [];
    restore = setFailureSink((e) => seen.push(e));
    expect(shape(railsOf(ZONE, card, inputs({ LW, MW }), ZONE_LINE))).toEqual([
      { fish: "For lake whitefish", steps: [["Region 3 · base rule", "Keep up to 15 whitefish a day", null, "won", "p.41 ↗"]],
        result: "So: 15 a day here, for all of Zone B together.", other: [], quiet: [] },
      { fish: "For mountain whitefish", steps: [["Region 3 · base rule", "Release all mountain whitefish", null, "won", "p.41 ↗"]],
        result: "So: Release every one here.", other: [], quiet: [] },
    ]);
    expect(seen).toEqual([]);
  });

  it("(PR 1034 review) core's line that does not agree with Python's answer: reported, Python's answer drawn", () => {
    const seen: unknown[] = [];
    restore = setFailureSink((e) => seen.push(e));
    // every set the same answer, but core's line says another number
    const one = railsOf(row(["LW"], { kind: "keep", pool: {} as HydRow["pool"], daily: 15 }), card, inputs({ LW }), { result: "So: 10 a day here, for all of Zone B together." } as FlowVM);
    expect(one?.map((r) => r.flow.result)).toEqual(["So: Keep up to 15 a day here."]);
    // sets differ, and a kept set's number is not the pooled row's: core cannot word it with its pool
    const L8 = ZB("Keep up to 8 a day here.", "Keep up to 8 whitefish a day");
    const two = railsOf(ZONE, card, inputs({ LW: L8, MW }), ZONE_LINE);
    expect(two?.map((r) => r.flow.result)).toEqual(["So: Keep up to 8 a day here.", "So: Release every one here."]);
    expect(seen.map((e) => [(e as Error).name, (e as Error).message])).toEqual([
      ["DecidedAnswerMismatch", 'row of LW: core says "10 a day here, for all of Zone B together.", Python says "Keep up to 15 a day here." for LW'],
      ["DecidedAnswerMismatch", 'row of LW, MW: core says "15 a day here, for all of Zone B together.", Python says "Keep up to 8 a day here." for LW']]);
    expect(seen[0]).toBeInstanceOf(DecidedAnswerMismatch);
  });
});

describe("(T1673) rowItems: \"See every regulation line\"", () => {
  const settled = { lifted: [] } as unknown as Parameters<typeof rowItems>[2];
  it("a row whose fish have no stored answer (\"Protected species\") lists the rule that closes it, never nothing", () => {
    const win = rule("zp:protected", 9);
    expect(rowItems(row(["GREEN_STURGEON"], { win }), card, settled, inputs({})).map((i) => [i.r.key, i.role])).toEqual([["zp:protected", "governs"]]);
  });
  it("a row that no rule decides stays empty", () => {
    expect(rowItems(row(["GREEN_STURGEON"], { win: null }), card, settled, inputs({}))).toEqual([]);
  });
});
