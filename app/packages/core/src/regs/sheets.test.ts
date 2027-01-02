/**
 * T36 (A) — the sheets over hand-built inputs. The rules are the store's rows (testing/ruleRows.ts), the glossary terms the
 * store's `glossary` static; every expected string is the golden's (app/fixtures/golden/golden.json, regs v38,
 * path in each test). The 134-state parity is app/conformance/src/regs/sheets.parity.test.ts (retired, T439).
 */
import { describe, expect, it } from "vitest";
import type { GroupPossession } from "../answers.generated";
import type { ExportRule, GlossaryTerm, RegsInputs, RuleFacts } from "./inputs";
import type { GroupVM, PossessionVM, SheetBlock, SheetCtx, SheetVM, SourceLineVM } from "./model";
import { ruleIndex } from "./rules";
import { levelTag } from "./level";
import { sheetLines, sheetOf, theirRow } from "./sheets";
import { SRCS_SHEET } from "./words";
import { dedupe } from "./sheets/other";
import { RULE_ROWS } from "./testing/ruleRows";
import { BOOK } from "./testing/speciesBook";

// the store's glossary terms (glossary 5), copied whole
const BAIT_BAN: GlossaryTerm = { id: "bait_ban", term: "Bait ban", pages: [4, 8], source: "definitions",
  says: "No natural bait of any kind — worms, roe, insects, fish parts — for any fish, while the ban runs. Lures and flies are fine.",
  quote: "Bait Ban: the use of natural bait is prohibited in waters with a bait ban. Bait may be banned year round or seasonally. During the period when bait is banned it is banned for all angling and for all species." };
const SBH: GlossaryTerm = { id: "single_barbless_hook", term: "Single barbless hook", pages: [8, 80], source: "definitions", says: "One hook, one point, no barb.", quote: "" };
const POSQ: GlossaryTerm = { id: "possession_quota", term: "Possession quota", pages: [13, 80], source: "definitions",
  says: "The fish you have with you at any time — in camp, a cooler or a vehicle.",
  quote: "possession quota: the number of fish of any species that an angler may have in their possession at any given time, EXCEPT at place of ordinary residence. In most instances, the possession quota is two times the daily quota. See Tables for exceptions.",
  example: "With a daily quota of 5 trout you may have 10: 2 days' fish." };
const HW: GlossaryTerm = { id: "hatchery_wild", term: "Hatchery or wild (adipose fin)", pages: [13, 80], source: "definitions p.80; adipose diagram p.13",
  says: "Hatchery trout and steelhead are marked before release by removing the adipose fin — the small fleshy fin on the back between the dorsal fin and the tail — so a hatchery fish has a healed scar there. A fish with its adipose fin (or a fresh, unhealed wound) is wild. Where only hatchery fish may be kept, every wild one goes back.",
  quote: "hatchery trout: in some waters, hatchery trout may be harvested but wild trout must be released." };

// the store's rows: Vedder's Jun closure (with its applies_trib, golden rule sheet line 2) and Region 2's possession rule
const CONDUCT = [{ entry_id: "zp:conduct", rule_id: "conduct.r1", type: "conduct", family: "conduct", label: "Do not waste the fish you catch",
  verbatim: "Waste the fish you catch.", fields: { conduct: ["do_not_waste_catch"] }, prov: { rank: 4, entry_name: "Everywhere in B.C." } },
  { kind: "conduct", title: "Do not waste the fish you catch", book: [[8, 10], [10, 12]], applies: "A B.C.-wide rule — everywhere in B.C." }] as const;
const stored = new Map<number, { export: ExportRule; facts: RuleFacts | null }>([
  [529, { export: RULE_ROWS[529]![0], facts: { ...RULE_ROWS[529]![1], applies_trib: "Inherited from Chilliwack River: its row covers its tributaries." } as RuleFacts }],
  // the store ships `prov.region` (T109: the pipeline's parse of the entry id); page v36's row predates it
  [3079, { export: { ...RULE_ROWS[3079]![0], prov: { ...RULE_ROWS[3079]![0].prov, region: "2" } }, facts: RULE_ROWS[3079]![1] }],
  [7, { export: CONDUCT[0], facts: CONDUCT[1] as unknown as RuleFacts }],
  // (T1971) Region 2's trout and char total, its share from streams, and a river's own limit
  ...([[21, "z2:daily_quotas", "trout_char_quota.r1", { take: 4 }],
       [22, "z2:daily_quotas", "trout_char_quota.r4", { take: 2, within: "trout_char_quota.r1", water: "stream" }],
       [23, "r2:some_river", "some_river.r2", { take: 1 }],
       // Region 7: possession is 1 day's quota for lake trout; a general rule of 2 days holds the rest
       [31, "z7a:possession", "possession.r1", { period: "possession", per_daily: 2 }],
       [32, "z7a:possession", "possession.r2", { period: "possession", per_daily: 1 }]] as const).map(([rix, entry_id, rule_id, f]) => [rix, { facts: null, export: {
    entry_id, rule_id, type: "retention_limit", family: "quota", label: "", verbatim: "", prov: { rank: 3 },
    fields: { species: ["TROUT_CHAR"], period: "daily", ...f } } }] as const),
]);

// golden vedder_1010 rows' group.possession (rows 31)
const OWN: GroupPossession[] = [
  { per_daily: 2, of: 4, n: 8, by: 3079, example: "With 4 trout and char a day you may have 8: 2 days’ fish.", doubles: "Possession doubles the 4 a day, not the 2 from streams." },
  { per_daily: 2, of: 15, n: 30, by: 3079, example: "With 15 whitefish a day you may have 30: 2 days’ fish.", doubles: null },
];
const POS: PossessionVM = { label: "Possession", value: "2 days’ quota", says: "Possession: 2 days’ quota. Fish at home don’t count.",
  rule: "z2:possession_quota::possession_quota.r1", also: [], term: "possession_quota", open: "pos:pos" };

/** T30's source line for the hook item (the keys it names feed the srcs: sheet; who/pages are the line's own) */
const HOOK_SRC: SourceLineVM = { who: "This water’s · B.C. ›", aria: "", open: "srcs:gl|hook", pages: [],
  keys: ["r2:chilliwack_vedder_rivers_does_not_include_sumas_river_see_ma@2-4::chilliwack_vedder_rivers.r8", "zp:conduct::conduct.r1", "z9:gone::gone.r1"] };

function ctx(o: { terms?: GlossaryTerm[]; pdf?: Record<number, number>; own?: GroupPossession[]; pos?: PossessionVM | null; hook?: SourceLineVM | null;
  trout?: { kind?: string; pool: number | null; daily: number | null }; lakeTrout?: { daily: number; possession: number } } = {}): SheetCtx {
  const roles = (rix: number) => ({ hatchery: { roles: [[21, "governs", null], [rix, "possession", null]] }, wild: null, lead: null });
  const inp = {
    rules: ruleIndex(stored, new Map(), BOOK),
    statics: { glossary: { version: 5, terms: o.terms ?? [BAIT_BAN, SBH, POSQ, HW] }, pdfPages: o.pdf ?? { 4: 6, 8: 10, 13: 15, 80: 86 }, exportSpecies: BOOK },
    ruleset: { reach: [21, 22, 23], trib: [] },
    frames: { rows: { fish: { RB: roles(31), CT: roles(31), LT: roles(o.lakeTrout?.possession ?? 31) }, rows: [
                             ...(o.lakeTrout ? [{ kind: "keep", members: ["LT"], pool: null, daily: o.lakeTrout.daily }] : []),
                             ...(o.trout ? [{ kind: "keep", members: ["RB", "CT"], ...o.trout }] : []),
                             ...(o.own ?? OWN).map((p) => ({ group: { possession: p } })), { group: null }] } },
  } as unknown as RegsInputs;
  const gear = { mode: null, lines: [{ k: "hook", src: o.hook === undefined ? HOOK_SRC : o.hook }], bait: null };
  return { inp, today: { month: 10, day: 10 },
    page: { header: { name: "Vedder River" }, day: { month: 10, day: 10 }, keep: { possession: o.pos === undefined ? POS : o.pos }, gear, methods: null } as unknown as SheetCtx["page"] };
}
const lines = (vm: SheetVM | null) => sheetLines(vm!);

describe("gl: (prototype glossBody)", () => {
  it("1. one term: its words, the book's words folded and closed, its pages linked through the page map (golden sheets['gl:bait_ban'])", () => {
    expect(lines(sheetOf(ctx(), "gl:bait_ban"))).toEqual({
      title: "Bait ban", sub: null, folds: [{ summary: "In the book’s words", open: false }],
      pages: [{ text: "p.4 ↗", pdf: 6 }, { text: "p.8 ↗", pdf: 10 }],
      lines: ["No natural bait of any kind — worms, roe, insects, fish parts — for any fish, while the ban runs. Lures and flies are fine.",
        "In the book’s words",
        "Bait Ban: the use of natural bait is prohibited in waters with a bait ban. Bait may be banned year round or seasonally. During the period when bait is banned it is banned for all angling and for all species.",
        "B.C. Synopsis p.4 ↗ p.8 ↗"],
      nested: [] });
  });
  it("a page the map lacks is drawn unlinked (never computed): 'p.4', not a link", () => {
    const l = lines(sheetOf(ctx({ pdf: {} }), "gl:bait_ban"));
    expect([l.pages, l.lines[3]]).toEqual([[], "B.C. Synopsis p.4 p.8"]);
  });
  it("3. several terms: 'What these words mean', one section per term, in the key's order; unknown ids dropped", () => {
    const vm = sheetOf(ctx(), "gl:bait_ban,nope,single_barbless_hook")!;
    expect([vm.title, vm.blocks.map((b) => (b.k === "term" ? b.title : b.k))]).toEqual(["What these words mean", ["Bait ban", "Single barbless hook"]]);
    expect(lines(vm).lines.slice(-3)).toEqual(["Single barbless hook", "One hook, one point, no barb.", "B.C. Synopsis p.8 ↗ p.80 ↗"]);
    expect(sheetOf(ctx(), "gl:nope")).toBeNull();
  });
  it("(T1380) a page link carries where the term's definition stands on ITS page, and nothing where none is known", () => {
    const at = (pdf: number) => ({ pdf, box: [10, 20, 30, 40] as [number, number, number, number], size: [612, 792] as [number, number] });
    const linkBoxes = (t: GlossaryTerm) => sheetOf(ctx({ terms: [t] }), `gl:${t.id}`)!.blocks
      .flatMap((b) => (b.k === "pages" ? b.line : [])).flatMap((r) => (r.t === "book" ? [[r.printed, r.box ?? null]] : []));
    expect(linkBoxes({ ...SBH, boxes: [at(86)] })).toEqual([[8, null], [80, [at(86)]]]);
    expect(linkBoxes(SBH)).toEqual([[8, null], [80, null]]);
  });
});

describe("rule: (page v36 openRule in the prototype's sheet)", () => {
  it("4. B.C.-wide (golden sheets['rule:zp:conduct::conduct.r1'])", () => {
    const l = lines(sheetOf(ctx(), "rule:zp:conduct::conduct.r1"));
    expect([l.title, l.sub, l.folds, l.lines.slice(0, 4), l.lines.at(-1), l.pages]).toEqual(["Do not waste the fish you catch", "B.C. rule · Everywhere in B.C.",
      [{ summary: "Technical detail", open: false }],
      ["A B.C.-wide rule — everywhere in B.C.", "The exact words", "Waste the fish you catch.", "Technical detail"],
      "B.C. Synopsis p.8 ↗ B.C. Synopsis p.10 ↗", [{ text: "B.C. Synopsis p.8 ↗", pdf: 10 }, { text: "B.C. Synopsis p.10 ↗", pdf: 12 }]]);
    expect(l.lines[4]).toBe('zp:conduct::conduct.r1 { "conduct": [ "do_not_waste_catch" ] }');
  });
  it("5. this water + applies_trib (golden rule:r2:chilliwack…::chilliwack_vedder_rivers.r8)", () => {
    const l = lines(sheetOf(ctx(), "rule:r2:chilliwack_vedder_rivers_does_not_include_sumas_river_see_ma@2-4::chilliwack_vedder_rivers.r8"));
    expect([l.title, l.sub, l.lines.slice(0, 5), l.lines.at(-1)]).toEqual(["No fishing, Jun 1-Jun 30 — downstream of Vedder Crossing Bridge",
      "This water’s rule · Chilliwack River",
      ["This water’s own row in the 2025–2027 BC Freshwater Fishing Regulations Synopsis: Chilliwack River.",
        "Inherited from Chilliwack River: its row covers its tributaries.", "The exact words", "No Fishing June 1-30", "No fishing, Jun 1–30."],
      "B.C. Synopsis p.22 ↗"]);
  });
  it("the level tag reads the part's rank: 'Region 2 rule · Region 2' says 'Region 2'; a rule the store lacks opens nothing", () => {
    expect(lines(sheetOf(ctx(), "rule:z2:possession_quota::possession_quota.r1")).sub).toBe("Region 2");
    expect(sheetOf(ctx(), "rule:z9:nope::nope.r1")).toBeNull();
    const r = ruleIndex(stored, new Map([[529, "trib" as const]]), BOOK).get(529);
    expect(levelTag(r)).toBe("Downstream rule");
  });
});

describe("(T1105) the row of an inherited rule is the other water's (owner 2026-12-29, look A)", () => {
  const BOOK_NAME = "2025–2027 BC Freshwater Fishing Regulations Synopsis";
  it.each([
    [`This water’s own row in the ${BOOK_NAME}: Sweltzer River.`, `Sweltzer River’s row in the ${BOOK_NAME}.`],
    [`This water’s own row in the ${BOOK_NAME}: St. Mary River. More words.`, `St. Mary River’s row in the ${BOOK_NAME}. More words.`],
    ["Inherited from Sweltzer River: its row covers its tributaries.", "Inherited from Sweltzer River: its row covers its tributaries."],
  ])("%s", (said, shown) => expect(theirRow(said)).toBe(shown));
  it("on a page that inherits the rule, and not on the water's own", () => {
    const key = "rule:r2:chilliwack_vedder_rivers_does_not_include_sumas_river_see_ma@2-4::chilliwack_vedder_rivers.r8";
    const first = (via: "reach" | "trib") => { const c = ctx();
      return lines(sheetOf({ ...c, inp: { ...c.inp, rules: ruleIndex(stored, new Map([[529, via]]), BOOK) } }, key)).lines.find((l) => l.includes("row in the")); };
    expect([first("trib"), first("reach")]).toEqual([`Chilliwack River’s row in the ${BOOK_NAME}.`, `This water’s own row in the ${BOOK_NAME}: Chilliwack River.`]);
  });
});

describe("(T1105) rule: a closure this water's own row replaces (Frosst Creek, Sweltzer River's No Fishing all year)", () => {
  const REASONS = ["lifted", "own_row", "nearer_row", "ladder"], STATES = ["lifted", "displaced", "displaced", "displaced"];
  const LINE = "This rule does not apply here. Frosst Creek’s own rule replaces it.";
  type V = [number[], number[], number[], number[], [number, number[]][], [number, number, number][]];
  const none: V = [[], [], [], [], [], []], lost = (reason: number): V => [[], [], [], [], [], [[90, reason, 91]]];
  const holds: V = [[90], [], [], [], [], []];
  const top = (common: V, rows: [string, V, V, V][], o: { via?: "reach" | "trib"; fields?: object; own?: object; frames?: null } = {}) => {
    const c = ctx();
    const own = { take: 0, may_target: false, when: { dates: [{ from_month: 10, from_day: 15, to_month: 4, to_day: 15 }] }, ...o.own };
    const shut = new Map([[91, { facts: null, export: { ...RULE_ROWS[529]![0], entry_id: "r2:frosst_creek", rule_id: "frosst_creek.r1", fields: own } as ExportRule }], [90, { facts: null, export: { ...RULE_ROWS[529]![0], entry_id: "r2:sweltzer_river", rule_id: "sweltzer_river.r1",
      label: "No fishing", verbatim: "No Fishing", fields: { take: 0, may_target: false, ...o.fields } } as ExportRule }]]);
    const inp = { ...c.inp, rules: ruleIndex(shut, new Map([[90, o.via ?? "trib"], [91, "reach"]]), BOOK),
      statics: { ...c.inp.statics, ladderReasons: REASONS, ladderReasonState: STATES },
      frames: o.frames === null ? null : { ...c.inp.frames, ladder: { common, rows } } } as unknown as RegsInputs;
    const vm = sheetOf({ ...c, inp, page: { ...c.page, header: { ...c.page.header, name: "Frosst Creek" } } }, "rule:r2:sweltzer_river::sweltzer_river.r1");
    return lines(vm).lines[0];
  };
  const every = (v: V): [string, V, V, V][] => [["RB", v, v, v], ["CT", v, v, v]];
  it("says so first, under the title, in the owner's words", () => {
    expect(top(lost(1), every(none))).toBe(LINE);
    expect(top(none, every(lost(1)))).toBe(LINE);
  });
  // MUTATION: `some` for `every` in replacedByOwnRow -> the first line is said where the closure still closes for one fish
  it("not where it still holds for one fish, or one origin of a fish", () => {
    expect(top(none, [["RB", lost(1), lost(1), lost(1)], ["CT", holds, holds, holds]])).not.toBe(LINE);
    expect(top(none, [["RB", lost(1), lost(1), holds]])).not.toBe(LINE);
    expect(top(none, [["RB", lost(1), holds, lost(1)]])).not.toBe(LINE);
  });
  it("not where the water's own rule closes it all year too (Still Creek): 'does not apply here' could read as open", () => {
    expect(top(lost(1), every(none), { own: { when: undefined } })).not.toBe(LINE);
    expect(top(lost(1), every(none), { own: { when: undefined, take: 2, may_target: true } })).toBe(LINE);
  });
  it("not for another reason, a rule of this water's own row, a limit that is no closure, a frame without the rule, or no frame", () => {
    for (const r of [0, 2, 3]) expect(top(lost(r), every(none)), REASONS[r]).not.toBe(LINE);
    expect(top(lost(1), every(none), { via: "reach" })).not.toBe(LINE);
    expect(top(lost(1), every(none), { fields: { take: 2 } })).not.toBe(LINE);
    expect(top(lost(1), every(none), { fields: { may_target: true } })).not.toBe(LINE);
    expect(top(lost(1), every(none), { fields: { when: { dates: [] } } })).not.toBe(LINE);
    expect(top(none, every(none))).not.toBe(LINE);
    expect(top(lost(1), every(none), { frames: null })).not.toBe(LINE);
  });
});

describe("pos: (prototype sheetHtml pos branch, rows 25 own examples)", () => {
  it("6. own examples (golden vedder_1010 pos): para, para, example head, list, fold, source", () => {
    const vm = sheetOf(ctx(), "pos:pos")!;
    expect(vm.blocks.map((b) => b.k)).toEqual(["para", "para", "example", "list", "para", "fold", "source"]);
    expect(lines(vm)).toEqual({ title: "Possession", sub: null, folds: [{ summary: "In the B.C. Synopsis’s words", open: false }],
      pages: [{ text: "B.C. Synopsis p.21 ↗", pdf: 23 }],
      lines: ["Possession: 2 days’ quota. Fish at home don’t count.", "The fish you have with you at any time — in camp, a cooler or a vehicle.",
        "For example:", "With 4 trout and char a day you may have 8: 2 days’ fish. Possession doubles the 4 a day, not the 2 from streams.",
        "With 15 whitefish a day you may have 30: 2 days’ fish.", "Fished in two regions? You can’t have a full quota from each.",
        "In the B.C. Synopsis’s words", POSQ.quote, "Who says so › B.C. Synopsis p.21 ↗"],
      nested: ["rule:z2:possession_quota::possession_quota.r1"] });
    expect(lines(vm).lines.some((l) => l.includes("5 trout"))).toBe(false);
  });
  it("(T41 walk) as the prototype draws it: the term's words small (.glex), the examples a small list, the doubles words held apart to be bold (.posx b)", () => {
    const vm = sheetOf(ctx(), "pos:pos")!;
    const [, says, , list] = vm.blocks;
    expect({ says: says!.k === "para" ? says!.tone : null, list }).toEqual({ says: "small", list: { k: "list", tone: "small", items: [
      { line: [{ t: "text", s: "With 4 trout and char a day you may have 8: 2 days’ fish." }], strong: "Possession doubles the 4 a day, not the 2 from streams." },
      { line: [{ t: "text", s: "With 15 whitefish a day you may have 30: 2 days’ fish." }], strong: null }] } });
  });
  // (T1971, isbug-r76-hand-2) never the term's "With a daily quota of 5 trout": the example is this water's, or there is none
  const exampleOf = (o: Parameters<typeof ctx>[0]): string[] => {
    const l = lines(sheetOf(ctx(o), "pos:pos")).lines;
    return l.slice(2, l.indexOf("Fished in two regions? You can’t have a full quota from each."));
  };
  it("7. trout and char from this water's own total", () => {
    expect(exampleOf({ own: [], trout: { pool: 21, daily: 4 } })).toEqual(["For example:", "With 4 trout and char a day you may have 8: 2 days’ fish."]);
    expect(exampleOf({ own: [], trout: { pool: 23, daily: 1 } })).toEqual(["For example:", "With 1 trout and char a day you may have 2: 2 days’ fish."]);
  });
  it("7b. fewer from streams: the example says which number is doubled", () => {
    expect(exampleOf({ own: [], trout: { pool: 21, daily: 2 } })).toEqual(["For example:",
      "With 4 trout and char a day you may have 8: 2 days’ fish. Possession doubles the 4 a day, not the 2 from streams."]);
  });
  it("7c. every trout goes back, or no one total stands behind the number: no example", () => {
    expect(exampleOf({ own: [], trout: { kind: "release", pool: null, daily: null } })).toEqual([]);
    expect(exampleOf({ own: [], trout: { pool: 21, daily: 3 } })).toEqual([]);
    expect(exampleOf({ own: [] })).toEqual([]);
  });
  it("7e. one of the fish has another possession limit (Region 7: 1 day of lake trout), or a daily limit above the total: no example", () => {
    const trout = { pool: 21, daily: 4 };
    const says = ["For example:", "With 4 trout and char a day you may have 8: 2 days’ fish."];
    expect(exampleOf({ own: [], trout, lakeTrout: { daily: 2, possession: 31 } })).toEqual(says);
    expect(exampleOf({ own: [], trout, lakeTrout: { daily: 2, possession: 32 } })).toEqual([]);
    expect(exampleOf({ own: [], trout, lakeTrout: { daily: 10, possession: 31 } })).toEqual([]);
  });
  it("7d. first trout and char, then the rows' own; a stored one is not said twice", () => {
    expect(exampleOf({ own: [OWN[1]!], trout: { pool: 21, daily: 4 } })).toEqual(["For example:",
      "With 4 trout and char a day you may have 8: 2 days’ fish.", "With 15 whitefish a day you may have 30: 2 days’ fish."]);
    expect(exampleOf({ trout: { pool: 21, daily: 2 } })).toEqual(["For example:",
      "With 4 trout and char a day you may have 8: 2 days’ fish. Possession doubles the 4 a day, not the 2 from streams.",
      "With 15 whitefish a day you may have 30: 2 days’ fish."]);
  });
  it("8. the term's words are dropped when they restate the sentence", () => {
    const t = { ...POSQ, says: "Possession is 2 days’ quota. Fish at home don’t count, ever." };
    expect(lines(sheetOf(ctx({ terms: [t] }), "pos:pos")).lines.slice(0, 2)).toEqual(["Possession: 2 days’ quota. Fish at home don’t count.", "For example:"]);
  });
  it("no possession row on the page: no sheet", () => { expect(sheetOf(ctx({ pos: null }), "pos:pos")).toBeNull(); });
});

describe("hatch (page v36 adiposeHtml + the hatchery_wild term)", () => {
  it("16. golden sheets.hatch", () => {
    const l = lines(sheetOf(ctx(), "hatch"));
    expect([l.title, l.sub, l.lines.slice(0, 4), l.lines.at(-1), l.folds]).toEqual(["Hatchery or wild?", "The adipose fin",
      ["Wild · adipose fin there", "Hatchery · clipped, a healed scar instead",
        "Look on the back, just in front of the tail. A small fin there means wild. Only a scar means hatchery. If you can’t tell, treat the fish as wild.",
        "Hatchery or wild (adipose fin)"], "B.C. Synopsis p.13 ↗ p.80 ↗", [{ summary: "In the book’s words", open: false }]]);
  });
  it("(T41 walk) drawn as the prototype's .htw: the term is a small heading and its words are small (sub), not a second sheet's body", () => {
    const vm = sheetOf(ctx(), "hatch")!;
    expect(vm.blocks.map((b) => (b.k === "para" ? `para:${b.tone ?? "plain"}` : b.k === "head" ? `head:${b.text}` : b.k)))
      .toEqual(["adipose", "para:small", "head:Hatchery or wild (adipose fin)", "para:small", "fold", "pages"]);
  });
});

describe("srcs: (prototype sheetHtml srcs: over T30's source line keys)", () => {
  it("9/10. (T1559) titled for its section, the water and day under it; one rule row per key the item's source line names, grouped by who made it, nearest first, each with the book's exact words and pages; a key the store lacks is dropped", () => {
    const vm = sheetOf(ctx(), "srcs:gl|hook")!;
    expect(vm.blocks.map((b) => b.k)).toEqual(["head", "para", "rule", "head", "para", "rule"]);
    expect(lines(vm)).toEqual({ title: "Who says so: Gear", sub: "Vedder River · Oct 10", folds: [],
      pages: [{ text: "B.C. Synopsis p.22 ↗", pdf: 24 }, { text: "B.C. Synopsis p.8 ↗", pdf: 10 }, { text: "B.C. Synopsis p.10 ↗", pdf: 12 }],
      lines: ["This water’s own rules · 1 rule", "This water’s own row in the 2025–2027 BC Freshwater Fishing Regulations Synopsis: Chilliwack River. Inherited from Chilliwack River: its row covers its tributaries.",
        "No fishing, Jun 1-Jun 30 — downstream of Vedder Crossing Bridge “No Fishing June 1-30” B.C. Synopsis p.22 ↗", "All of B.C. · 1 rule", "A B.C.-wide rule — everywhere in B.C.",
        "Do not waste the fish you catch “Waste the fish you catch.” B.C. Synopsis p.8 ↗ B.C. Synopsis p.10 ↗"],
      nested: ["rule:r2:chilliwack_vedder_rivers_does_not_include_sumas_river_see_ma@2-4::chilliwack_vedder_rivers.r8", "rule:zp:conduct::conduct.r1"] });
  });
  it("a rule reached from downstream is grouped under that water (prototype downWater), not 'Downstream'", () => {
    const c = ctx(), trib = { ...c, inp: { ...c.inp, rules: ruleIndex(stored, new Map([[529, "trib" as const]]), BOOK) } } as SheetCtx;
    expect(lines(sheetOf(trib, "srcs:gl|hook")).lines[0]).toBe("From Chilliwack River, downstream · 1 rule");
  });
  it("(T1559) every group head's words, whole", () => {
    expect([SRCS_SHEET.TITLE("Ways to fish"), SRCS_SHEET.WATER, SRCS_SHEET.FROM_DOWN("Duncan River"), SRCS_SHEET.AREA("Kootenay Lake"),
            SRCS_SHEET.FED, SRCS_SHEET.BC, SRCS_SHEET.COUNT(1), SRCS_SHEET.COUNT(5)])
      .toEqual(["Who says so: Ways to fish", "This water’s own rules", "From Duncan River, downstream", "Named area: Kootenay Lake",
                "Federal or park rules", "All of B.C.", "1 rule", "5 rules"]);
  });
  it("an item with no source line on this page opens nothing", () => {
    expect(sheetOf(ctx({ hook: null }), "srcs:gl|hook")).toBeNull();
    expect(sheetOf(ctx(), "srcs:bait")).toBeNull();
  });
});

describe("sp: (prototype sheetHtml sp: — the manifest's pictures + credits, FISH_TIPS)", () => {
  it("15. RB: one picture credited, then What to look for (golden sheets['sp:RB'])", () => {
    const vm = sheetOf(ctx(), "sp:RB")!;
    expect([vm.blocks.map((b) => b.k), lines(vm)]).toEqual([["image", "head", "list"], { title: "Rainbow trout", sub: null, folds: [], pages: [],
      lines: ["Rainbow trout · Freshwater Fisheries Society of BC (GoFishBC)", "What to look for", "Pink or red band along the side",
        "Small black spots, mostly above the middle of the side", "Rows of black spots on the tail"], nested: [] }]);
  });
  it("15. ST: two pictures, each credit with its phase (golden sheets['sp:ST'])", () => {
    expect(lines(sheetOf(ctx(), "sp:ST")).lines.slice(0, 2)).toEqual(["Steelhead · ocean · Freshwater Fisheries Society of BC (GoFishBC)",
      "Steelhead · spawning · WDFW (eRegulations WA)"]);
  });
  // MUTATION: leave the first line out -> both pages say the same three marks, word for word
  it("(T1902) the two whitefish: the flaps of skin at the nose first, then the three marks they share", () => {
    const marks = (key: "sp:LW" | "sp:MW") => { const all = lines(sheetOf(ctx(), key)).lines; return all.slice(all.indexOf("What to look for") + 1); };
    const shared = ["Large scales, silver sides", "Small mouth under a blunt snout", "Has an adipose fin; no spots"];
    expect(marks("sp:LW")).toEqual(["Two small flaps of skin between the nose holes", ...shared]);
    expect(marks("sp:MW")).toEqual(["One small flap of skin between the nose holes", ...shared]);
  });
  it("a fish neither in the book nor pictured opens nothing; one pictured but not in the book is titled by its caption", () => {
    expect(sheetOf(ctx(), "sp:ZZ")).toBeNull();
    expect(lines(sheetOf(ctx(), "sp:BB"))).toMatchObject({ title: "Burbot", lines: ["Burbot · NY Forest, Fish and Game Commission (Commons)",
      "What to look for", "One barbel under the chin", "Two back fins, the second very long", "Long, eel-like mottled body"] });
  });
});

describe("sheetLines: the golden join of the part 2 blocks", () => {
  const vm = (blocks: SheetBlock[]): SheetVM => ({ key: "other:o0", title: "T", sub: null, blocks });
  const step = (text: string, o: Partial<{ tag: string; rule: string; applies: string[]; notes: string[] }> = {}) =>
    ({ text: [{ t: "text" as const, s: text }], tag: o.tag ?? null, rule: o.rule ?? null, won: true, applies: o.applies ?? [], book: [], ...(o.notes ? { notes: o.notes } : {}) });
  it("a ladder line is its words, tag, where it applies and pages on ONE line; its rule is a nested key; notes are lines of their own", () => {
    expect(lines(vm([{ k: "ladder", q: "What you can keep", result: "Release every one here.", steps: [{ level: "Region 2",
      lines: [step("In streams, release every kokanee.", { tag: "Release", rule: "z2:a::a.r5", applies: ["From the Region 2 table — all of Region 2."], notes: ["A note."] })] }] }])))
      .toMatchObject({ lines: ["What you can keep", "✓ Release every one here.", "Region 2",
        "In streams, release every kokanee. Release From the Region 2 table — all of Region 2.", "A note."], nested: ["rule:z2:a::a.r5"] });
  });
  it("a link block ends the line before it (the .linkrow button is inline); a src: link is no nested key (data-src)", () => {
    expect(lines(vm([{ k: "para", text: [{ t: "text", s: "Last line." }] }, { k: "link", line: [{ t: "link", s: "See every regulation line ›", open: "src:r3" }] }])))
      .toMatchObject({ lines: ["Last line. See every regulation line ›"], nested: [] });
  });
  it("the row's title runs into its scope tag; the weekday box is its day + scope, status, sentence", () => {
    expect(lines(vm([{ k: "rowTitle", title: "Black crappie", scope: "Region 2-wide" },
      { k: "weekBox", day: "Today · Sat", scope: "This water", status: "Weekends: keep 5 · Weekdays: release", says: "Keep up to 5 on Saturdays and Sundays." }])).lines)
      .toEqual(["Black crappieRegion 2-wide", "Today · Sat This water", "Weekends: keep 5 · Weekdays: release", "Keep up to 5 on Saturdays and Sundays."]);
  });
  it("sources: deciding rows under whose they are (title + words, role + pages); overruled cards quoted, whose, role — the card's rule before its ⓘ", () => {
    const row = { key: "z2:a::a.r1", title: "Keep up to 4", quote: "Trout/char: 4", role: "Sets the limit", book: [{ t: "book" as const, printed: 21, pdf: 23 }] };
    expect(lines(vm([{ k: "sources", groups: [{ where: "Region 2 · region-wide", rows: [row] }] },
      { k: "sources", overruled: true, groups: [{ where: "Provincial", rows: [{ ...row, key: "zp:b::b.r1", title: null, book: [], role: "Replaced by “x”", trib: true, notes: ["n"] }] }] }])))
      .toEqual({ title: "T", sub: null, folds: [], pages: [{ text: "B.C. Synopsis p.21 ↗", pdf: 23 }],
        lines: ["Region 2 · region-wide", "Keep up to 4 Trout/char: 4", "Sets the limit B.C. Synopsis p.21 ↗", "ⓘ", "“Trout/char: 4”", "Provincial", "Replaced by “x”", "⚑ n"],
        nested: ["zp:b::b.r1", "gl:tributaries"].map((k, i) => (i ? k : `rule:${k}`)) });
  });
  it("other: a step's rule line that repeats an earlier line's words is drawn once (prototype weekSheet); a line with no rule is kept", () => {
    const a = step("Keep 5.", { rule: "r:a::a.r1" }), b = step("Keep 5.", { rule: "r:b::b.r1" }), c = step("Keep 5."), d = step("Keep 6.", { rule: "r:c::c.r1" });
    expect(dedupe([a, b, c, d])).toEqual([a, c, d]);
  });
  it("a group block is worded by the caller's Keep projection; untitled, its title is blank; its keys are found in the VM", () => {
    const g = { title: "Bass", scope: null, more: { text: "See every regulation line ›", open: "src:r2" },
      tree: [{ pictures: [{ code: "LMB", name: "Largemouth bass", caption: "Largemouth bass ›", open: "sp:LMB", sil: false }], says: [{ t: "term", ids: ["daily_quota"] }] }] } as unknown as GroupVM;
    const seen: string[] = [];
    const l = sheetLines(vm([{ k: "group", group: g, titled: false }]), { groupLines: (x) => { seen.push(x.title); return ["a line"]; } });
    expect([seen, l.lines, l.nested]).toEqual([[""], ["a line"], ["sp:LMB", "gl:daily_quota"]]);
    expect(() => sheetLines(vm([{ k: "group", group: g, titled: true }]))).toThrow(/pass opts.groupLines/);
  });
});

describe("every key", () => {
  it("19. an unknown key (licsrc: since owner 2026-11-04; parts since T698, owner 2026-11-12), or one this page has nothing for, opens nothing (never throws)", () => {
    for (const k of ["date", "other:o99", "other:o0", "src:r0", "srcs:bait", "licsrc:adult", "parts", "kind:o0"])
      expect(sheetOf(ctx(), k as never), k).toBeNull();
  });
  it("17. every fold is closed", () => {
    for (const k of ["gl:bait_ban", "rule:zp:conduct::conduct.r1", "pos:pos", "hatch"] as const)
      expect(lines(sheetOf(ctx(), k)).folds.every((f) => f.open === false), k).toBe(true);
  });
});
