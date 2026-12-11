// (0.12.1 proposals, lane P1) the options' words, each whole string as the owner sees it (rule 33)
import { describe, expect, it } from "vitest";
import { P1_WORDS } from "./proposalWords";

describe("P1_WORDS", () => {
  it("T1494 / T1514: the day words", () => {
    expect(P1_WORDS.dayLine("Today", "Dec 10")).toBe("Today, Dec 10");
    expect(P1_WORDS.whenDate("today", "Dec 10")).toBe("today · Dec 10");
    expect(P1_WORDS.keepTab).toBe("Keep");
  });
  it("T1512: a local closure said as itself, never the Synopsis's row", () => {
    const q = "Boating, swimming, and fishing are prohibited in Lost Lagoon.";
    expect(P1_WORDS.local.namedLine(P1_WORDS.standInBody, "Lost Lagoon", q))
      .toBe("The Vancouver Park Board closes Lost Lagoon: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”");
    expect(P1_WORDS.local.quoteLine(q)).toBe("It says: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”");
    expect(P1_WORDS.local.plainLine("Lost Lagoon", q))
      .toBe("A local rule, not the B.C. Synopsis, closes Lost Lagoon: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”");
    expect([P1_WORDS.local.tag, P1_WORDS.local.level]).toEqual(["Local rule", "City park"]);
  });
  it("T1496 round 2: the Sources summary lines, outside DFO's words", () => {
    expect(P1_WORDS.sources.placeSum("Region 2 · Chehalis River", 2, "chinook")).toBe("Region 2 · Chehalis River: 2 rules for chinook");
    expect(P1_WORDS.sources.placeSum("Region 2 · Chehalis River", 1, "chinook")).toBe("Region 2 · Chehalis River: 1 rule for chinook");
    expect(P1_WORDS.sources.notesSum("Region 2 Lower Mainland", 2)).toBe("Region 2 Lower Mainland, all waters: 2 notes");
    expect(P1_WORDS.sources.notesSum("Region 2 Lower Mainland", 1)).toBe("Region 2 Lower Mainland, all waters: 1 note");
    expect(P1_WORDS.sources.words).toBe("DFO's exact words");
  });
  it("T1513: the open / close words", () => {
    expect([P1_WORDS.show, P1_WORDS.hide, P1_WORDS.showNotice, P1_WORDS.hideNotice]).toEqual(["Show", "Hide", "Show the notice", "Hide the notice"]);
  });
});
