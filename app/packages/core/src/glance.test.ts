import { describe, expect, it } from "vitest";
import { SOURCE_WORDS, familyLines, groupGlance, salmonGlance } from "./glance";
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
  const salmon = (status: string, word: string) => ({ status, word }) as never;
  const game = (status: "open" | "closed") => ({ status }) as never;
  const trout = (value: string) => ({ fold: { name: "Trout and char", value, tone: "keep", date: null }, boxes: [] }) as never;

  it("the salmon map leads with Salmon, the trout map with Trout & char: same two lines, other order", () => {
    const s = salmon("open", "Open"), g = game("open"), t = trout("Up to 2 or 5");
    expect(familyLines("salmon", s, g, t).map((l) => l.family)).toEqual(["salmon", "standard"]);
    expect(familyLines("standard", s, g, t).map((l) => l.family)).toEqual(["standard", "salmon"]);
  });
  it("each line is a name and a lower-case word; an open trout day adds what may be kept", () => {
    const [a, b] = familyLines("salmon", salmon("release", "Release only"), game("open"), trout("Up to 2 or 5"));
    expect([a!.name, a!.word, a!.tone]).toEqual(["Salmon", "release only", "release"]);
    expect([b!.name, b!.word, b!.tone]).toEqual(["Trout & char", "open, keep up to 2 or 5", "open"]);
  });
  it("a closed trout day says closed alone; no trout table: just open; salmon 'Check DFO' is unsure, never open or closed", () => {
    expect(familyLines("standard", salmon("open", "Open"), game("closed"), trout("Up to 2")).map((l) => [l.word, l.tone]))
      .toEqual([["closed", "closed"], ["open", "open"]]);
    expect(familyLines("standard", salmon("check", "Check DFO"), game("open"), null).map((l) => [l.word, l.tone]))
      .toEqual([["open", "open"], ["check DFO", "unsure"]]);
  });
});
