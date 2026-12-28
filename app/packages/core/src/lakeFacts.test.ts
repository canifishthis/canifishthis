import { describe, expect, it } from "vitest";
import { areaWords, dayNumber, decodeLakeFacts, LAKE_DEPTH_WORDS, lakeChartFacts, lakeDepthBlock, LakeFactsError, STOCK_RECENCY, stockRecency } from "./lakeFacts";

/** The bytes `pipeline/tests/test_lake_facts.py` pins for the same three sections — one layout, two languages. Synthetic:
 * no feed makes a lakes file yet (owner 2026-10-21, prepared not fed). */
const RAW = Uint8Array.from([
  ...[0x42, 0x43, 0x4c, 0x4b], 2, ...[0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99],
  0x9f, 0x9f, 0x01,               // asof + 1 = 20383
  3,                              // three sections
  3, 1, 0x82, 0x3a, 0, 0, 0,      // sid 3: sheet, stocked day 7425, no chart value
  4, 0, 0x9e, 0x9f, 0x01, 0, 0, 0, // sid 7: no survey, stocked day 20381
  0xa5, 0x02, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, // sid 300: digitised, never stocked; deepest line 6096 cm, year 1971, feet
]);

describe("lake facts (lakes/2)", () => {
  it("decodes the pipeline's bytes: survey and last-stocked day per section, nothing for an unlisted one", () => {
    const f = decodeLakeFacts(RAW, "d768d6e135e62b99");
    expect({ handles: f.handles, asof: f.asof, sections: f.sections, surveyed: f.surveyed, sheets: f.sheets, stocked: f.stocked }).toEqual(
      { handles: "d768d6e135e62b99", asof: 20382, sections: 3, surveyed: 2, sheets: 1, stocked: 2 });
    expect([3, 7, 300, 4].map((s) => [f.survey(s), f.stockedDay(s)])).toEqual(
      [["sheet", 7425], [null, 20381], ["digitised", null], [null, null]]);
  });

  it("an empty file (a release whose slot carries no values) counts nothing surveyed and nothing stocked", () => {
    const f = decodeLakeFacts(Uint8Array.from([...RAW.slice(0, 13), 0, 0]), "d768d6e135e62b99");
    expect({ asof: f.asof, sections: f.sections, surveyed: f.surveyed, sheets: f.sheets, stocked: f.stocked, s3: f.survey(3) }).toEqual(
      { asof: null, sections: 0, surveyed: 0, sheets: 0, stocked: 0, s3: null });
  });

  it("refuses another atlas's file, a foreign file and a truncated one", () => {
    expect(() => decodeLakeFacts(RAW, "0000000000000000")).toThrow(
      new LakeFactsError("lake facts: built for handles d768d6e135e62b99, not 0000000000000000"));
    expect(() => decodeLakeFacts(Uint8Array.from([1, 2, 3, 4, 5]), "d768d6e135e62b99")).toThrow(
      new LakeFactsError("lake facts: not a lakes/2 file"));
    expect(() => decodeLakeFacts(RAW.slice(0, RAW.length - 1), "d768d6e135e62b99")).toThrow(
      new LakeFactsError("lake facts: truncated"));
  });

  it("days count from 1900-01-01 in the calendar date given, as the pipeline counts them", () => {
    expect([dayNumber(new Date(1900, 0, 1)), dayNumber(new Date(1970, 0, 1, 23, 59)), dayNumber(new Date(2026, 9, 21))])
      .toEqual([0, 25567, 46314]);
  });

  it("a last-stocked day bands into the style's stock_recency, the Layers sheet's bands", () => {
    const today = 46314;
    expect([0, 120, 121, 365, 366, 1095, 1096, 3650, 3651, 40000].map((ago) => stockRecency(today - ago, today)))
      .toEqual(["season", "season", "year", "year", "recent", "recent", "decade", "decade", "old", "old"]);
    expect([stockRecency(null, today), stockRecency(today + 3, today)]).toEqual([null, "season"]);
    expect(STOCK_RECENCY.map((b) => [b.band, b.days])).toEqual(
      [["season", 120], ["year", 365], ["recent", 1095], ["decade", 3650], ["old", Infinity]]);
  });
});

describe("(T1189 lane ii) a lake's depth block: only what the file says, the whole line pinned", () => {
  const facts = decodeLakeFacts(RAW, "d768d6e135e62b99");
  const block = (over: Partial<Parameters<typeof lakeDepthBlock>[0]>) =>
    lakeDepthBlock({ waterKind: "lake", sections: [300], file: "ready", facts, ...over });
  it("lines drawn (digitised), a chart with no lines (sheet), and the states that are said", () => {
    expect([block({}), block({ sections: [3] }), block({ sections: [3, 300] }), block({ file: "loading", facts: null }), block({ file: "idle", facts: null }),
            block({ file: "failed", facts: null })]).toEqual([
      { state: "fact", title: "Depth", line: "Depth lines drawn" },
      { state: "fact", title: "Depth", line: "This lake has a depth chart. The map does not show the chart's lines." },
      { state: "fact", title: "Depth", line: "Depth lines drawn" },
      { state: "loading", title: "Depth", line: "Checking this lake's depth data…" },
      { state: "loading", title: "Depth", line: "Checking this lake's depth data…" },
      { state: "failed", title: "Depth", line: "The app cannot show lake depths. The app could not read the depth file. This is an error in the app. The depths are not missing." },
    ]);
    expect(LAKE_DEPTH_WORDS.digitised).toBe("Depth lines drawn");
  });
  it("no block, never 'unknown': a lake the file does not list, no file, not paired, not a lake, the water not known yet", () => {
    expect([block({ sections: [7] }), block({ sections: [999] }), block({ file: "none", facts: null }), block({ file: "unpaired", facts: null }),
            block({ waterKind: "stream" }), block({ waterKind: null }), block({ file: "loading", waterKind: "stream", facts: null })])
      .toEqual([null, null, null, null, null, null, null]);
  });
});

describe("(T1297) a lake's chart facts: the deepest charted line in the reader's one unit, only what the file says", () => {
  const facts = decodeLakeFacts(RAW, "d768d6e135e62b99");
  it("decodes the chart per section: deepest line in cm, year, units; none for a section with no value", () => {
    expect([facts.chart(300), facts.chart(3), facts.chart(999)]).toEqual([{ deepestM: 60.96, year: 1971, units: "feet" }, null, null]);
  });
  it("words: 61 m (or 200 ft when the reader chose feet), the year, the chart's own units; a lake with no value has no row (null), never 'unknown'", () => {
    expect(lakeChartFacts({ waterKind: "lake", sections: [300], facts })).toEqual(
      { charted: true, deepest: "61 m", year: "1971", units: "Feet" });
    expect(lakeChartFacts({ waterKind: "lake", sections: [300], facts, unit: "feet" })).toEqual(
      { charted: true, deepest: "200 ft", year: "1971", units: "Feet" });
    expect([lakeChartFacts({ waterKind: "lake", sections: [3], facts }), lakeChartFacts({ waterKind: "stream", sections: [300], facts }),
            lakeChartFacts({ waterKind: "lake", sections: [300], facts: null })]).toEqual([null, null, null]);
  });
  it("a digitised lake whose chart carries no value is charted with no rows", () => {
    const bare = decodeLakeFacts(Uint8Array.from([...RAW.slice(0, 13), 0, 1, 5, 2, 0, 0, 0, 0]), "d768d6e135e62b99");
    expect(lakeChartFacts({ waterKind: "lake", sections: [5], facts: bare })).toEqual({ charted: true, deepest: null, year: null, units: null });
  });
  it("refuses a chart units code it does not know", () => {
    expect(() => decodeLakeFacts(Uint8Array.from([...RAW.slice(0, 13), 0, 1, 5, 2, 0, 0, 0, 9]), "d768d6e135e62b99")).toThrow(/chart units code 9/);
  });
  it("area words", () => {
    expect(areaWords(1234.4)).toBe("1,234 ha · 3,050 acres");
    // (T1686) small lakes, one decimal; the smallest; and a whole number as before
    expect([1.4, 0.6, 9.9, 0.1, 0.04, 3, 10].map(areaWords)).toEqual(["1.4 ha · 3.5 acres", "0.6 ha · 1.5 acres", "9.9 ha · 24.5 acres",
      "0.1 ha · 0.2 acres", "under 0.1 ha · under 0.25 acres", "3 ha · 7 acres", "10 ha · 25 acres"]);
  });
});
