/**
 * others.ts, store-free, over hand-built rows (testing/keepFixtures.ts). Golden parity on all 134 states is
 * app/conformance/src/regs/others.parity.test.ts (retired, T439).
 */
import { describe, expect, it } from "vitest";
import type { HydRow } from "./card";
import type { Row } from "../answers.generated";
import type { FishManifest } from "./fish.generated";
import type { Settled } from "./settle";
import type { RegsInputs, RuleView } from "./inputs";
import { drawnRows, rowTitle } from "./grouphead";
import { plain } from "./line";
import { backOf, groupRows, listRows, looseRows, otherFishOf, shortValue, splitRows, untilOf } from "./others";
import { cardOf, GROUP, INP, kind, rowOf, TROUT_ROW } from "./testing/keepFixtures";

/** a day with nothing lifted (the rows' items come from the stored roles alone) */
const NONE = { lifted: new Map(), day: { month: 7, day: 1 } } as unknown as Settled;
const SEAMS = { rowTitle };
const FISH: FishManifest = {
  KO: [{ file: "k.webp", caption: "Kokanee", credit: "", type: "", source: "", phase: null, standInFor: null, width: 2, height: 1 }],
};
const KO = rowOf({ kind: "keep", pool: 3, daily: 5, members: ["KO"], all_members: ["KO"],
  week: { species: ["KO"], says: "Keep 5 on weekends", status: "Weekends: keep 5 · Weekdays: release" } });
const BASS = rowOf({ kind: "no_limit", pool: 3, members: ["LMB", "SMB"], all_members: ["LMB", "SMB"] });
const GR = rowOf({ kind: "keep", pool: 3, daily: 4, members: ["GR"], all_members: ["GR"],
  group: GROUP({ tree: [{ node: "tier", id: "t1", tier: "own", n: 4, says: "", by: 3,
    children: [kind({ species: ["GR"], size_rule: "must be 30 cm (12 in) or longer; release any shorter" })] }] }) });
const PROT = rowOf({ kind: "closed", prot: ["GREEN_STURGEON"] });

describe("splitRows (page v36 rowsHtml; T810 S: by the trout table's `covers`, never a hand list)", () => {
  it("beside a table: the covered rows are the table's; two or more others are the list, fewer are drawn in full", () => {
    expect(splitRows(cardOf([KO, TROUT_ROW, BASS]), [1])).toEqual({ main: [], rest: [0, 2] });
    expect(splitRows(cardOf([TROUT_ROW, KO]), [0])).toEqual({ main: [1], rest: null });   // one other: drawn in full (owner "Stays as today")
    expect(splitRows(cardOf([KO, BASS]), [])).toEqual({ main: [0, 1], rest: null });      // no table: every row in order
  });
  it("a row the table covers is never drawn by the old card, whatever its fish (no TROUTISH)", () => {
    expect(splitRows(cardOf([KO, TROUT_ROW, BASS]), [0])).toEqual({ main: [], rest: [1, 2] });
  });
  it("a closed day draws no rows: no groups, no list", () => {
    const shut = cardOf([TROUT_ROW, KO, BASS], { status: "closed" });
    expect([splitRows(shut, [0]), groupRows(shut, drawnRows(shut), [0]), otherFishOf(shut, INP(), FISH, [0], NONE, SEAMS)]).toEqual([{ main: [], rest: null }, [], null]);
  });
  it("groups are the drawn full rows whose stored group has a headline", () => {
    const card = cardOf([GR, KO, BASS, { ...GR, group: GROUP({ headline: null as never }) }]);
    expect(groupRows(card, drawnRows(card), [])).toEqual([0]);
    expect(groupRows(card, new Set(), [])).toEqual([]);
    expect(groupRows(card, drawnRows(card), [0])).toEqual([]);                            // covered: the table's
  });
});

describe("otherFishOf", () => {
  it("each row's title and one-word answer; the weekday split under its name; the first pictured fish; the size hint", () => {
    expect(otherFishOf(cardOf([TROUT_ROW, KO, BASS, GR, PROT]), INP(), FISH, [0], NONE, SEAMS)).toEqual([
      { thumb: "KO", name: "Kokanee", value: "5 a day", tone: "keep", week: "Weekends: keep 5 · Weekdays: release", sizeHint: null, open: "other:o0", id: "other:o0|id", stamps: [], back: [] },
      { thumb: null, name: "Bass", value: "no limit", tone: "nolimit", week: null, sizeHint: null, open: "other:o1", stamps: [], back: [] },
      { thumb: null, name: "GR", value: "4 a day", tone: "keep", week: null, sizeHint: "· size limit", open: "other:o2", stamps: [], back: [] },
      { thumb: null, name: "Protected species", value: "closed", tone: "closed", week: null, sizeHint: null, open: "other:o3", stamps: [], back: [] }]);
  });
  it("(rows 32) a row's stored stamps, each worded as a stamp line under it — the store's words, never chosen here", () => {
    const WSG = rowOf({ kind: "release", win: 3, members: ["WSG"], all_members: ["WSG"], stamps: [{ doc: "white_sturgeon_licence",
      act: "targeting", name: "White Sturgeon Conservation Licence", when: "Only if you fish for white sturgeon, even to release them" }] });
    const o = otherFishOf(cardOf([TROUT_ROW, KO, WSG]), INP(), FISH, [0], NONE, SEAMS)!;
    expect(o.map((x) => x.stamps.map(plain))).toEqual([[],
      ["You need White Sturgeon Conservation Licence › only if you fish for white sturgeon, even to release them"]]);
    // mutation: other stored words come out as they are (the app adds no document and drops none)
    const mut = rowOf({ ...WSG, stamps: [{ doc: "x", act: "targeting", name: "MUT-DOC", when: "MUT-WHEN" }] });
    expect(otherFishOf(cardOf([TROUT_ROW, KO, mut]), INP(), FISH, [0], NONE, SEAMS)![1]!.stamps.map(plain)).toEqual(["You need MUT-DOC › mUT-WHEN"]);
  });
  it("the size hint rides only a keep count (prototype: it wraps the .k-keep value)", () => {
    const o = otherFishOf(cardOf([TROUT_ROW, { ...GR, kind: "no_limit", daily: null }, { ...GR, kind: "release", daily: null }]), INP(), FISH, [0], NONE, SEAMS)!;
    expect(o.map((x) => [x.value, x.sizeHint])).toEqual([["no limit", null], ["release the fish", null]]);
  });
  it("shortValue: the stored kind in one word", () => {
    expect([shortValue("keep", 15), shortValue("nolimit", Infinity), shortValue("closed", null), shortValue("release", null)])
      .toEqual(["15 a day", "no limit", "closed", "release the fish"]);
  });
});

describe("(T797 E5, owner 2026-12-07 'A: line under name') a row's stored size limit, under its name", () => {
  const sized = (members: string[], sizes: unknown[], kind: Row["kind"] = "keep") => rowOf({ kind, pool: 3, daily: kind === "keep" ? 3 : null,
    members, all_members: members, group: GROUP({ buckets: [{ sizes } as never] }) });
  const size = (n: number, over_cm: number, species: string[], then: { n: number; over_cm: number }[] = []) =>
    ({ says: "stored words, never shown", n, over_cm, by: 3, species, not_counting: [], then: then.map((t) => ({ ...t, species })) });
  const of = (rows: Row[]) => otherFishOf(cardOf([TROUT_ROW, ...rows]), INP(), FISH, [0], NONE, SEAMS)!.map((o) => [o.name, o.value, o.sizes ?? null, o.sizeHint]);
  it("the whole sentence; the '· size limit' hint gives way to it; nothing on a row whose group stores none", () => {
    expect(of([sized(["KO"], [size(5, 30, ["KO"])]), sized(["LMB", "SMB"], [size(1, 40, ["LMB", "SMB"])]), sized(["KO"], [])])).toEqual([
      ["Kokanee", "3 a day", ["Only 5 over 30 cm."], null],
      ["Bass", "3 a day", ["Only 1 over 40 cm between them."], null],
      ["Kokanee", "3 a day", null, "· size limit"]]);   // GROUP's tree holds "50 cm or less": today's hint, as before
  });
  it("names the fish when the limit holds only some of the row's; none, and a smaller limit inside it", () => {
    expect(of([sized(["LMB", "SMB"], [size(0, 40, ["SMB"])]), sized(["KO"], [size(2, 30, ["KO"], [{ n: 1, over_cm: 50 }])]),
      sized(["KO"], [size(1, 90, ["LMB"])])])).toEqual([
      ["Bass", "3 a day", ["Smallmouth bass: none over 40 cm."], null],
      ["Kokanee", "3 a day", ["Only 2 over 30 cm, and only 1 over 50 cm."], null],
      ["Kokanee", "3 a day", null, "· size limit"]]);                              // a limit on other fish is not this row's
  });
  it("(review of PR 695) a limit also holding other fish names them all (a whole group by its name); nested limits on some fish and the fish not counted are said", () => {
    const nested = { ...size(2, 30, ["LMB", "SMB"]), then: [{ n: 1, over_cm: 50, species: ["SMB"] }, { n: 0, over_cm: 60, species: ["LMB"] }],
      not_counting: ["KO"] };
    expect(of([sized(["SMB"], [size(1, 40, ["LMB", "SMB"])]), sized(["LMB", "SMB"], [nested])])).toEqual([
      ["Smallmouth bass", "3 a day", ["Bass: only 1 over 40 cm between them."], null],
      ["Bass", "3 a day", ["Only 2 over 30 cm between them, and only 1 smallmouth bass over 50 cm, and no largemouth bass over 60 cm, not counting kokanee."], null]]);
  });
  // the grayling rows are the store's own in release r-82fc4a03690c (Region 7B, Tagish Lake, Region 6); the others are made up
  type Bands = [number, number | null, number | null][];
  const banded = (code: string, daily: number, bands: Bands, sizes: unknown[] | null) => rowOf({ kind: "keep", pool: 3, daily, members: [code], all_members: [code],
    group: sizes && GROUP({ buckets: [{ sizes } as never] }), items: [{ members: [code], bands, back: false, xref: false, sub: null, conds: [] }] });
  it("(T1873, owner 2026-12-24 'yes') the lengths that must go back are said first, on the same line", () => {
    expect(of([banded("GR", 2, [[30, 45, 2], [45, null, 1]], [size(1, 45, ["GR"])]),
      banded("GR", 4, [[0, 36, 4], [36, 44, 0], [44, null, 1]], [size(1, 44, ["GR"])]),
      banded("GR", 3, [[0, 35, 3], [35, null, 1]], [size(1, 35, ["GR"])])]).map(([, v, l, h]) => [v, l, h])).toEqual([
      ["2 a day", ["30 cm or longer. Only 1 over 45 cm."], null],
      ["4 a day", ["None from 36 to 44 cm. Only 1 over 44 cm."], null],
      ["3 a day", ["Only 1 over 35 cm."], null]]);
  });
  it("(T1873) a row with no stored group says its bands too: a smallest size, a largest, a smaller number of big ones", () => {
    expect(of([banded("KO", 1, [[50, null, 1]], null), banded("KO", 5, [[0, 30, 5]], null), banded("KO", 3, [[0, 90, 3], [90, null, 1]], null)])
      .map(([, , l, h]) => [l, h])).toEqual([[["50 cm or longer."], null], [["None over 30 cm."], null], [["Only 1 over 90 cm."], null]]);
  });
  it("(T1873) a size with no sentence keeps the hint, beside what is said; a smaller number at every size is no size", () => {
    const two = rowOf({ kind: "keep", pool: 3, daily: 3, members: ["LMB", "SMB"], all_members: ["LMB", "SMB"],
      items: [{ members: ["LMB", "SMB"], bands: [[20, 40, 3], [40, null, 1]], back: false, xref: false, sub: null, conds: [] }] });
    expect(of([two, banded("KO", 5, [[0, 30, 1], [30, null, 5]], null), banded("KO", 5, [[0, null, 2]], null)]).map(([, , l, h]) => [l, h]))
      .toEqual([[["20 cm or longer."], "· size limit"], [null, "· size limit"], [null, null]]);
  });
  it("(T1873) bands that hold only one of the row's fish name it, on their own line", () => {
    const one = rowOf({ kind: "keep", pool: 3, daily: 3, members: ["LMB", "SMB"], all_members: ["LMB", "SMB"],
      items: [{ members: ["LMB"], bands: [[0, null, 3]], back: false, xref: false, sub: null, conds: [] },
        { members: ["SMB"], bands: [[20, null, 3]], back: false, xref: false, sub: null, conds: [] }] });
    expect(of([one]).map(([, , l, h]) => [l, h])).toEqual([[["Smallmouth bass: 20 cm or longer."], null]]);
    // (review) one limit both fish share, stored on each fish's own item, is never said twice as if each had its own
    const both = rowOf({ kind: "keep", pool: 3, daily: 4, members: ["LMB", "SMB"], all_members: ["LMB", "SMB"],
      items: ["LMB", "SMB"].map((m) => ({ members: [m], bands: [[0, 40, 4], [40, null, 1]] as Bands, back: false, xref: false, sub: null, conds: [] })) });
    expect(of([both]).map(([, , l, h]) => [l, h])).toEqual([[null, "· size limit"]]);
  });
  it("only a keep row says it (a release or closed row keeps no fish to size)", () => {
    expect(of([sized(["KO"], [size(5, 30, ["KO"])], "release"), BASS])).toEqual([["Kokanee", "release the fish", null, null], ["Bass", "no limit", null, null]]);
  });
});

describe("(T670 K4/K5) a full row nothing draws is a line of the list", () => {
  // (T810 S) the trout ones (Region 8's "20 brook trout from streams", p.68; the Duncan River's bull trout) are the
  // table's rows now (`covers`); a loose row is another fish's: a pooled row with no stored group headline, no parent
  it("with no table: the loose rows are the list (`other:oN` counts them); a row with a headline is a card, not listed", () => {
    const card = cardOf([KO, BASS, GR]);
    expect([splitRows(card, []).main, looseRows(card, []), listRows(card, [])]).toEqual([[0, 1, 2], [0, 1], [0, 1]]);
    expect(otherFishOf(card, INP(), FISH, [], NONE, SEAMS)!.map((o) => [o.name, o.value, o.open])).toEqual([
      ["Kokanee", "5 a day", "other:o0"], ["Bass", "no limit", "other:o1"]]);
  });
  it("beside a table, a lone other fish is drawn in full and, loose, still listed; the table's rows never are", () => {
    expect(listRows(cardOf([TROUT_ROW, KO]), [0])).toEqual([1]);
    expect(listRows(cardOf([TROUT_ROW]), [0])).toBeNull();
  });
  it("a child row (drawn inside its parent's card) is not loose; a closed day lists nothing", () => {
    expect(looseRows(cardOf([GR, { ...KO, parent: 0 }]), [])).toEqual([]);
    expect(looseRows(cardOf([KO, BASS], { status: "closed" }), [])).toEqual([]);
  });
  it("a loose row's size limit is said from its stored bands (never read as any size)", () => {
    const BB = rowOf({ kind: "keep", pool: 3, daily: 1, members: ["BB"], all_members: ["BB"], items: [{ members: ["BB"], bands: [[60, null, 1]], back: false, xref: false, sub: null, conds: [] }] });
    expect(otherFishOf(cardOf([TROUT_ROW, BB]), INP(), FISH, [0], NONE, SEAMS)![0]!.sizes).toEqual(["60 cm or longer."]);
  });
});

describe("(T670 K2) the fish of a row that must go back", () => {
  it("each stored `back` condition is said in its rule's stored sentence (else its label), with its status; other conditions are not", () => {
    const row = { conds: [{ c: "size", a: 0, b: 30, r: { key: "e::s" } },
      { c: "back", who: ["MW"], status: "release", r: { key: "e::r", facts: { plain: "Release every mountain whitefish." }, export: { label: "L" } } },
      { c: "back", who: ["X"], status: "closed", r: { key: "e::c", facts: null, export: { label: "**No fishing** for X" } } },
      { c: "back", who: ["Y"], status: "release", r: null }] } as unknown as HydRow;
    expect(backOf(row)).toEqual([{ status: "release", says: "Release every mountain whitefish.", rule: "e::r" },
      { status: "closed", says: "No fishing for X", rule: "e::c" }]);
    expect(backOf({ conds: null } as unknown as HydRow)).toEqual([]);
  });
});

describe("(T892) otherFishOf: a row from another water's row carried down to its tributaries says so under its name", () => {
  // the rows frame's stored roles (rowSources), the rules seen through this part: Kootenay River's row reaches Anchor
  // Creek by its tributaries (`via` trib, rank 1); Region 4's limit it replaced; the creek's own whitefish rule
  const view = (rix: number, rank: number, entry: string): RuleView => ({ rix, key: `e${rix}::r${rix}`, rank, baseRank: rank === 1 ? 0 : rank,
    via: rank === 1 ? "trib" : "reach", part: null, missing: false, f: {}, species: [], speciesExcept: [], facts: null,
    export: { prov: { rank: rank === 1 ? 0 : rank, entry_name: entry } } }) as unknown as RuleView;
  const RS: Record<number, RuleView> = { 10: view(10, 1, "Kootenay River"), 11: view(11, 3, "Region 4"), 12: view(12, 0, "Anchor Creek") };
  const BB = rowOf({ kind: "release", members: ["BB"], all_members: ["BB"] });
  const MW = rowOf({ kind: "keep", daily: 15, members: ["MW"], all_members: ["MW"] });
  const base = cardOf([TROUT_ROW, BB, MW], { R: { BB: {}, MW: {} } as never });
  const card = { ...base, ctx: { ...base.ctx, s: 0 } } as typeof base;
  const inp = { ...INP({ name: "Anchor Creek" }), rules: { get: (i: number) => RS[i]!, has: (i: number) => !!RS[i], size: 3 },
    year: { rowsBySeg: [{ fish: {
      BB: { lead: null, hatchery: { win: 10, narrow: null, roles: [[11, "replaced", 10], [10, "governs", null]] }, wild: null },
      MW: { lead: null, hatchery: { win: 12, narrow: null, roles: [[11, "replaced", 12], [12, "governs", null]] }, wild: null },
    } }] } } as unknown as RegsInputs;
  it("the inherited row: whole line; the water's own row: none", () => {
    expect(otherFishOf(card, inp, FISH, [0], NONE, SEAMS)!.map((o) => [o.name, o.value, o.from ?? null])).toEqual([
      ["BB", "release the fish", "Kootenay River’s rule for its tributaries"],
      ["MW", "15 a day", null],
    ]);
  });
});

describe("(T1877) the last day of a limit that ends while the water stays open", () => {
  const D = (month: number, day: number) => ({ month, day });
  /** Kootenay Lake, Upper West Arm: kokanee may be kept Apr 1-3 and Jul 1-2 */
  const WEST_ARM = rowOf({ kind: "keep", pool: 3, daily: 5, members: ["KO"], all_members: ["KO"],
    year: [["release", 90], ["keep", 3], ["release", 88], ["keep", 2], ["release", 182]] });
  /** Moyie Lake's burbot: kept until Feb 13, and again from a later day */
  const MOYIE = rowOf({ kind: "keep", pool: 3, daily: 2, members: ["BB"], all_members: ["BB"], year: [["keep", 44], ["release", 290], ["keep", 31]] });
  const until = (r: Row, day: { month: number; day: number }, inp = INP()) => untilOf(cardOf([r]).rows[0]!, inp, day);
  it("the trout lines' words, on each day of the run; 'next year' when the run crosses New Year", () => {
    expect([until(WEST_ARM, D(4, 1)), until(WEST_ARM, D(7, 1)), until(WEST_ARM, D(7, 2))])
      .toEqual(["until Apr 3, then release", "until Jul 2, then release", "until Jul 2, then release"]);
    expect([until(MOYIE, D(2, 10)), until(MOYIE, D(12, 15))]).toEqual(["until Feb 13, then release", "until Feb 13 next year, then release"]);
    expect(until(rowOf({ ...WEST_ARM, daily: 3, year: [["closed", 90], ["keep", 153], ["closed", 122]] }), D(8, 31))).toBe("until Aug 31, then closed");
  });
  it("nothing for a limit that runs all year, a fish that goes back today, and a weekday row (its own line tells it)", () => {
    expect(until(rowOf({ ...WEST_ARM, year: [["keep", 365]] }), D(7, 1))).toBeNull();
    expect(until(rowOf({ ...WEST_ARM, kind: "release", daily: null }), D(7, 5))).toBeNull();
    expect(until(rowOf({ ...WEST_ARM, week: KO.week! }), D(7, 1))).toBeNull();
  });
  it("nothing where only the whole water closes: the bar at the top of the page says that day", () => {
    const shut = (i: number) => i >= 243;                 // Sep 1 on (book days)
    const displayByDay = Array.from({ length: 366 }, (_, k) => ({ status: shut(k < 60 ? k : k - 1) ? "closed" : "base" }));
    const inp = { ...INP(), year: { displayByDay } } as unknown as RegsInputs;
    const row = rowOf({ ...WEST_ARM, year: [["keep", 243], ["closed", 122]] });
    expect([until(row, D(7, 1), inp), until(row, D(7, 1))]).toEqual([null, "until Aug 31, then closed"]);
    // Denetiah Creek's walleye: its own days differ from the water's, and it still ends with the water
    expect(until(rowOf({ ...WEST_ARM, year: [["release", 100], ["keep", 143], ["closed", 122]] }), D(7, 1), inp)).toBeNull();
    // the fish's own change comes first: said, also on a water that closes later
    expect(until(rowOf({ ...WEST_ARM, year: [["keep", 200], ["release", 43], ["closed", 122]] }), D(7, 1), inp)).toBe("until Jul 19, then release");
  });
  it("the list says it under the name", () => {
    const o = otherFishOf(cardOf([TROUT_ROW, WEST_ARM, BASS]), INP(), FISH, [0], NONE, SEAMS)!;
    expect(o.map((x) => [x.name, x.value, x.until])).toEqual([["Kokanee", "5 a day", "until Jul 2, then release"], ["Bass", "no limit", undefined]]);
  });
});

describe("(T1875) a row whose group has a fish with a row of its own names only the fish left", () => {
  const LEFT = rowOf({ kind: "no_limit", pool: 3, members: ["LMB"], all_members: ["LMB"] });
  const SMALL = rowOf({ kind: "keep", pool: 4, daily: 4, members: ["SMB"], all_members: ["SMB"], parent: 1 });
  const POOLED: RegsInputs = { ...INP(), rules: { ...INP().rules, get: (r: number) => ({ ...INP().rules.get(r), ...(r === 3 ? { f: { species: ["BASS"] } } : {}) }) } } as RegsInputs;
  const names = (rows: Row[]) => {
    const card = cardOf(rows);
    return card.rows.map((r) => rowTitle({ ...r, pool: r.raw.pool == null ? null : POOLED.rules.get(r.raw.pool) }, POOLED));
  };
  it("Elk Lake: 'Largemouth bass' beside 'Smallmouth bass'; the group's name where no other row holds a fish of it", () => {
    expect(names([TROUT_ROW, LEFT, SMALL])).toEqual(["Trout and char", "Largemouth bass", "Smallmouth bass"]);
    expect(names([TROUT_ROW, { ...LEFT, members: ["LMB", "SMB"] }])).toEqual(["Trout and char", "Bass"]);
  });
  it("trout and char keep the table's names, also when another row is part of theirs", () => {
    expect(names([TROUT_ROW, { ...SMALL, parent: 0 }])).toEqual(["Trout and char", "Smallmouth bass"]);
  });
});
