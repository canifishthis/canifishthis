/**
 * banner.ts over hand-built inputs (no store, no golden). The 134-state parity against the golden keep.banner is
 * app/conformance/src/regs/banner.parity.test.ts (retired, T439).
 */
import { describe, expect, it } from "vitest";
import { bannerOf, chainOf, chainText, closersAt, mergedOf, rawBanner, sayOnce, unlessLead, type RawBanner } from "./banner";
import type { DisplayFrame, MergedPart, RegsInputs, RuleIndex, RuleView, Statics } from "./inputs";
import type { Day, StripVM } from "./model";
import type { Settled } from "./settle";
import type { SpeciesBook } from "./names";

const D = (month: number, day: number): Day => ({ month, day });
const BOOK: SpeciesBook = {
  fish: { RB: { name: "Rainbow trout" }, CT: { name: "Cutthroat trout" }, WSG: { name: "White sturgeon" } },
  groups: { ALL_GAME_FISH: { name: "all game fish", members: ["RB", "CT", "WSG"] } },
};
/** Closure rules: 1–3 close the game fish over three windows (3 is "from streams"), 4 closes white sturgeon only, 5 is
 *  printed "unless opened", 6 repeats 1's words at 1's level, 7 closes all game fish all year, 8 repeats 1's words at
 *  another level (Region), 9 closes kokanee (not a game fish here). */
const gate = (rix: number, rank: number, wins: [number, number][], o: { water?: string; species?: string[]; unless?: string } = {}) => ({
  rix, key: `e${rix}::r${rix}`, rank, kind: "gate", species: o.species ?? ["RB", "CT", "WSG"], speciesExcept: [],
  f: { species: o.species ?? ["ALL_GAME_FISH"], ...(o.water ? { water: o.water } : {}) }, wins, tcond: "",
  facts: { kind: "gate", closure: true, book: [[20 + rix, 22 + rix]], unless_opened: o.unless ?? null },
  export: { verbatim: "", family: "closure", fields: {} },
}) as unknown as RuleView;
const RULES: Record<number, RuleView> = {
  1: gate(1, 0, [[601, 615]]), 2: gate(2, 0, [[616, 630]]), 3: gate(3, 2, [[616, 630]], { water: "stream" }),
  4: gate(4, 3, [[601, 630]], { species: ["WSG"] }), 5: gate(5, -1, [[701, 705]], { unless: "Closed unless opened by the park." }),
  6: gate(6, 0, [[601, 615]]), 7: gate(7, 0, []), 8: gate(8, 3, [[601, 615]]), 9: gate(9, 0, [], { species: ["KO"] }),
  // (T1078) closures that close the year only together: 10 + 11 (Nov 1–Jun 14, Jun 15–Oct 31, as Kirkup Creek's pair);
  // 12 + 13 + 14 (Nov 1–Apr 30, May 1–Aug 31 at Region, Sep 1–Oct 31 from streams)
  10: gate(10, 0, [[1101, 614]]), 11: gate(11, 3, [[615, 1031]]),
  12: gate(12, 0, [[1101, 430]]), 13: gate(13, 3, [[501, 831]]), 14: gate(14, 2, [[901, 1031]], { water: "stream" }),
  // (T1251) two inherited rows' all-year closures ("From downstream"), the same words: 15 the farther row, 16 the nearer
  15: gate(15, 1, []), 16: gate(16, 1, []),
};
const R: RuleIndex = { get: (ix) => RULES[ix]!, has: (ix) => ix in RULES, size: 16 };
const OPEN = { status: "base", closing: [], strip: 0 } as unknown as DisplayFrame;
/** A closed day's stored frame: `closers` is the pipeline's decided choice (display 18), written out per fixture. */
const shut = (closing: [number, string[]][], unless: number[] = [], closers: number[] = closing.map(([ix]) => ix)) =>
  ({ status: "closed", closing, closers, unless_opened: unless, strip: 1 }) as unknown as DisplayFrame;
const ALL = ["RB", "CT", "WSG"];
/** leap days: Jun 1–15 = 153–167, Jun 16–30 = 168–182, Jul 1–5 = 183–187 */
function year(): (DisplayFrame | null)[] {
  return Array.from({ length: 366 }, (_, i) => {
    const d = i + 1;
    if (d >= 153 && d <= 167) return shut([[1, ALL], [6, ALL], [8, ALL], [4, ["WSG"]]], [], [1, 6, 8]);
    if (d >= 168 && d <= 182) return shut([[2, ALL], [3, ALL], [4, ["WSG"]]], [], [2, 3]);
    if (d >= 183 && d <= 187) return shut([[5, ALL]], [5]);
    return OPEN;
  });
}
/** (T1078) a leap year of frames, each day's closers chosen by its month-day (`md`: 101–1231) */
const yearBy = (closers: (md: number) => number[]): DisplayFrame[] => Array.from({ length: 366 }, (_, i) => {
  const d = new Date(2024, 0, 1 + i);
  return shut(closers((d.getMonth() + 1) * 100 + d.getDate()).map((ix) => [ix, ALL] as [number, string[]]));
});
const KIRKUP = yearBy((md) => (md >= 1101 || md <= 614 ? [10] : [11]));
const THREE = yearBy((md) => (md >= 1101 || md <= 430 ? [12] : md <= 831 ? [13] : [14]));
function inputs(o: { day?: Day; byDay?: (DisplayFrame | null)[]; tidal?: boolean; merged?: MergedPart[] | null; closedGroup?: boolean } = {}): RegsInputs {
  return {
    day: o.day ?? D(6, 20), key: { tidal: !!o.tidal }, rules: R, partIx: 0,
    statics: { exportSpecies: BOOK, ends: { mouth: ["Mouth"], falls: ["Lower falls"], source: ["Source"] } } as unknown as Statics,
    item: { id: "gnis:1", name: "Test River", parts: [{ lo: "mouth", hi: "falls" }, { lo: "falls", hi: "source" }],
            picker: { choices: [{ parts: [0, 1], closed: o.closedGroup ?? false, sections: 8, heading: "", text: "" }] } },
    mergedParts: o.merged ?? null,
    year: { displayByDay: o.byDay ?? year() },
  } as unknown as RegsInputs;
}
const settled = (status: DisplayFrame | null, broad: number[] = []): Settled =>
  ({ status, broad: broad.map((ix) => R.get(ix)) }) as unknown as Settled;
const strip = (...texts: string[]): StripVM => ({ line: texts.map((text) => ({ kind: "status", text })) }) as unknown as StripVM;

describe("closersAt: the day's stored closers (display 18 — the pipeline's choice, never re-chosen here)", () => {
  it("reads the frame's closers, in their order, as this part's rules", () => {
    expect(closersAt(inputs(), shut([[1, ALL], [4, ["WSG"]], [6, ALL]], [], [1, 6])).map((r) => r.rix)).toEqual([1, 6]);
  });
  it("lists exactly what is stored — a choice the old species-coverage port would not make is kept as stored", () => {
    // page v36's own rule would give [1, 6] here; the store says [4]: the app draws the store's answer
    expect(closersAt(inputs(), shut([[1, ALL], [4, ["WSG"]], [6, ALL]], [], [4])).map((r) => r.rix)).toEqual([4]);
  });
  it("an open frame or no frame: none", () => {
    expect([closersAt(inputs(), OPEN), closersAt(inputs(), null)]).toEqual([[], []]);
  });
});

describe("chainOf: the run's closures, day by day, each once; the frames' unless_opened", () => {
  it("Jun 1–Jul 5 closed: 1 and 6 (Jun 1–15), 2 and 3 (Jun 16–30), 5 (Jul 1–5, unless opened)", () => {
    const c = chainOf(inputs(), settled(year()[170]!), D(6, 20), D(7, 6));
    expect([c.rules.map((r) => r.rix), [...c.unless], c.run]).toEqual([[1, 6, 8, 2, 3, 5], [5], { from: D(6, 1), until: D(7, 5) }]);
  });
  it("(T1078) no reopening day, closed all year by two closures together: both, from the day round the year; no run", () => {
    const c = (day: Day) => chainOf(inputs({ byDay: KIRKUP, day }), settled(KIRKUP[0]!, [10]), day, null);
    expect([c(D(11, 26)).rules.map((r) => r.rix), c(D(7, 1)).rules.map((r) => r.rix), c(D(7, 1)).run]).toEqual([[10, 11], [11, 10], null]);
  });
  it("(T1078) no reopening day, one closure closes every day: it alone, though another closes some days beside it", () => {
    const both = yearBy((md) => (md >= 1101 || md <= 614 ? [7, 10] : [7]));
    expect(chainOf(inputs({ byDay: both }), settled(both[0]!, [7, 10]), D(1, 10), null)).toEqual({ rules: [RULES[7]], unless: new Set(), run: null });
  });
  it("(T1078) two closures each close the whole year: the one cited does not depend on the selected day; the water's own row comes before a region's", () => {
    const two = yearBy(() => [11, 10]); // rule 11 is a region's (rank 3), rule 10 the water's own (rank 0): met 11 first
    const banner = (day: Day) => { const b = rawBanner(inputs({ byDay: two, day }), settled(two[0]!, [9]))!; return [b.big, b.para, b.chain.map((c) => [c.text, c.scope, c.rule])]; };
    expect(banner(D(1, 10))).toEqual(banner(D(7, 15)));
    expect(banner(D(7, 15))).toEqual(["Closed all year", null, [["Nov 1–Jun 14.", "This water", "e10::r10"]]]);
  });
  it("(T1251, owner 2026-11-27: \"The most upstream row\") two rows' closures close the whole year on one rung: the stored order names the more upstream row, never the rule index", () => {
    const two = yearBy(() => [16, 15]); // the pipeline stores the more upstream row (16) first; its rule index is the higher
    const said = (day: Day) => { const b = bannerOf(inputs({ byDay: two, day }), settled(two[0]!, [9]), null)!;
      return [...b.big, ...b.paras, ...b.chain.map((c) => `${c.text} ${c.scope} ${c.rule}`)].join(" | "); };
    expect(said(D(1, 10))).toEqual("Closed all year | No fishing for any game fish. From downstream e16::r16");
    expect(said(D(7, 15))).toEqual(said(D(1, 10)));
  });
  it("(T1078, owner 2026-11-26: keep one, the primary closure) the dated closure is the day's first, yet the one cited is the all-year closure", () => {
    const both = yearBy((md) => (md >= 1101 || md <= 614 ? [10, 7] : [7]));
    // Kirkup Creek on r-0aec88ed3edb: the day's first closer was the Nov 1–Jun 14 rule, the primary closure is the all-year one
    for (const day of [D(1, 10), D(7, 15)]) {
      expect(chainOf(inputs({ byDay: both, day }), settled(both[0]!, [10, 7]), day, null).rules.map((r) => r.rix)).toEqual([7]);
    }
  });
});

describe("chainText: the prototype's closechain rewrite", () => {
  it("drops the shared lead, capitalises 'from streams,', keeps a sentence the rewrite would empty", () => {
    expect([chainText("No fishing for any game fish, Jun 1–15."), chainText("No fishing for any game fish from streams, Jun 16–30."),
      chainText("No fishing for any game fish."), chainText("Closed unless opened by the park.")])
      .toEqual(["Jun 1–15.", "From streams, Jun 16–30.", "No fishing for any game fish.", "Closed unless opened by the park."]);
  });
});

describe("rawBanner / bannerOf", () => {
  it("a closed day: headline, run sentence, the chain deduped by words and level, the link", () => {
    const inp = inputs(), b = rawBanner(inp, settled(year()[170]!, [2, 3]))!;
    expect([b.kind, b.big, b.para, b.golink, b.reopen]).toEqual(["closed", "Closed · opens again Jul 6",
      "No fishing for any game fish Jun 1–Jul 5. Together, these closures cover that time:", "Opens again Jul 6.", D(7, 6)]);
    expect(b.chain.map((c) => [c.text, c.scope, c.rule])).toEqual([
      ["Jun 1–15.", "This water", "e1::r1"], ["Jun 1–15.", "Region", "e8::r8"], ["Jun 16–30.", "This water", "e2::r2"],
      ["From streams, Jun 16–30.", "Named area", "e3::r3"], ["Closed unless opened by the park.", "Federal / parks", "e5::r5"]]);
    expect(b.chain[0]!.book).toEqual([{ t: "book", printed: 21, pdf: 23 }]);
  });
  it("closed all year: 'Closed all year', no paragraph, the day's first closure", () => {
    const all = Array.from({ length: 366 }, () => shut([[7, ALL]]));
    const b = rawBanner(inputs({ byDay: all }), settled(all[0]!, [7]))!;
    expect([b.big, b.para, b.golink, b.reopen, b.chain.map((c) => [c.text, c.scope])])
      .toEqual(["Closed all year", null, null, null, [["No fishing for any game fish.", "This water"]]]);
  });
  it("(T1811) a local authority's closure says who made it; the synopsis's says no one", () => {
    const cited = { link: "surrey.ca", url: "https://www.surrey.ca/x", quote: "no fishing", body: "City of Surrey" };
    const rule = { ...RULES[7]!, export: { ...RULES[7]!.export, prov: { entry_name: "Godwin Lake" } }, facts: { ...RULES[7]!.facts!, cited } } as unknown as RuleView, all = Array.from({ length: 366 }, () => shut([[7, ALL]]));
    const by = (rules: RuleIndex) => rawBanner({ ...inputs({ byDay: all }), rules }, settled(all[0]!, [7]))!.chain.map((c) => c.by ?? null);
    expect([by({ ...R, get: (ix) => (ix === 7 ? rule : R.get(ix)) }), by(R)]).toEqual([["City of Surrey"], [null]]);
  });
  it("(T1078) closed all year by two closures together (Kirkup Creek's case): the year's sentence, both closures, each with its dates, level and page", () => {
    const b = bannerOf(inputs({ byDay: KIRKUP, day: D(11, 26) }), settled(KIRKUP[0]!, [10]), null)!;
    expect([b.big, b.paras, b.reopen]).toEqual([["Closed all year"], ["No fishing for any game fish all year. Together, these closures cover that time:"], null]);
    expect(b.chain).toEqual([
      { text: "Nov 1–Jun 14.", scope: "This water", rule: "e10::r10", book: [{ t: "book", printed: 30, pdf: 32 }] },
      { text: "Jun 15–Oct 31.", scope: "Region", rule: "e11::r11", book: [{ t: "book", printed: 31, pdf: 33 }] }]);
  });
  it("(T1078) three closures together: all three, from the selected day round the year", () => {
    const b = rawBanner(inputs({ byDay: THREE, day: D(6, 20) }), settled(THREE[0]!, [12]))!;
    expect([b.big, b.para, b.golink, b.chain.map((c) => [c.text, c.scope, c.rule])]).toEqual(["Closed all year",
      "No fishing for any game fish all year. Together, these closures cover that time:", null, [
        ["May 1–Aug 31.", "Region", "e13::r13"], ["From streams, Sep 1–Oct 31.", "Named area", "e14::r14"], ["Nov 1–Apr 30.", "This water", "e12::r12"]]]);
  });
  it("closed all year 'unless opened': today's frame names it, so its stored proviso is the line", () => {
    const all = Array.from({ length: 366 }, () => shut([[5, ALL]], [5]));
    expect(rawBanner(inputs({ byDay: all }), settled(all[0]!, [5]))!.chain.map((c) => [c.text, c.scope]))
      .toEqual([["Closed unless opened by the park.", "Federal / parks"]]);
  });
  it("no decided closure today: 'Closed' only (page v36 prints its missing note)", () => {
    const b = rawBanner(inputs(), settled(year()[170]!, []))!;
    expect([b.big, b.para, b.chain, b.reopen]).toEqual(["Closed", null, [], null]);
  });
  it("an open day or no frame: none; tidal water: the tidal banner in the frame's words", () => {
    expect([rawBanner(inputs(), settled(OPEN)), rawBanner(inputs(), settled(null))]).toEqual([null, null]);
    const tidal = { status: "tidal", tidal: true, note: "Tidal water: see DFO.", see: [], licence: "" } as DisplayFrame;
    expect(bannerOf(inputs({ tidal: true }), settled(tidal), null))
      .toEqual({ kind: "tidal", big: ["Tidal water"], paras: ["Tidal water: see DFO."], chain: [], reopen: null, merged: null });
  });
  it("mergedOf: a closed choice of ≥ 2 stretches lists each with its closure's level and book", () => {
    // (T517) each part named by the one name function over its end tokens (no stored label rides along)
    const merged = [{ partIx: 0, sections: 7, broad: RULES[1]! }, { partIx: 1, sections: 1, broad: null }];
    expect(mergedOf(inputs({ closedGroup: true, merged }))).toEqual({ label: "Closed all year on 2 stretches (8 sections)", items: [
      { text: "Mouth → Lower falls · 7 sections", level: "This water", rule: "e1::r1", book: [{ t: "book", printed: 21, pdf: 23 }] },
      { text: "Lower falls → Source · 1 section", level: null, rule: null, book: [] }] });
    expect(mergedOf(inputs({ closedGroup: false, merged }))).toBeNull();
  });
});

describe("sayOnce: each sentence once, the strip's first", () => {
  const raw = (o: Partial<RawBanner>): RawBanner => ({ kind: "closed", big: null, para: null, golink: null, chain: [], reopen: null, merged: null, ...o });
  it("the strip said 'Closed' and 'Opens Jul 1': the headline goes, what is left of the link's words is only said, never a link", () => {
    const v = sayOnce(strip("Closed", "on Jun 15", "Opens Jul 1"),
      raw({ big: "Closed · opens again Jul 1", golink: "Opens again Jul 1.", reopen: D(7, 1) }));
    expect([v.big, v.reopen]).toEqual([[], { text: "", day: D(7, 1) }]);
  });
  it("(T1706) the reopening words are read sentence by sentence, a decimal point is no end", () => {
    const v = sayOnce(strip("Closed"), raw({ golink: "Closed. Opens Jul 1 above 2.5 km.  Lakes stay open.", reopen: D(7, 1) }));
    expect(v.reopen!.text).toBe("Opens Jul 1 above 2.5 km. Lakes stay open.");
  });
  it("a fresh phrase stays; a paragraph said before goes", () => {
    const v = sayOnce(strip("Closed"), raw({ big: "Closed · opens again Jul 1", para: "Opens again: Jul 1!" }));
    expect([v.big, v.paras]).toEqual([["opens again Jul 1"], []]);
    expect(sayOnce(null, raw({ big: "Closed all year", para: "No fishing for any game fish Jun 1–30." })))
      .toMatchObject({ big: ["Closed all year"], paras: ["No fishing for any game fish Jun 1–30."] });
  });
});

// (T1199 pick D, owners 2026-12-07 + 2026-12-08) THE CLOSED BANNER NAMES ITS AREA, through `rawBanner`: a Yoho page's
// park closure names the park after its words; an eco reserve page's "No fishing." reads "No fishing in <reserve>.".
// MUTATION: drop `closureLine` from `closeTxt` (return `t`) -> both lines lose the area; give the page no `partPlace`
// (an older release) -> the lines as stored (the third expectation).
describe("(T1199 pick D) the closed banner names the park or reserve that closes the part", () => {
  const where = (rix: number, w: string, unless: string | null) => ({
    ...gate(rix, 1, [], unless ? { unless } : {}),
    export: { verbatim: "", family: "closure", fields: {}, parts: { where: w } } }) as unknown as RuleView;
  const PC = "Closed unless opened by Parks Canada — a national park fishing permit is required.";
  const PARK = where(17, "in national parks", PC), RES = where(18, "in ecological reserves", null);
  const RULES2: Record<number, RuleView> = { ...RULES, 17: PARK, 18: RES };
  const R2: RuleIndex = { get: (ix) => RULES2[ix]!, has: (ix) => ix in RULES2, size: 18 };
  const AREAS = { "np:yoho": { kind: "national_park", long: "Yoho National Park of Canada", short: "Yoho National Park" },
                  "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } };
  const page = (rix: number, unless: number[], area: string | null) => {
    const frame = shut([[rix, ALL]], unless);
    const fact = { v: 1, shape: "stem", ch: 0, areas: area ? [{ a: area, in: "whole", binds: "closes" }] : [], why: [], rb: { lo: null, hi: null } };
    const inp = { ...inputs({ byDay: Array.from({ length: 366 }, () => frame) }), rules: R2,
                  ...(area ? { partPlace: { fact, areas: AREAS } } : {}) } as unknown as RegsInputs;
    return rawBanner(inp, { status: frame, broad: [R2.get(rix)] } as unknown as Settled)!.chain.map((c) => c.text);
  };
  // (T1611) the areas each line names ride on the line, for the one all-closed block, which quotes the row instead
  // MUTATION: drop `areas` from the chain line -> Squamish's reserve part, closed to all fishing, names no reserve
  const areasOf = (rix: number, unless: number[], area: string | null) => {
    const frame = shut([[rix, ALL]], unless);
    const fact = { v: 1, shape: "stem", ch: 0, areas: area ? [{ a: area, in: "whole", binds: "closes" }] : [], why: [], rb: { lo: null, hi: null } };
    const inp = { ...inputs({ byDay: Array.from({ length: 366 }, () => frame) }), rules: R2,
                  ...(area ? { partPlace: { fact, areas: AREAS } } : {}) } as unknown as RegsInputs;
    return rawBanner(inp, { status: frame, broad: [R2.get(rix)] } as unknown as Settled)!.chain.map((c) => c.areas ?? null);
  };
  it("(T1988) a closure that somebody may open says who, in its own first words; any other closure says none", () => {
    const lead = (rix: number, unless: number[]) => {
      const frame = shut([[rix, ALL]], unless);
      const inp = { ...inputs({ byDay: Array.from({ length: 366 }, () => frame) }), rules: R2 } as unknown as RegsInputs;
      return rawBanner(inp, { status: frame, broad: [R2.get(rix)] } as unknown as Settled)!.chain.map((c) => c.unless ?? null);
    };
    expect([lead(17, [17]), lead(17, []), lead(18, [])]).toEqual([["Closed unless opened by Parks Canada"], [null], [null]]);
    expect(unlessLead("Closed unless opened by the park.")).toBe("Closed unless opened by the park");
  });
  // a national park's "after" line (its permit words) carries none: only an outright closure is said "No fishing in <area>."
  it("(T1611) each outright closure line carries the areas it names; none where the facts name none", () => {
    expect([areasOf(18, [], "er:s"), areasOf(17, [17], "np:yoho"), areasOf(18, [], null), areasOf(18, [], "np:yoho")])
      .toEqual([[["Skeena River Eco Reserve"]], [null], [null], [null]]);
  });
  it("a national park page: the line's words, then the park", () => {
    expect(page(17, [17], "np:yoho")).toEqual([`${PC} (Yoho National Park)`]);
  });
  it("an eco reserve page: 'No fishing in <reserve>.'", () => {
    expect(page(18, [], "er:s")).toEqual(["No fishing in Skeena River Eco Reserve."]);
  });
  it("an older release (no facts): the lines as stored", () => {
    expect([page(17, [17], null), page(18, [], null)]).toEqual([[PC], ["No fishing for any game fish."]]);
  });
});
