/** (jasij 2027-01-02 "B: tiles", "2: small") The Facts tiles' short answers and the map card's months: every word a finished string (AGENTS 33). */
import { describe, expect, it } from "vitest";
import { depthEnd, FACTS_CARD_WORDS, midPentad, monthOfPentad, quickAnswer, quickCell, riverLine, riverStops, runYear, runsAnswer } from "./factsCards";
import type { RunsTable } from "./infoRuns";
import type { StreamMapView } from "./infoMap";
import { MONTH_PENTADS, runSpeciesName } from "./runTiming";
import type { WaterFactsOf } from "./waterFacts";

/** a runs table with each fish's months ("J" is 0) and whether it comes in on the day shown */
const table = (month: number, fish: readonly (readonly [name: string, code: string, months: readonly number[], now: boolean])[]) => ({
  monthLetters: [..."JFMAMJJASOND"], day: { month },
  fish: fish.map(([name, code, on, now]) => ({ name, code, now, nowWords: now ? "Coming in from the sea" : "Not coming in from the sea", months: Array.from({ length: 12 }, (_, m) => ({ seasons: on.includes(m) ? ["run"] : [] })) })),
}) as unknown as RunsTable;

it("the words", () => {
  const { all, allKinds, areasWith, kindsNow, someYears, from, mostIn, ...plain } = FACTS_CARD_WORDS;
  expect(plain).toEqual({
    labels: { deep: "Deepest", year: "Charted", big: "Size", long: "Length", clear: "See down to", launch: "Boat launch", road: "Road", camping: "Camping", august: "Water in August", seaRun: "From the sea" },
    runs: "Salmon and steelhead", fish: "Fish here", spawning: "Seen spawning", stocked: "Last stocked", noRuns: "None recorded", mouth: "Mouth", source: "Source", estimate: "an estimate",
    park: "BC Park", parkNear: "Park nearby", back: "Back to Facts", map: "Map", satellite: "Satellite", chart: "Chart", mapLabel: "What the map shows", bigger: "Bigger map", smaller: "Close the map",
    fishOnMap: "Fish on the map", month: "Month", now: "Now", key: "Key", fishPick: "Fish", allFish: "All fish",
  });
  expect([all(10), allKinds(13), areasWith("Steelhead"), areasWith(null), kindsNow(3), from("Jul"), mostIn("March")]).toEqual(["All 10", "All 13 fish", "Areas in B.C. with steelhead", "Areas in B.C. with fish", "3 kinds now", "From Jul", "Most in March"]);
});

describe("which runs are in", () => {
  it("one fish by its name, more as a count, none now as the next month that has one, round the year's end", () => {
    const coho = ["Coho salmon", "CO", [9, 10], false] as const, steel = ["Steelhead", "ST", [0, 1, 11], true] as const;
    expect(runsAnswer(table(0, [coho, steel]))).toEqual({ big: "Steelhead", sub: "Coming in from the sea" });
    expect(runsAnswer(table(0, [["Chum salmon", "CM", [0], true], steel]))).toEqual({ big: "2 kinds now", sub: "Chum, Steelhead" });
    // (T2212) the card's own tag "Some years", for a screen reader
    const t = table(0, [["Chum salmon", "CM", [0], true], steel]);
    expect(FACTS_CARD_WORDS.someYears("Chum")).toBe("Chum (some years)");
    expect(runsAnswer({ ...t, fish: t.fish.map((f) => (f.code === "CM" ? { ...f, entry: false, someYears: true } : f)) }).sub).toBe("Chum (some years), Steelhead");
    expect(runsAnswer(table(6, [coho]))).toEqual({ big: "From Oct", sub: "Coho" });
    // MUTATION: the search stops at December
    expect(runsAnswer(table(11, [["Sockeye salmon", "SK", [2], false]]))).toEqual({ big: "From Mar", sub: "Sockeye" });
  });
  it("nothing recorded says so, and never more", () => {
    expect([runsAnswer(null), runsAnswer(table(3, [])), runsAnswer(table(3, [["Coho salmon", "CO", [], false]]))]).toEqual(Array(3).fill({ big: "None recorded", sub: null }));
  });
});

describe("the river", () => {
  const facts = (reach: object | null, length: number | null = 40) => ({ stream: { length }, reach }) as unknown as WaterFactsOf;
  const LOWER = { salmon: "lower", salmon_km: 10, steelhead: "lower", steelhead_km: 20, salmon_dam_below: false, steelhead_dam_below: false };
  const view = (rows: readonly { n: number; km: number }[] | null) => ({ noun: "river", along: rows && { title: "Along the river", summary: "1 dam · 1 lake", rows } }) as unknown as StreamMapView;
  it("is a line from mouth to source: the farthest fish, the places at their share, from the mouth of the water itself", () => {
    expect(riverLine(facts(LOWER), view([{ n: 1, km: 10 }, { n: 2, km: 41 }]))).toEqual({ whole: false, reach: 0.5, at: [{ n: 1, x: 0.25 }, { n: 2, x: 1 }] });
    expect(riverLine(facts(LOWER), view([{ n: 1, km: 30 }]), 10)!.at).toEqual([{ n: 1, x: 0.5 }]);
    expect(riverLine(facts({ ...LOWER, salmon: "whole" }), view(null))).toEqual({ whole: true, reach: 1, at: [] });
    expect([riverLine(facts(LOWER, null), view(null)), riverLine(null, view(null)), riverLine(facts(null), null)]).toEqual([null, null, null]);
  });
  const stops = (rows: readonly { n: number; km: number }[], words: readonly (readonly [fish: string, value: string])[], reach: object | null = LOWER) => {
    const v = { ...view(rows), words: { rows: words.map(([fish, value]) => ({ fish, value })) } } as unknown as StreamMapView;
    return riverStops(v, riverLine(facts(reach), v));
  };
  const KM = [5, 25, 30, 31, 32, 33, 34].map((km, i) => ({ n: i + 1, km }));
  it("says how far the fish swim, once where it is the same for both, and over which row they stop", () => {
    expect(stops(KM, [["Salmon", "Up to 10 km"], ["Steelhead", "Up to 20 km"]])).toEqual({ reach: ["Salmon: up to 10 km", "Steelhead: up to 20 km"], stop: 1, few: 4 });
    expect(stops(KM, [["Salmon", "Up to 20 km"], ["Steelhead", "Up to 20 km"]]).reach).toEqual(["Salmon and steelhead: up to 20 km"]);
    // only the lower part, how far not known: no bar on the river, the words alone
    expect(stops(KM, [["Salmon", "Only the lower part"]], { ...LOWER, salmon_km: null, steelhead: "none", steelhead_km: null })).toMatchObject({ reach: ["Salmon: only the lower part"], stop: null });
    expect(stops(KM, [], null)).toMatchObject({ reach: [], stop: 0 });
  });
  it("shows a short list whole, and never cuts a long one before the line where the fish stop", () => {
    expect(stops(KM.slice(0, 5), []).few).toBe(5);
    // MUTATION: the cut ignores the stop: the fourth row was the last one shown, the fish stop over the fifth
    expect(stops([1, 2, 3, 4, 25, 30, 35].map((km, i) => ({ n: i + 1, km })), [])).toMatchObject({ stop: 4, few: 6 });
    // (T2212) fish that swim the whole river stop nowhere: no bar, not even at the source
    expect(stops(KM, [], { ...LOWER, steelhead: "whole" })).toMatchObject({ stop: null, few: 4 });
    expect(stops(KM, [], { ...LOWER, steelhead_km: 40 })).toMatchObject({ stop: 7 });
  });
});

describe("the plain figures", () => {
  it("long answers are a word or two on the tile, whole on the page", () => {
    expect([["camping", "In a BC Park with camping"], ["camping", "BC Park 2 km away"], ["camping", "8 sites"], ["road", "Trail or boat"], ["deep", "40 m"]].map(([key, answer]) => quickAnswer({ key: key!, answer: answer! })))
      .toEqual(["BC Park", "Park nearby", "8 sites", "Trail or boat", "40 m"]);
  });
  it("a figure from a model says it is an estimate; a river's size is its length", () => {
    const t = { key: "big", question: "Length", answer: "40 km", sub: "Small river", modelled: true, label: "Length: 40 km" };
    expect(quickCell(t, "stream")).toEqual({ key: "big", label: "Length", answer: "40 km", whole: "40 km", sub: "Small river · an estimate", small: "an estimate", said: "Length: 40 km", link: null });
    expect(quickCell({ ...t, sub: null, modelled: false }, "lake")).toMatchObject({ label: "Size", sub: null, small: null });
    expect(quickCell({ ...t, modelled: false, small: "in B.C." }, "stream")).toMatchObject({ sub: "Small river", small: "in B.C." });
    // (T2212) the way to one recreation site is named as that, never as the lake's road
    const road = (question: string, answer: string) => { const c = quickCell({ key: "road", question, answer, sub: null, modelled: false, label: "" }, "lake"); return [c.label, c.answer]; };
    expect([road("Recreation site", "Trail or boat"), road("Road", "2WD")]).toEqual([["Recreation site", "Trail or boat"], ["Road", "2WD"]]);
  });
  it("the depths end at the deepest line, in the reader's unit", () => {
    expect([depthEnd(19, "metres"), depthEnd(19, "feet")].map((d) => d.words)).toEqual(["15+ m", "49+ ft"]);
    expect(depthEnd(19, "metres").steps).toBe(5);
  });
});

describe("the map card's months", () => {
  const year = (spawn: number[], pass: number[] = []) => Array.from({ length: 73 }, (_, p) => ({ spawn: spawn[monthOfPentad(p)] ?? 0, pass: pass[monthOfPentad(p)] ?? 0 }));
  it("each month is its mean against the busiest one's, not by its number of days", () => {
    const { months, most } = runYear(year([4, 1], [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]));
    expect(most).toBe(0);
    expect(months).toEqual([{ spawn: 1, pass: 0 }, { spawn: 0.25, pass: 0.25 }, ...Array(9).fill({ spawn: 0, pass: 0 }), { spawn: 0, pass: 0.5 }]);
  });
  it("no month is named in a year that is about the same throughout, nor in one with no run", () => {
    expect(runYear(year(Array(12).fill(3))).most).toBeNull();
    expect(runYear(year([10, ...Array(11).fill(9)])).most).toBeNull();
    expect(runYear(year([10, ...Array(11).fill(8)])).most).toBe(0);
    expect(runYear(year([]))).toEqual({ months: Array(12).fill({ spawn: 0, pass: 0 }), most: null });
    expect(runYear([]).most).toBeNull();
  });
  it("a month's middle is in that month, and its first and last steps are too", () => {
    for (let m = 0; m < 12; m++) expect([MONTH_PENTADS[m]!, midPentad(m), (MONTH_PENTADS[m + 1] ?? 73) - 1].map(monthOfPentad)).toEqual([m, m, m]);
  });
});

describe("the species of a fish code", () => {
  it("is the run's name; a code it does not know stays as it is", () => {
    expect(["ST", "CH", "CO", "SK", "PK", "CM", "XX"].map(runSpeciesName)).toEqual(["Steelhead", "Chinook", "Coho", "Sockeye", "Pink", "Chum", "XX"]);
  });
});
