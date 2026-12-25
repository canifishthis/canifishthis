import { describe, expect, it } from "vitest";
import { alsoLook, OTHER_NAME_SOURCES, otherNameFrom, OTHER_NAMES_WORDS } from "./otherNames";

describe("(T1923) a water's other names: the words, whole", () => {
  it("the line, its spoken name, the list's title and the two links", () => {
    expect([OTHER_NAMES_WORDS.also("Jones Lake"), OTHER_NAMES_WORDS.spoken("Jones Lake"), OTHER_NAMES_WORDS.title("Wahleach Lake"), OTHER_NAMES_WORDS.openChart,
            OTHER_NAMES_WORDS.openSurvey])
      .toEqual(["Also called Jones Lake", "Also called Jones Lake. Open the list of other names", "Other names of Wahleach Lake", "Open the depth chart (PDF)",
                "Open the lake survey (PDF)"]);
  });
  it("where a name is written: one record, two, and all of them", () => {
    expect(OTHER_NAME_SOURCES.map((s) => otherNameFrom([s]))).toEqual([
      "In the fishing rules book", "In the fish stocking records", "In the B.C. lake survey", "In the federal salmon rules",
      "On the B.C. government’s depth chart"]);
    expect(otherNameFrom(["regulation", "stocking"])).toBe("In the fishing rules book and in the fish stocking records");
    expect(otherNameFrom(["regulation", "stocking", "bathymetry"]))
      .toBe("In the fishing rules book, in the fish stocking records and on the B.C. government’s depth chart");
  });
});

describe("(T1923) alsoLook: the header never grows", () => {
  const m = { width: 288, nameWidth: 120, nameHeight: 20, nameLine: 19.55, alsoWidth: 150, alsoHeight: 24, room: 48, linesUnder: false };
  it("beside the name: the words, with a place line under it too", () => {
    expect([alsoLook(m), alsoLook({ ...m, linesUnder: true })]).toEqual(["words", "words"]);
  });
  it("under the name: only in the room the row holds, with no other line under the name; else the arrow", () => {
    const under = { ...m, nameWidth: 180 };
    expect([alsoLook(under), alsoLook({ ...under, linesUnder: true }), alsoLook({ ...under, room: 34 })]).toEqual(["words", "arrow", "arrow"]);
  });
  it("a name of two lines: the arrow", () => {
    expect(alsoLook({ ...m, nameWidth: 288, nameHeight: 40 })).toBe("arrow");
  });
  it("a one-line name the arrow would push onto a second line: nothing", () => {
    expect([260, 261].map((nameWidth) => alsoLook({ ...m, nameWidth, linesUnder: true }))).toEqual(["arrow", "none"]);
  });
});
