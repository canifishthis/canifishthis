import { describe, expect, it } from "vitest";
import { alsoFits, OTHER_NAME_SOURCES, otherNameFrom, OTHER_NAMES_WORDS } from "./otherNames";

describe("(T1923) a water's other names: the words, whole", () => {
  it("the line, its spoken name, the list's title and the chart's link", () => {
    expect([OTHER_NAMES_WORDS.also("Jones Lake"), OTHER_NAMES_WORDS.spoken("Jones Lake"), OTHER_NAMES_WORDS.title("Wahleach Lake"), OTHER_NAMES_WORDS.openChart])
      .toEqual(["Also called Jones Lake", "Also called Jones Lake. Show all other names", "Other names of Wahleach Lake", "Open the depth chart (PDF)"]);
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

describe("(T1923) alsoFits: the header never grows", () => {
  const m = { nameHeight: 20, nameLine: 19.55, alsoTop: -2, rowHeight: 24, room: 48, linesUnder: false };
  it("beside the name: always, with a place line under it too", () => {
    expect([alsoFits(m), alsoFits({ ...m, linesUnder: true })]).toEqual([true, true]);
  });
  it("under the name: only in the room the row holds, with no other line under the name", () => {
    const under = { ...m, alsoTop: 17, rowHeight: 41 };
    expect([alsoFits(under), alsoFits({ ...under, linesUnder: true }), alsoFits({ ...under, rowHeight: 52 })]).toEqual([true, false, false]);
  });
  it("a name of two lines: the arrow alone", () => {
    expect(alsoFits({ ...m, nameHeight: 40, alsoTop: 10 })).toBe(false);
  });
});
