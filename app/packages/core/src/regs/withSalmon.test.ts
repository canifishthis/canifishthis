/**
 * T1052 (owner 2026-11-24 ~12:33, "One block, both calendars (Recommended)"): a water ONE closure shuts to all fishing,
 * salmon included, all year, says it once — the closed banner, for both; every other case keeps its two statements. The
 * decision table over hand-built halves (the page's banner, the salmon card, the part's rules); the same through the water
 * screen over the fixture release and the salmon card core builds: `WaterScreen.oneClosure.test.tsx`.
 */
import { describe, expect, it } from "vitest";
import type { SalmonBarStatus, SalmonCardVM } from "../salmon";
import type { RuleIndex, RuleView } from "./inputs";
import type { BannerVM, RegsPage } from "./model";
import { closedWithSalmon, mayCloseWithSalmon, OneClosureError, salmonBookHours } from "./withSalmon";
import { timedLineText } from "./caveats";
import type { RegsInputs } from "./inputs";
import type { CaveatItemVM } from "./model";

const NELSON = "r2:nelson_creek@2-8::nelson_creek.r1";
const BOOK_LINE = [{ t: "book", printed: 25, pdf: 27, box: [] }];
const banner = (over: Partial<BannerVM> = {}): BannerVM => ({
  kind: "closed", big: ["Closed all year"], paras: [],
  chain: [{ text: "No fishing for any game fish.", scope: "This water", rule: NELSON, book: BOOK_LINE as unknown as BannerVM["chain"][0]["book"] }],
  reopen: null, merged: null, ...over,
});
const page = (b: BannerVM | null = banner(), status = "closed"): RegsPage =>
  ({ status, keep: { banner: b, order: ["strip", "banner"] } }) as unknown as RegsPage;
const card = (over: Partial<SalmonCardVM> = {}): SalmonCardVM => ({
  todayBy: "book", year: { by: "book", bars: [] }, closedOnly: true, issues: [], finfish: [], caveat: null, side: null,
  book: [{ rule: NELSON, from: "B.C. Synopsis p.25 · Nelson Creek", words: "Closed to all fishing by the B.C. Synopsis (p.25): No Fishing (all year)",
           water: "Nelson Creek", pages: [{ printed: 25, pdf: null }] }],
  bookAllYear: [NELSON], ...over,
}) as unknown as SalmonCardVM;
const rule = (key: string, over: { via?: "reach" | "trib"; row?: string; line?: string; unless?: string } = {}): RuleView => ({
  key, via: over.via ?? "reach",
  export: { verbatim: over.line ?? "No Fishing", prov: { rank: 0, entry_name: over.row ?? "Nelson Creek" } },
  facts: { kind: "gate", unless_opened: over.unless ?? null },
}) as unknown as RuleView;
const index = (...rs: RuleView[]): RuleIndex => ({
  get() { throw new Error("not asked"); }, has: () => false, size: rs.length,
  byKey: (k) => rs.find((r) => r.key === k) ?? null,
});
const RULES = index(rule(NELSON));

/** what the Keep tab draws of the banner: headline, paragraphs, each chain line with its level, the salmon flag */
const said = (p: RegsPage) => {
  const b = p.keep.banner!;
  return { big: b.big, paras: b.paras, chain: b.chain.map((c) => [c.text, c.scope, c.rule, c.about ?? null]), salmon: b.salmon ?? null };
};
const UNMERGED = { big: ["Closed all year"], paras: [], chain: [["No fishing for any game fish.", "This water", NELSON, null]], salmon: null };

describe("(T1052) closedWithSalmon: one statement where one closure shuts every fish, salmon included, all year", () => {
  it("Nelson Creek (p.25 \"No Fishing\", the same rule on the banner and every salmon species): one block, both said", () => {
    const out = closedWithSalmon(page(), card(), RULES);
    expect(said(out)).toEqual({
      big: ["Closed to all fishing all year, salmon included"], paras: [],
      // (#131 review) the level the banner gave the closure stays; the Source links are about the row, not the long line
      chain: [["The B.C. Synopsis row for Nelson Creek reads “No Fishing”.", "This water", NELSON, "the Nelson Creek row"]], salmon: true,
    });
    // the closure's book line (its page and highlight) is the banner's own: the source line is unchanged
    expect(out.keep.banner!.chain[0]!.book).toBe(BOOK_LINE);
    // (T1207, owner 2026-11-26) ONE status block for both fish, tagged with the rule book that closes them (never "DFO")
    expect(out.keep.banner!.schedule).toEqual({ title: "Salmon and game fish", tag: "B.C. Synopsis", label: "Salmon and game fish: closed all year" });
  });

  it("a walked tributary names the row it inherits; a book line ending its own sentence takes no second full stop", () => {
    const trib = closedWithSalmon(page(), card(), index(rule(NELSON, { via: "trib", row: "Little Qualicum River", line: "No Fishing - All tributaries" })));
    expect(said(trib).chain).toEqual([["Little Qualicum River’s row covers its tributaries: “No Fishing - All tributaries”.", "This water", NELSON, "the Little Qualicum River row"]]);
    // (#131 review MED 3) a park reserve's closure keeps its "Federal / parks" level
    const parks = page(banner({ chain: [{ ...banner().chain[0]!, scope: "Federal / parks" }] }));
    const own = closedWithSalmon(parks, card(), index(rule(NELSON, { row: "National Park Reserves", line: "All fresh waters within Pacific Rim\nNational Park Reserve are closed to fishing." })));
    expect(said(own).chain).toEqual([["The B.C. Synopsis row for National Park Reserves reads “All fresh waters within Pacific Rim National Park Reserve are closed to fishing.”", "Federal / parks", NELSON, "the National Park Reserves row"]]);
  });

  // MUTATION: drop the area line -> Squamish's reserve part never says which reserve closes it (T1611, the gap)
  it("(T1611 pick A) a park or reserve that closes the part is named first, then the row; the level stays", () => {
    const squamish = page(banner({ chain: [{ ...banner().chain[0]!, scope: "Federal / parks", areas: ["Baynes Island Eco Reserve"] }] }));
    const out = closedWithSalmon(squamish, card(), index(rule(NELSON, { row: "National Parks and Ecological Reserves", line: "Fishing is prohibited in Ecological Reserves in B.C." })));
    expect(said(out).chain).toEqual([["No fishing in Baynes Island Eco Reserve. The B.C. Synopsis row for National Parks and Ecological Reserves reads “Fishing is prohibited in Ecological Reserves in B.C.”", "Federal / parks", NELSON, "the National Parks and Ecological Reserves row"]]);
  });
  it("(T1611) two areas closing one part are both named", () => {
    const two = page(banner({ chain: [{ ...banner().chain[0]!, scope: "Federal / parks", areas: ["Baynes Island Eco Reserve", "Skeena River Eco Reserve"] }] }));
    const out = closedWithSalmon(two, card(), index(rule(NELSON, { row: "National Parks and Ecological Reserves", line: "Fishing is prohibited in Ecological Reserves in B.C." })));
    expect(said(out).chain[0]![0]).toBe("No fishing in Baynes Island Eco Reserve and Skeena River Eco Reserve. The B.C. Synopsis row for National Parks and Ecological Reserves reads “Fishing is prohibited in Ecological Reserves in B.C.”");
  });

  // each case keeps the page AS IT IS (the same object): today's two statements
  const kept: [string, (p: RegsPage) => RegsPage, RegsPage?][] = [
    ["the salmon's book closure for part of its year only (not all year)", (p) => closedWithSalmon(p, card({ bookAllYear: [] }), RULES), page()],
    ["salmon closed by DFO (\"Not opened by DFO\"), game fish by the book: two sources", (p) => closedWithSalmon(p, card({ todayBy: "dfo", book: [], bookAllYear: [] }), RULES), page()],
    // (T1207) the one block's year bar is the book's all year: DFO answering ANY day of the year splits it, not only today
    ["the salmon's year is DFO's and the book's (today the book's)", (p) => closedWithSalmon(p, card({ year: { by: "both", bars: [] } }), RULES), page()],
    ["the salmon's year is DFO's (today the book's)", (p) => closedWithSalmon(p, card({ year: { by: "dfo", bars: [] } }), RULES), page()],
    ["salmon by the book AND DFO on the page today", (p) => closedWithSalmon(p, card({ todayBy: "both" }), RULES), page()],
    ["salmon closed by ANOTHER book rule (Still Creek: Brunette River's row)", (p) => closedWithSalmon(p, card({ book: [{ ...card().book[0]!, rule: "r2:brunette_river@2-8::brunette_river.r1" }], bookAllYear: ["r2:brunette_river@2-8::brunette_river.r1"] }), RULES), page()],
    // (#131 review MED 1) NEVER DROP A SOURCE: the Salmon row's second closure is not on the banner, so merging would
    // take it off the page and out of the every-source sheet
    ["the salmon stand on two all-year closures, the banner cites one of them", (p) => closedWithSalmon(p, card({ book: [card().book[0]!, { ...card().book[0]!, rule: "r2:brunette_river@2-8::brunette_river.r1" }], bookAllYear: [NELSON, "r2:brunette_river@2-8::brunette_river.r1"] }), index(rule(NELSON), rule("r2:brunette_river@2-8::brunette_river.r1"))), page()],
    // (#131 review LOW 5) the banner's second closure is not the salmon's, though the card's all-year list names it: the
    // all-year list counts only for closures the salmon stand on (a hand-built card; a built card's list is a subset)
    ["the banner cites a closure the card's all-year list names but the salmon do not stand on", (p) => closedWithSalmon(p, card({ bookAllYear: [NELSON, "r2:x@2-8::x.r1"] }), index(rule(NELSON), rule("r2:x@2-8::x.r1"))), page(banner({ chain: [...banner().chain, { ...banner().chain[0]!, rule: "r2:x@2-8::x.r1" }] }))],
    ["the banner cites two closures, the salmon one of them", (p) => closedWithSalmon(p, card(), index(rule(NELSON), rule("r2:x@2-8::x.r1"))), page(banner({ chain: [...banner().chain, { ...banner().chain[0]!, rule: "r2:x@2-8::x.r1" }] }))],
    ["a live DFO notice on the card (its row carries the issue mark)", (p) => closedWithSalmon(p, card({ issues: [{}] as unknown as SalmonCardVM["issues"] }), RULES), page()],
    ["a DFO finfish closure on the card", (p) => closedWithSalmon(p, card({ finfish: ["Finfish closure"] }), RULES), page()],
    ["an undrawn DFO place (the card's in-part caveat)", (p) => closedWithSalmon(p, card({ caveat: {} as SalmonCardVM["caveat"] }), RULES), page()],
    ["a one-bank DFO place", (p) => closedWithSalmon(p, card({ side: {} as SalmonCardVM["side"] }), RULES), page()],
    ["the card is not one closed-all-year statement", (p) => closedWithSalmon(p, card({ closedOnly: false }), RULES), page()],
    ["a closure another authority may lift (a National Park, \"unless opened\")", (p) => closedWithSalmon(p, card(), index(rule(NELSON, { unless: "Closed unless opened by Parks Canada." }))), page()],
    ["a merged \"closed all year on N stretches\" banner", (p) => closedWithSalmon(p, card(), RULES), page(banner({ merged: { label: "Closed all year on 2 stretches (3 sections)", items: [] } }))],
    ["a card built by hand (no todayBy)", (p) => closedWithSalmon(p, card({ todayBy: undefined }), RULES), page()],
  ];
  for (const [what, run, p = page()] of kept) it(`kept as two statements: ${what}`, () => {
    expect(run(p)).toBe(p);
    expect(run(p).keep.banner?.schedule).toBeUndefined();   // (T1207) and as two status blocks: no one-block schedule
  });
  it("kept as it is, the banner says game fish and the Salmon row stays", () => { expect(said(page())).toEqual(UNMERGED); });

  it("no salmon card (a water with no salmon, a release without them): no \"salmon included\" words", () => {
    const p = page();
    expect(closedWithSalmon(p, null, RULES)).toBe(p);
    expect(said(p)).toEqual(UNMERGED);
  });

  it("a part that is not closed (another part of a several-part water is), a tidal page, a closed day with no closure named: as it is", () => {
    const tidal = page(banner({ kind: "tidal", big: ["Tidal water"], chain: [] }), "tidal");
    const bare = page(banner({ big: ["Closed"], chain: [] }));   // a closed day whose frame names no broad closure
    for (const p of [page(null, "open"), page(null, "closed"), tidal, bare]) expect(closedWithSalmon(p, card(), RULES)).toBe(p);
    // (#131 review LOW 5) nothing on either side: no closure to say, never an empty "salmon included" block
    expect(closedWithSalmon(bare, card({ book: [], bookAllYear: [] }), RULES)).toBe(bare);
  });

  it("a closure the part's rules do not hold, or one with no book row: refused, never words made up", () => {
    expect(() => closedWithSalmon(page(), card(), index())).toThrow(OneClosureError);
    expect(() => closedWithSalmon(page(), card(), index(rule(NELSON, { row: "" })))).toThrow(/no book row name or line/);
  });
});

/**
 * T1126 (owner 2026-12-16, "C: one line, 2 blocks (Rec.)"): the same closure shuts all fishing, salmon too, for PART of the
 * year (Buckley Creek, p.50 "No Fishing Nov 1-Apr 30"): one headline line naming the day it reopens, the banner's closure
 * lines as they are, the Salmon row not drawn, and both calendars kept (no one-block schedule).
 */
describe("(T1126) closedWithSalmon: a part-year closure of every fish says it in one line, two calendars", () => {
  const BUCKLEY = "r6:buckley_creek@6-21::buckley_creek.r1";
  const reopen = { text: "Opens again May 1.", day: { month: 5, day: 1 } };
  const bk = (over: Partial<BannerVM> = {}) => banner({
    big: ["Closed · opens again May 1"], paras: ["No fishing for any game fish Nov 1–Apr 30."],
    chain: [{ text: "Nov 1–Apr 30.", scope: "This water", rule: BUCKLEY, book: BOOK_LINE as unknown as BannerVM["chain"][0]["book"] }],
    reopen, ...over,
  });
  // Buckley's card as the release builds it: salmon by the book today, DFO's later in the year, not one closed statement
  /** the card's salmon year: closed by the book to Apr 30 and from Nov 1, `then` between (book days 120 and 304) */
  const yearOf = (then: SalmonBarStatus): SalmonCardVM["year"] => ({ by: "both", bars: [{ label: null, unmapped: false, today: "closed", todayWord: "closed",
    runs: [{ status: "closed", days: 120 }, { status: then, days: 184 }, { status: "closed", days: 61 }] }] });
  const bcard = (over: Partial<SalmonCardVM> = {}) => card({
    year: yearOf("open"), closedOnly: false, bookAllYear: [],
    book: [{ rule: BUCKLEY, from: "B.C. Synopsis p.50 · Buckley Creek", words: "Closed to all fishing by the B.C. Synopsis (p.50): No Fishing Nov 1-Apr 30",
             water: "Buckley Creek", pages: [{ printed: 50, pdf: null }] }], ...over,
  });
  const BR = index(rule(BUCKLEY, { row: "Buckley Creek", line: "No Fishing Nov 1-Apr 30" }));

  it("Buckley Creek: \"Closed to all fishing until May 1, salmon included\", the closure line kept, no paragraph, two blocks", () => {
    const out = closedWithSalmon(page(bk()), bcard(), BR);
    expect(said(out)).toEqual({
      big: ["Closed to all fishing until May 1, salmon included"], paras: [],
      chain: [["Nov 1–Apr 30.", "This water", BUCKLEY, null]], salmon: true,
    });
    expect(out.keep.banner!.chain[0]!.book).toBe(BOOK_LINE);
    expect(out.keep.banner!.reopen).toBe(reopen);
    expect(out.keep.banner!.schedule).toBeUndefined();
  });

  it("two date ranges of one rule (Black Creek, Dec 1-May 31 and Jul 15-Aug 31): the next reopening day", () => {
    const out = closedWithSalmon(page(bk({ reopen: { text: "Opens again Jun 1.", day: { month: 6, day: 1 } } })), bcard(), BR);
    expect(out.keep.banner!.big).toEqual(["Closed to all fishing until Jun 1, salmon included"]);
  });

  // MUTATION: name the day for the salmon whatever their year says -> Bugaboo Creek sounds as if salmon opens on May 1
  it("(T1658) salmon still closed on the day the game fish open (Bugaboo Creek): the line says so, the rest as before", () => {
    const out = closedWithSalmon(page(bk()), bcard({ year: yearOf("closed") }), BR);
    expect(said(out)).toEqual({
      big: ["Closed to all fishing until May 1. Salmon stays closed."], paras: [],
      chain: [["Nov 1–Apr 30.", "This water", BUCKLEY, null]], salmon: true,
    });
  });
  it("(T1658) salmon release only from that day: they may be fished for, so \"salmon included\" stands", () => {
    expect(closedWithSalmon(page(bk()), bcard({ year: yearOf("release") }), BR).keep.banner!.big).toEqual(["Closed to all fishing until May 1, salmon included"]);
  });
  it("(T1658) the salmon are read ON the day named: the last closed day before it does not count", () => {
    const y = yearOf("closed").bars[0]!;
    const from = (days: number) => bcard({ year: { by: "both", bars: [{ ...y, runs: [{ status: "closed", days }, { status: "open", days: 365 - days }] }] } });
    expect([120, 121].map((d) => closedWithSalmon(page(bk()), from(d), BR).keep.banner!.big[0]))
      .toEqual(["Closed to all fishing until May 1, salmon included", "Closed to all fishing until May 1. Salmon stays closed."]);
  });

  it("(T1658) a DFO finfish closure that holds the water shut past the book's day keeps its line under the headline (the Tahltan)", () => {
    const dfoLine = "DFO also closes this water to all fishing (a finfish closure), trout and other fish included: Finfish closure (Apr 1–Aug 31)";
    const out = closedWithSalmon(page(bk({ paras: ["No fishing for any game fish Nov 1–Apr 30.", dfoLine], dfoLine, reopen: { text: "Opens again Sep 1.", day: { month: 9, day: 1 } } })), bcard(), BR);
    expect([out.keep.banner!.big, out.keep.banner!.paras]).toEqual([["Closed to all fishing until Sep 1, salmon included"], [dfoLine]]);
  });

  it("the page waits for the salmon card on a part-year closure too (T1413 hold)", () => {
    expect(mayCloseWithSalmon(page(bk()), BR)).toBe(true);
    expect(mayCloseWithSalmon(page(bk({ merged: { label: "x", items: [] } })), BR)).toBe(false);
  });

  const p0 = page(bk());
  const cases: [string, SalmonCardVM, RuleIndex?, RegsPage?][] = [
    ["salmon closed by DFO today", bcard({ todayBy: "dfo", book: [] })],
    ["salmon by the book AND DFO today", bcard({ todayBy: "both" })],
    ["a card built by hand (no todayBy)", bcard({ todayBy: undefined })],
    ["salmon by ANOTHER book rule", bcard({ book: [{ ...bcard().book[0]!, rule: "r6:x@6-21::x.r1" }] }), index(rule(BUCKLEY), rule("r6:x@6-21::x.r1"))],
    ["salmon on two closures, the banner cites one", bcard({ book: [bcard().book[0]!, { ...bcard().book[0]!, rule: "r6:x@6-21::x.r1" }] }), index(rule(BUCKLEY), rule("r6:x@6-21::x.r1"))],
    ["the banner cites two closures, the salmon one", bcard(), index(rule(BUCKLEY), rule("r6:x@6-21::x.r1")), page(bk({ chain: [...bk().chain, { ...bk().chain[0]!, rule: "r6:x@6-21::x.r1" }] }))],
    ["(T1658) that day's salmon is DFO's to check", bcard({ year: yearOf("check") })],
    ["(T1658) that day's salmon differ along the part", bcard({ year: yearOf("varies") })],
    ["(T1658) a card with no year bar", bcard({ year: { by: "both", bars: [] } })],
    ["a live DFO notice", bcard({ issues: [{}] as unknown as SalmonCardVM["issues"] })],
    ["a DFO finfish closure", bcard({ finfish: ["Finfish closure"] })],
    ["an undrawn DFO place", bcard({ caveat: {} as SalmonCardVM["caveat"] })],
    ["a one-bank DFO place", bcard({ side: {} as SalmonCardVM["side"] })],
    ["an \"unless opened\" closure", bcard(), index(rule(BUCKLEY, { unless: "Closed unless opened by Parks Canada." }))],
    ["a merged stretches banner", bcard(), BR, page(bk({ merged: { label: "Closed on 2 stretches", items: [] } }))],
    ["nothing on either side: no closure named, the salmon on none", bcard({ book: [] }), BR, page(bk({ chain: [] }))],
  ];
  for (const [what, c, r = BR, p = p0] of cases) it(`kept as two statements: ${what}`, () => {
    expect(closedWithSalmon(p, c, r)).toBe(p);
  });

  it("a closure the part's rules do not hold: refused, never words made up", () => {
    expect(() => closedWithSalmon(page(bk()), bcard(), index())).toThrow(OneClosureError);
  });
});

describe("(T1674, r6-combos-2) salmonBookHours: the book's closed hours hold for salmon too", () => {
  const CAMPBELL = "r2:campbell_river@2-22::campbell_river.r4";
  const DFO = "Salmon fishing in daylight only: one hour before sunrise to one hour after sunset";
  const GAME = ["RB", "CT"];
  const closure = (over: Partial<{ species: string[]; speciesExcept: string[]; kind: string; unless: string }> = {}): RuleView => ({
    key: CAMPBELL, kind: over.kind ?? "gate", species: over.species ?? GAME, speciesExcept: over.speciesExcept ?? [],
    facts: { closure: true, unless_opened: over.unless ?? null } }) as unknown as RuleView;
  const inp = (r: RuleView) => ({ rules: index(r), statics: { exportSpecies: { groups: { ALL_GAME_FISH: { members: GAME } } } } }) as unknown as RegsInputs;
  const night = (over: Partial<CaveatItemVM> = {}): CaveatItemVM => ({ what: [{ t: "text", s: "No fishing for any game fish, Aug 1–Dec 31" }],
    where: "21:00–05:00", rule: CAMPBELL, fish: null, book: BOOK_LINE, ...over }) as unknown as CaveatItemVM;
  const at = (...items: CaveatItemVM[]) => ({ keep: { banner: null, caveats: [{ kind: "timed", items, later: null }, { kind: "inpart", items: [night()], later: null }] } }) as unknown as RegsPage;
  const open = (over: Partial<SalmonCardVM> = {}) => card({ closedOnly: false, headlineStatus: "open", hours: DFO, ...over });
  const said_ = (p: RegsPage, c: SalmonCardVM, r: RuleView) => salmonBookHours(p, c, inp(r)).map((x) => [timedLineText(x), x.rule, x.book]);

  // MUTATION: return no line -> the salmon part gives DFO's later evening hour alone, as it did
  it("Campbell River (p.22): one line with the hours, its rule and its page", () => {
    expect(said_(at(night()), open(), closure())).toEqual([["No fishing 21:00–05:00, salmon too", CAMPBELL, BOOK_LINE]]);
  });
  // MUTATION: ask only whether salmon is closed all YEAR -> "Open in daylight only" under "Closed today" (the Fraser, 337 days)
  it("none on a day salmon is closed, or the book's hours are the ones DFO's line gives; said where the card has no DFO hours", () => {
    const sun = night({ where: "60 min after sunset–60 min before sunrise", daylight: { after: 60, before: 60 } });
    expect(said_(at(night()), open({ headlineStatus: "closed", hours: null }), closure())).toEqual([]);
    expect(said_(at(sun), open({ headlineStatus: "closed", hours: null }), closure())).toEqual([]);
    expect(said_(at(sun), open(), closure())).toEqual([]);
    expect(said_(at(sun), open({ hours: null }), closure())).toEqual([["Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.", CAMPBELL, BOOK_LINE]]);
    expect(said_(at(night({ daylight: { after: 30, before: 60 } })), open(), closure())).toHaveLength(1);
  });
  it("only a closure of every game fish that nobody may lift: never one fish's, a rule for some anglers, or \"unless opened\"", () => {
    for (const r of [closure({ species: ["RB"] }), closure({ speciesExcept: ["CT"] }), closure({ kind: "anglerclosure" }), closure({ unless: "the park" })])
      expect(said_(at(night()), open(), r)).toEqual([]);
    expect(said_(at(night({ rule: null })), open(), closure())).toEqual([]);
  });
  it("a rule the page names that its part does not hold is an error, never a silent gap", () => {
    expect(() => salmonBookHours(at(night({ rule: "r2:other::x.r1" as CaveatItemVM["rule"] })), open(), inp(closure()))).toThrow(OneClosureError);
  });
});
