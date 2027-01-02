/**
 * (T1332 stage C, F5) The fish runs table from `runSheet`'s rows: one row per fish, seasons from the run titles, twelve
 * month cells, the key, the day's line, each fish's lanes (G1), every string whole (AGENTS 33). The rows are literals of
 * real `runSheet` output (the run-timing feed built 2026-11-29, pentad 51 = Sep 13–17): the Englishman River near its
 * mouth whole, and part of the Fraser River at Hope.
 */
import { describe, expect, it } from "vitest";
import { monthsOn, runsTable, SEASON_TOKEN, SEASONS, seasonOfLabel } from "./infoRuns";
import { inDates, runNowWords, RUN_WORDS, type RunCountsVM, type RunRowVM, type RunSheetVM } from "./runTiming";

type Lit = readonly [title: string, code: string, kind: "spawn" | "pass", dates: string, bits: string, population: string];
const P = 51;
const COUNTS: RunCountsVM = { series: [{ label: "Total spawners", latest: "Latest count 313 (2025)",
  trend: "Recent counts are lower than the years before", bars: [{ year: 2025, n: 313, h: 0.499, label: "2025: 313" }] }] };

function sheet(rows: readonly Lit[], counted: readonly number[] = [], km: string | null = null): RunSheetVM {
  return {
    title: RUN_WORDS.sheetTitle, pentad: P, mine: rows.length, moreWords: null, noneOfSpecies: null,
    riverEntry: RUN_WORDS.riverEntry, km, countsNote: RUN_WORDS.countsNote, credit: "Run timing: test credit",
    rows: rows.map(([title, code, kind, dates, bits, population], i): RunRowVM => {
      const year = [...bits].map((b) => b === "1");
      const does = { entry: dates.startsWith("Enters"), now: year[P]!, someYears: false };
      const most = /^Most years (\w+ \d+) – (\w+ \d+)/.exec(dates);
      if (does.now && most) does.someYears = !inDates([most[1]!, most[2]!], P);
      return { key: `r${i}`, title, code, population, relation: kind === "pass" ? "Passes through here" : "Seen in this stream (DFO spawner surveys)",
               kind, dates, ...does, nowWords: runNowWords(does, P), year,
               survey: counted.includes(i) ? "These dates come from 25 survey years, 1960–2002." : null, counts: counted.includes(i) ? COUNTS : null,
               source: "test" };
    }),
  };
}

const ENGLISHMAN: Lit[] = [
  ["Chinook — fall", "CH", "pass", "Enters fresh water Aug 4 – Sep 7, peak Aug 21", "0000000000000000000000000000000000000000001111111110000000000000000000000", "East Vancouver Island-Qualicum and Puntledge (Fall x-1)"],
  ["Chum", "CM", "pass", "Enters fresh water Sep 24 – Nov 4, peak Oct 14", "0000000000000000000000000000000000000000000000000000111111111110000000000", "Georgia Strait"],
  ["Coho", "CO", "pass", "Enters fresh water Aug 14 – Nov 19, peak Nov 17", "0000000000000000000000000000000000000000000111111111111111111111110000000", "East Vancouver Island-Georgia Strait"],
  ["Pink", "PK", "pass", "Enters fresh water Sep 6 – Oct 22, peak Sep 29", "0000000000000000000000000000000000000000000000001111111111111000000000000", "Georgia Strait (even)"],
  ["Pink", "PK", "pass", "Enters fresh water Sep 6 – Oct 22, peak Sep 29", "0000000000000000000000000000000000000000000000001111111111111000000000000", "Georgia Strait (odd)"],
  ["Sockeye", "SK", "pass", "Enters fresh water Jul 16 – Sep 11, peak Aug 13", "0000000000000000000000000000000000000111111111111111100000000000000000000", "East Vancouver Island & Georgia Strait (river-type)"],
  ["Steelhead — winter", "ST", "pass", "Enters fresh water Dec 6 – Mar 16, peak Feb 22", "1111111111111111110000000000000000000000000000000000000000000000011111111", "East Vancouver Island Winter"],
  ["Chinook — fall", "CH", "spawn", "Most years Oct 5 – Nov 15, some years from Sep 23. Peak Oct 20", "0000000000000000000000000000000000000000000000000000011111111111000000000", "Englishman River"],
  ["Chum — fall", "CM", "spawn", "Most years Oct 5 – Nov 30, some years from Sep 23 to Dec 6. Peak Oct 30", "0000000000000000000000000000000000000000000000000000011111111111111100000", "Englishman River"],
  ["Coho — fall", "CO", "spawn", "Most years Sep 30 – Jan 1, some years from Sep 8. Peak Nov 15", "1000000000000000000000000000000000000000000000000011111111111111111111111", "Englishman River"],
  ["Pink — fall", "PK", "spawn", "Most years Sep 13 – Oct 15, some years from Aug 29 to Oct 27. Peak Sep 28", "0000000000000000000000000000000000000000000000001111111111110000000000000", "Englishman River"],
  ["Pink — fall", "PK", "spawn", "Most years Sep 1 – Oct 15, some years to Oct 27. Peak Sep 26", "0000000000000000000000000000000000000000000000001111111111110000000000000", "Englishman River"],
  ["Sockeye — fall", "SK", "spawn", "Most years Sep 5 – Oct 15, some years from Aug 29 to Nov 1. Peak Oct 15", "0000000000000000000000000000000000000000000000001111111111111000000000000", "Englishman River"],
];

const FRASER: Lit[] = [
  ["Sockeye", "SK", "pass", "Enters fresh water Jun 28 – Aug 14, peak Jul 22", "0000000000000000000000000000000000111111111111100000000000000000000000000", "Bear"],
  ["Chinook — summer", "CH", "pass", "Enters fresh water Jun 22 – Aug 12, peak Jul 22", "0000000000000000000000000000000001111111111111000000000000000000000000000", "Lower Fraser River (Summer 5-2)"],
  ["Chinook — spring", "CH", "pass", "Enters fresh water May 9 – Aug 12, peak Jun 20", "0000000000000000000000011111111111111111111111110000000000000000000000000", "Fraser Canyon-Nahatlatch (Spring 5-2)"],
  ["Chinook — fall", "CH", "pass", "Enters fresh water Aug 28 – Oct 13, peak Sep 14", "0000000000000000000000000000000000000000000000111111111111100000000000000", "Middle Fraser River-Portage (Fall 5-2)"],
  ["Chinook", "CH", "pass", "Enters fresh water Aug 28 – Oct 13, peak Sep 14", "0000000000000000000000000000000000000000000000111111111111100000000000000", "South Thompson-Adams River Upper"],
  ["Coho", "CO", "pass", "Enters fresh water Sep 11 – Oct 11, peak Sep 27", "0000000000000000000000000000000000000000000000000011111111000000000000000", "Lillooet"],
  ["Coho", "CO", "spawn", "Enters fresh water Sep 11 – Oct 11, peak Sep 27", "0000000000000000000000000000000000000000000000000011111111000000000000000", "Fraser Canyon"],
  ["Sockeye — early summer", "SK", "pass", "Enters fresh water Jul 17 – Aug 23, peak Aug 3", "0000000000000000000000000000000000000011111111110000000000000000000000000", "Nahatlatch-Early Summer"],
  ["Sockeye — summer", "SK", "pass", "Enters fresh water Jul 30 – Aug 31, peak Aug 13", "0000000000000000000000000000000000000000011111111100000000000000000000000", "Chilko-Summer"],
  ["Sockeye — late", "SK", "pass", "Enters fresh water Aug 8 – Sep 11, peak Aug 21", "0000000000000000000000000000000000000000000111111111000000000000000000000", "Seton-Late (de novo)"],
  ["Sockeye — Early Stuart", "SK", "pass", "Enters fresh water Jun 30 – Jul 24, peak Jul 10", "0000000000000000000000000000000000011111110000000000000000000000000000000", "Takla-Trembleur-Early Stuart (cyclic)"],
  ["Steelhead — winter", "ST", "pass", "Enters fresh water Dec 9 – Apr 1, peak Feb 1", "1111111111111111111111000000000000000000000000000000000000000000011111111", "Lower Fraser Winter"],
  ["Steelhead — summer", "ST", "pass", "Enters fresh water May 30 – Sep 9, peak Jul 24", "0000000000000000000000000001111111111111111111111111110000000000000000000", "Lower Fraser Summer"],
];

describe("(T2212) the months a part of the year reaches", () => {
  const on = (...spans: [number, number][]) => monthsOn(spans.map(([a, b]) => ({ from: a / 365, to: b / 365 }))).flatMap((x, m) => (x ? [m] : []));
  it("a month counts from its fourth day; a part too short for any month has the one it stands in", () => {
    expect([on([28, 62]), on([33, 62]), on([30, 32]), on([0, 10], [355, 365])]).toEqual([[1], [1], [1], [0, 11]]);
  });
});

describe("seasons from the run titles", () => {
  it("a season word as is; a label beginning with one is that one (the longest); anything else none", () => {
    expect(["summer", "Early summer", "Early Stuart", "early", "late", "Bear River", "summer-ish"].map(seasonOfLabel))
      .toEqual(["summer", "early summer", "early", "early", "late", null, null]);
    expect(SEASONS.map((s) => SEASON_TOKEN[s])).toEqual([
      "color.ui.run-season.early", "color.ui.run-season.spring", "color.ui.run-season.early-summer", "color.ui.run-season.summer",
      "color.ui.run-season.fall", "color.ui.run-season.late", "color.ui.run-season.winter", "color.ui.run-season.other"]);
  });
});

describe("the runs table (F5)", () => {
  it("Englishman: 13 runs, six fish rows; an unlabelled run joins its fish's only season", () => {
    const t = runsTable(sheet(ENGLISHMAN, [7]))!;
    expect(t.fish.map((f) => [f.name, f.code, f.lanes.map((l) => `${l.name}:${l.runs.length}`).join(" "), f.nowWords])).toEqual([
      ["Steelhead", "ST", "Winter:1", "Not coming in from the sea"],
      ["Chinook salmon", "CH", "Fall:2", "Not in the water Sep 13–17"],
      ["Coho salmon", "CO", "Fall:2", "Coming in from the sea"],
      ["Sockeye salmon", "SK", "Fall:2", "In the water Sep 13–17"],
      ["Pink salmon", "PK", "Fall:4", "In the water Sep 13–17"],
      ["Chum salmon", "CM", "Fall:2", "Not in the water Sep 13–17"],
    ]);
    expect(t.key).toEqual([{ season: "fall", words: "fall", token: "color.ui.run-season.fall" },
                           { season: "winter", words: "winter", token: "color.ui.run-season.winter" }]);
    expect(t.fish.map((f) => f.label)).toEqual([
      "Steelhead. Not coming in from the sea. Winter: Nov–Mar.",
      "Chinook salmon. Not in the water Sep 13–17. Fall: Aug–Nov.",
      "Coho salmon. Coming in from the sea. Fall: Aug–Jan.",
      "Sockeye salmon. In the water Sep 13–17. Fall: Jul–Oct.",
      "Pink salmon. In the water Sep 13–17. Fall: Sep–Oct.",
      "Chum salmon. Not in the water Sep 13–17. Fall: Sep–Dec.",
    ]);
  });

  it("(T1861) far from the sea, a run dated at the sea says that fish get here later; one that DFO saw in this stream does not", () => {
    const far = "This water is about 650 km from the sea. Fish get here later.";
    const lanes = runsTable(sheet(ENGLISHMAN.filter(([title]) => title.startsWith("Coho")), [], RUN_WORDS.later(650)))!.fish[0]!.lanes;
    expect(lanes.map((l) => l.later)).toEqual([far]);
    const surveyed = ENGLISHMAN.filter(([title, , kind]) => title.startsWith("Coho") && kind === "spawn");
    expect(runsTable(sheet(surveyed, [], RUN_WORDS.later(650)))!.fish[0]!.lanes.map((l) => l.later)).toEqual([null]);
    expect(runsTable(sheet(ENGLISHMAN))!.fish[0]!.lanes[0]!.later).toBeNull();
  });

  it("(T1868) \"some years\" only where no other run of the fish is here or coming in", () => {
    const run = (dates: string, bits: string): Lit => ["Chinook", "CH", "spawn", dates, bits, "Birkenhead River"];
    const all = "1".repeat(73), late = run("Most years Apr 15 – Jun 15, some years to Sep 17. Peak May 15", all);
    const sea: Lit = ["Chinook", "CH", "pass", "Enters fresh water Apr 5 – May 28", all, "Lower Fraser"];
    const gone: Lit = ["Chinook", "CH", "pass", "Enters fresh water Apr 5 – May 28", "0".repeat(73), "Lower Fraser"];
    const said = (...rows: Lit[]) => { const f = runsTable(sheet(rows))!.fish[0]!; return [f.now, f.nowWords]; };
    expect([said(late), said(gone, late), said(late, sea), said(sea, late, run("Most years Sep 1 – Oct 15", all))])
      .toEqual([[true, "In the water some years"], [true, "In the water some years"], [true, "Coming in from the sea"], [true, "In the water Sep 13–17"]]);
  });

  it("(T1868) a run DFO no longer finds: no mark, and no line without months for a screen reader", () => {
    const f = runsTable(sheet([["Sockeye — late", "SK", "spawn", "Most years Sep 10 – Oct 1", "0".repeat(73), "Railroad Creek"]]))!.fish[0]!;
    expect([f.label, f.lanes.map((l) => l.spans)]).toEqual(["Sockeye salmon. Not in the water Sep 13–17.", [[]]]);
  });

  it("the month cells say which seasons are in the water each month", () => {
    const st = runsTable(sheet(ENGLISHMAN))!.fish[0]!;
    expect(st.months.map((c) => `${c.letter}${c.seasons.length ? c.seasons.join("+") : "-"}`).join(" "))
      .toBe("Jwinter Fwinter Mwinter A- M- J- J- A- S- O- Nwinter Dwinter");
  });

  it("a fish's lane: its bars (a run over New Year is two), the day's line, how, dates once each, DFO counts as the rows have them", () => {
    const t = runsTable(sheet(ENGLISHMAN, [7]))!;
    const co = t.fish[2]!.lanes[0]!;
    expect([co.season, co.token, co.spans, co.now]).toEqual(["fall", "color.ui.run-season.fall", [[0, 1], [43, 73]], true]);
    expect(co.how).toEqual(["Coming in from the sea, or counted here", "Passing through"]);
    expect([...co.dates, "/", ...co.seen]).toEqual(["Enters fresh water Aug 14 – Nov 19, peak Nov 17", "/", "Most years Sep 30 – Jan 1, some years from Sep 8. Peak Nov 15"]);
    const pk = t.fish[4]!.lanes[0]!;
    expect([...pk.dates, "/", ...pk.seen]).toEqual(["Enters fresh water Sep 6 – Oct 22, peak Sep 29", "/", "Most years Sep 13 – Oct 15, some years from Aug 29 to Oct 27. Peak Sep 28",
                              "Most years Sep 1 – Oct 15, some years to Oct 27. Peak Sep 26"]);
    const ch = t.fish[1]!.lanes[0]!;
    expect(ch.runs.map((r) => [r.population, r.survey, r.counts?.series[0]?.latest ?? null])).toEqual([
      ["East Vancouver Island-Qualicum and Puntledge (Fall x-1)", null, null],
      ["Englishman River", "These dates come from 25 survey years, 1960–2002.", "Latest count 313 (2025)"]]);
    expect(t.day).toEqual({ pentad: 51, words: "Sep 13–17", x: 51 / 73, month: 8, inMonth: 2 / 6 });
    expect([t.title, t.caption, t.riverEntry, t.credit]).toEqual(["Fish runs here",
      "Tap a fish to see its runs. A run shows dates, spawning or passing, and DFO counts.", "Pacific Salmon Foundation (PSF) dates are when fish enter fresh water.",
      "Run timing: test credit"]);
    expect(t.monthLetters.join("")).toBe("JFMAMJJASOND");
  });

  it("Fraser at Hope: several seasons per fish in the key's order; an unlabelled run with several seasons is its own lane", () => {
    const t = runsTable(sheet(FRASER))!;
    expect(t.fish.map((f) => [f.name, f.lanes.map((l) => l.name).join(", ")])).toEqual([
      ["Steelhead", "Summer, Winter"],
      ["Chinook salmon", "Spring, Summer, Fall, Other"],
      ["Coho salmon", "Run"],
      ["Sockeye salmon", "Early, Early summer, Summer, Late, Other"],
    ]);
    expect(t.key.map((k) => k.words)).toEqual(["early", "spring", "early summer", "summer", "fall", "late", "winter", "run"]);
    const sk = t.fish[3]!;
    expect(sk.months.slice(5, 9).map((c) => c.seasons)).toEqual([
      ["early", "other"], ["early", "early summer", "summer", "other"], ["early summer", "summer", "late", "other"],
      ["summer", "late"]]);
    expect(sk.label).toBe("Sockeye salmon. Coming in from the sea. Early: Jun–Jul; Early summer: Jul–Aug; Summer: Jul–Sep; Late: Aug–Sep; Other: Jun–Aug.");
    expect(t.fish[2]!.label).toBe("Coho salmon. Coming in from the sea. Run: Sep–Oct.");
  });

  it("no run here: no table", () => {
    expect(runsTable(sheet([]))).toBeNull();
  });
});
