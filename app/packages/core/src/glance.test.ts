import { describe, expect, it } from "vitest";
import { SOURCE_WORDS, familyApplies, familyLines, familyMore, groupGlance, salmonGlance } from "./glance";
import type { GroupVM } from "./regs/model";
import { SALMON_WORDS, type SalmonCardVM } from "./salmon";

const group = (over: Partial<GroupVM["head"]>, tree: GroupVM["tree"] = []): GroupVM => ({
  row: 0, title: "Trout and char", scope: null, origin: null, year: null, tree, notKept: [], worked: null,
  more: { text: "", open: "src:r0" as never },
  head: { form: null, rootTier: null, lead: null, leadN: null, ofTotal: false, whyHere: null, shareOf: null, terms: [],
          nolimit: false, exception: null, words: [{ t: "num", s: "5", size: "big" }, { t: "text", s: " a day per angler across Region 6" }], ...over },
});
const pic = (code: string) => ({ code, name: code, caption: code, open: `sp:${code}` as never, sil: false as const });

describe("(T221) the at-a-glance rows say no count", () => {
  it("a group: its title and a rainbow's picture where it has one — never a number", () => {
    const kinds = [{ t: "kind", pictures: [pic("EB")] }, { t: "kind", pictures: [pic("RB")] }] as unknown as GroupVM["tree"];
    expect(groupGlance(group({}, kinds))).toEqual({ source: "bc", thumb: "RB", name: "Trout and char", value: null, tone: "keep" });
  });
  it("salmon: a status word only when every row has it ((T372) an undrawn place is the caveat, not the answer)", () => {
    const row = (status: string) => ({ status }) as never;
    const card = (st: string[]) => ({ title: SALMON_WORDS.title, rows: st.map(row), caveat: null, issues: [] }) as unknown as SalmonCardVM;
    expect([salmonGlance(card(["check", "check"])).value, salmonGlance(card(["closed"])).tone,
            salmonGlance(card(["open", "closed"])).value])
      .toEqual(["check DFO", "closed", null]);
  });
  it("(T759) a card with an issue banner marks its row, and a closed-all-year one still folds open to it", () => {
    const issue = [{ key: "k" }];
    const card = (over: object) => ({ title: SALMON_WORDS.title, rows: [{ status: "closed" }], caveat: null, issues: issue, book: [], ...over }) as unknown as SalmonCardVM;
    expect(salmonGlance(card({})).issue).toBe(true);
    expect(salmonGlance(card({ closedOnly: true }))).toMatchObject({ issue: true, fold: true });
    expect("issue" in salmonGlance(card({ issues: [], closedOnly: true }))).toBe(false);
  });
});

describe("(T531, T879) each row says whose rule it is", () => {
  it("the real constructors tag their rows: a group is B.C., the salmon card is DFO", () => {
    const g = group({});
    const card = { title: SALMON_WORDS.title, rows: [], caveat: null, issues: [], closedOnly: true, book: [] } as unknown as SalmonCardVM;
    expect([groupGlance(g).source, salmonGlance(card).source]).toEqual(["bc", "dfo"]);
  });
});

describe("(T879) the whose-rule tags", () => {
  it("a row's tag is its source's word; a salmon bar's tag names the rule book where its days are the book's", () => {
    expect([SOURCE_WORDS.tag.dfo, SOURCE_WORDS.tag.bc]).toEqual(["DFO", "B.C."]);
    expect([SOURCE_WORDS.salmonTag.dfo, SOURCE_WORDS.salmonTag.both, SOURCE_WORDS.salmonTag.book]).toEqual(["DFO", "DFO + B.C. Synopsis", "B.C. Synopsis"]);
  });
});

describe("(T1189, owner 2026-11-27 \"S1, slimmer\") the card's two family lines, the map's family first", () => {
  const strip = (status: string, word: string, over: object = {}) => ({ kind: "strip", issue: false, strip: { status, word, soon: null, runs: [{ drawn: status, days: 365, gear: 0 }], ...over } }) as never;
  const game = (status: "open" | "closed", over: object = {}) => ({ status, line: [], runs: [{ bits: status === "open" ? 0 : 1, days: 365 }], ...over }) as never;
  const trout = (value: string, tone = "keep", date: string | null = null) => ({ fold: { name: "Trout and char", value, tone, date }, boxes: [] }) as never;
  const facts = (over: object = {}) => ({ salmon: strip("open", "Open"), game: game("open"), trout: trout("2 a day"), timed: false, ...over }) as never;
  const said = (first: "standard" | "salmon", f: object) => familyLines(first, f as never).map((l) => `${l.name}: ${l.word} [${l.tone}]`);

  it("the salmon map leads with Salmon, the trout map with Trout & char: same two lines, other order", () => {
    expect(familyLines("salmon", facts()).map((l) => l.family)).toEqual(["salmon", "standard"]);
    expect(familyLines("standard", facts()).map((l) => l.family)).toEqual(["standard", "salmon"]);
  });
  it("a single daily quota says it; a mixed table never prints a bare '2 or 5'", () => {
    expect(said("standard", facts())[0]).toBe("Trout & char: open, keep 2 a day [open]");
    expect(said("standard", facts({ trout: trout("2 or 5 a day") }))[0]).toBe("Trout & char: open, limits vary by fish [open]");
    expect(said("standard", facts({ trout: trout("Up to 4 brown, 20 brook") }))[0]).toBe("Trout & char: open, limits vary by fish [open]");
  });
  it("a release-only table says release only in the release tone, never 'keep release'", () => {
    expect(said("standard", facts({ trout: trout("Release", "release") }))[0]).toBe("Trout & char: open, release only [release]");
    expect(said("standard", facts({ trout: trout("None to keep", "none") }))[0]).toBe("Trout & char: open, none to keep [release]");
  });
  it("an all-closed table says closed; a closed strip says closed even over a table with quotas", () => {
    expect(said("standard", facts({ trout: trout("Closed", "closed") }))[0]).toBe("Trout & char: closed [closed]");
    expect(said("standard", facts({ game: game("closed"), trout: trout("2 a day") }))[0]).toBe("Trout & char: closed [closed]");
  });
  it("no trout table: just open or closed", () => {
    expect(said("standard", facts({ trout: null }))[0]).toBe("Trout & char: open [open]");
    expect(said("standard", facts({ trout: null, game: game("closed") }))[0]).toBe("Trout & char: closed [closed]");
  });
  it("salmon: the strip's own word, lower-cased; 'Check DFO' is unsure; wait and failed are said, neutral", () => {
    expect(said("salmon", facts({ salmon: strip("release", "Release only") }))[0]).toBe("Salmon: release only [release]");
    expect(said("salmon", facts({ salmon: strip("check", "Check DFO") }))[0]).toBe("Salmon: check DFO [unsure]");
    expect(said("salmon", facts({ salmon: { kind: "wait", state: "loading" } }))[0]).toBe("Salmon: checking… [unsure]");
    expect(said("salmon", facts({ salmon: { kind: "wait", state: "failed" } }))[0]).toBe("Salmon: couldn’t load [unsure]");
    expect(said("salmon", facts({ salmon: { kind: "bare", row: { value: "closed", tone: "closed" } } }))[0]).toBe("Salmon: closed [closed]");
  });
  it("a next change rides on the line, in the strip's own words, both families", () => {
    expect(said("salmon", facts({ salmon: strip("open", "Open", { soon: { kind: "soon", text: "Closes Dec 5" } }) }))[0]).toBe("Salmon: open, closes Dec 5 [open]");
    expect(said("standard", facts({ game: game("open", { line: [{ kind: "status", text: "Open" }, { kind: "soon", text: "Closed from Nov 1" }] }) }))[0])
      .toBe("Trout & char: open, keep 2 a day, closed from Nov 1 [open]");
    expect(said("standard", facts({ game: game("closed", { line: [{ kind: "soonOpen", text: "Opens Nov 16" }] }) }))[0]).toBe("Trout & char: closed, opens Nov 16 [closed]");
  });
});

describe("(T1189) familyMore: a block is folded only when it adds nothing but its year bar to a plain verdict", () => {
  const f = (over: object = {}) => ({ salmon: { kind: "strip", issue: false, strip: { status: "open", word: "Open", soon: null, runs: [{ gear: 0 }] } },
    game: { status: "open", line: [], runs: [{ bits: 0, days: 365 }] }, trout: { fold: { tone: "keep", value: "2 a day", date: null } }, timed: false, ...over }) as never;
  it("plain open and plain closed hold nothing more, in both families", () => {
    expect([familyMore("salmon", f()), familyMore("standard", f())]).toEqual([null, null]);
    expect(familyMore("salmon", f({ salmon: { kind: "strip", issue: false, strip: { status: "closed", word: "Closed", soon: null, runs: [{ gear: 0 }] } } }))).toBeNull();
  });
  it("each salmon trigger", () => {
    const s = (status: string, over: object = {}, issue = false) => f({ salmon: { kind: "strip", issue, strip: { status, word: "x", soon: null, runs: [{ gear: 0 }], ...over } } });
    expect(familyMore("salmon", s("release"))).toBe("salmon-state");
    expect(familyMore("salmon", s("check"))).toBe("salmon-state");
    expect(familyMore("salmon", s("varies"))).toBe("salmon-state");
    expect(familyMore("salmon", s("open", { runs: [{ gear: 16 }] }))).toBe("salmon-gear");
    expect(familyMore("salmon", s("open", {}, true))).toBe("salmon-notice");
    expect(familyMore("salmon", f({ salmon: { kind: "wait", state: "failed" } }))).toBe("salmon-wait");
    expect(familyMore("salmon", f({ salmon: { kind: "bare", row: { value: null, tone: "keep" } } }))).toBe("salmon-state");
    expect(familyMore("salmon", f({ salmon: { kind: "bare", row: { value: "closed", tone: "closed", issue: true } } }))).toBe("salmon-notice");
  });
  it("each trout trigger", () => {
    expect(familyMore("standard", f({ timed: true }))).toBe("trout-timed");
    expect(familyMore("standard", f({ trout: { fold: { tone: "keep", value: "2 a day", date: "until Mar 31" } } }))).toBe("trout-date");
    expect(familyMore("standard", f({ trout: { fold: { tone: "release", value: "Release", date: null } } }))).toBe("trout-release");
    expect(familyMore("standard", f({ trout: { fold: { tone: "none", value: "None to keep", date: null } } }))).toBe("trout-release");
    for (const bits of [2, 4, 8, 16]) expect(familyMore("standard", f({ game: { status: "open", line: [], runs: [{ bits: 0, days: 100 }, { bits, days: 265 }] } }))).toBe("trout-marks");
    expect(familyMore("standard", f({ trout: null }))).toBeNull();
  });
  it("a closed run (bit 1) is the verdict's, not a mark", () => {
    expect(familyMore("standard", f({ game: { status: "open", line: [], runs: [{ bits: 1, days: 100 }, { bits: 0, days: 265 }] } }))).toBeNull();
  });
});

describe("(T1189) familyApplies: where there is a second block to order", () => {
  const k = (over: object = {}) => ({ strip: {}, order: ["strip"], banner: null, ...over }) as never;
  it("a game-fish bar in the order, no one-block schedule", () => {
    expect(familyApplies(k())).toBe(true);
    expect([familyApplies(k({ strip: null })), familyApplies(k({ order: ["banner"] })), familyApplies(k({ banner: { schedule: {} } }))]).toEqual([false, false, false]);
  });
});
