/**
 * (T1332 stage C, R3) The sea-run reach: its tile and sentences (whole strings, AGENTS 33), the main stem measured from
 * the mouth, and what the map draws — whole sections by id, the sections a limit cuts as pieces. The stems are literals
 * built here: the Englishman River's main-stem measures as the 0.10.0 release holds them (`lines` + `part_section.m`),
 * with this test's own section numbers.
 */
import { describe, expect, it } from "vitest";
import { mainStem, reachDraw, reachTile, reachWords, runsDoubt, SNAP_M, stemPoint, type StemSection } from "./infoReach";
import type { ReachRow } from "./waterFacts.generated";

const reach = (o: Partial<ReachRow>): ReachRow => ({ salmon: null, salmon_km: null, salmon_dam_below: null, steelhead: null,
                                                      steelhead_km: null, steelhead_dam_below: null, ...o });
const ENGLISHMAN = reach({ salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6,
                           steelhead_dam_below: false });

/** Englishman River's line sections: six on its main stem (a gap at 39.2 km is a polygon of the river), two side lines. */
const MAIN = 354153615;
const ENGLISHMAN_LINES: StemSection[] = [
  { sid: 11, blk: MAIN, from: 0, to: 1334, length: 1335 },
  { sid: 12, blk: MAIN, from: 1334, to: 4306, length: 2971 },
  { sid: 13, blk: MAIN, from: 4306, to: 15599, length: 11289 },
  { sid: 14, blk: MAIN, from: 15599, to: 15699, length: 100 },
  { sid: 15, blk: MAIN, from: 15699, to: 39231, length: 23502 },
  { sid: 16, blk: MAIN, from: 39377, to: 39895, length: 518 },
  { sid: 21, blk: 354088140, from: 0, to: 537, length: 538 },
  { sid: 22, blk: 354088758, from: 0, to: null, length: 814 },
];

describe("the sea-run tile (R3)", () => {
  const t = (r: ReachRow, noun = "river") => { const x = reachTile(r, noun)!; return [x.question, x.answer, x.sub, x.modelled]; };

  it("two lower limits: the farther answers, the nearer under it", () => {
    expect(t(ENGLISHMAN)).toEqual(["Steelhead go up", "Up to 33.6 km", "salmon up to 16.1 km", true]);
    expect(reachTile(ENGLISHMAN, "river")!.label).toBe("Steelhead go up. Up to 33.6 km. Salmon up to 16.1 km. Estimate.");
  });

  it("whole, none, the same for both, one fish unanswered, a limit off the main stem", () => {
    expect(t(reach({ salmon: "whole", steelhead: "whole" }), "creek")).toEqual(["Salmon go up", "Whole creek", "salmon and steelhead", true]);
    expect(t(reach({ salmon: "lower", salmon_km: 2.6, steelhead: "whole" }))).toEqual(["Steelhead go up", "Whole river", "salmon up to 2.6 km", true]);
    expect(t(reach({ salmon: "none", steelhead: "lower", steelhead_km: 2.8 }))).toEqual(["Steelhead go up", "Up to 2.8 km", "salmon cannot swim up", true]);
    expect(t(reach({ salmon: "none", steelhead: "none" }))).toEqual(["Salmon go up", "Cannot swim up", "salmon and steelhead", true]);
    expect(t(reach({ steelhead: "lower", steelhead_km: 1375.2 }))).toEqual(["Steelhead go up", "Up to 1,375.2 km", "steelhead (no estimate for salmon)", true]);
    expect(t(reach({ salmon: "whole" }))).toEqual(["Salmon go up", "Whole river", "salmon (no estimate for steelhead)", true]);
    expect(t(reach({ salmon: "lower", salmon_km: null, steelhead: "whole" }))).toEqual(["Steelhead go up", "Whole river", "salmon reach only the lower part", true]);
    // (T1688) falls at the mouth: never "Up to 0 km", the fish cannot swim up (owner 2026-12-22)
    expect(t(reach({ salmon: "lower", salmon_km: 0, steelhead: "lower", steelhead_km: 0 }))).toEqual(["Salmon go up", "Cannot swim up", "salmon and steelhead", true]);
    expect(t(reach({ salmon: "lower", salmon_km: 0, steelhead: "lower", steelhead_km: 2.8 }))).toEqual(["Steelhead go up", "Up to 2.8 km", "salmon cannot swim up", true]);
    expect(t(reach({ salmon: "lower", salmon_km: 0, steelhead: "none" }))).toEqual(["Salmon go up", "Cannot swim up", "salmon and steelhead", true]);
    expect(reachWords(reach({ salmon: "lower", salmon_km: 0, steelhead: "lower", steelhead_km: 0.1 }), "river")!.rows)
      .toEqual([{ fish: "Salmon", value: "Cannot swim up" }, { fish: "Steelhead", value: "Up to 0.1 km" }]);
    expect(reachTile(reach({}), "river")).toBeNull();
    expect(reachTile(null, "river")).toBeNull();
  });
});

describe("the reach as a small table (owner 2026-11-30 \"B\", plain English)", () => {
  it("a row per answered fish, salmon first; the dam said in short sentences when one stands below; the note always", () => {
    const NOTE = "The app's fish map comes from known barriers. The fish map is not a count of fish.";
    expect(reachWords(ENGLISHMAN, "river")).toEqual({ title: "How far fish can swim up",
      rows: [{ fish: "Salmon", value: "Up to 16.1 km" }, { fish: "Steelhead", value: "Up to 33.6 km" }], dam: null, note: NOTE });
    expect(reachWords(reach({ salmon: "whole", salmon_dam_below: true, steelhead: "none" }), "creek")).toEqual({ title: "How far fish can swim up",
      rows: [{ fish: "Salmon", value: "The whole creek" }, { fish: "Steelhead", value: "Cannot swim up" }],
      dam: "There is a dam on this creek. Fish may not get past the dam. The app's fish map does not include dams.", note: NOTE });
    expect(reachWords(reach({ steelhead: "lower", steelhead_km: null }), "river")!.rows)
      .toEqual([{ fish: "Steelhead", value: "Only the lower part" }]);
    expect(reachWords(null, "river")).toBeNull();
  });
});

describe("the main stem", () => {
  it("the key carrying the most length, measured from the water's lowest measure on it, mouth first", () => {
    const s = mainStem(ENGLISHMAN_LINES)!;
    expect(s.blk).toBe(MAIN);
    expect(s.spans.map((x) => [x.sid, x.lo, x.hi])).toEqual([
      [11, 0, 1334], [12, 1334, 4306], [13, 4306, 15599], [14, 15599, 15699], [15, 15699, 39231], [16, 39377, 39895]]);
    expect(s.off).toEqual([21, 22]);
  });

  it("(T1363) the water's own polygons (no line: a canal, a wide reach) go after the side lines, never on the stem", () => {
    const s = mainStem(ENGLISHMAN_LINES, [31])!;
    expect(s.spans).toEqual(mainStem(ENGLISHMAN_LINES)!.spans);
    expect([s.off, s.polys]).toEqual([[21, 22], [31]]);
    expect(mainStem(ENGLISHMAN_LINES)!.polys).toEqual([]);
    expect(mainStem([], [31])).toBeNull();                       // a polygon alone measures no stem
  });

  it("a water whose mouth is part-way up its line measures from there; an open section ends at its length", () => {
    const s = mainStem([{ sid: 3, blk: 7, from: 2500, to: null, length: 7300 }])!;
    expect(s.spans).toEqual([{ sid: 3, lo: 0, hi: 7300 }]);
  });

  it("a main-stem section with no known end: not measured (null), never guessed; no section: null", () => {
    expect(mainStem([{ sid: 3, blk: 7, from: 0, to: 900, length: 900 }, { sid: 4, blk: 7, from: 900, to: null, length: null }])).toBeNull();
    expect(mainStem([])).toBeNull();
  });

  it("a km becomes a section and a fraction; within 50 m of an end it is that end; in a gap or past the top, none", () => {
    const s = mainStem(ENGLISHMAN_LINES)!;
    expect(SNAP_M).toBe(50);
    expect(stemPoint(s, 2.8)).toEqual({ sid: 12, f: (2800 - 1334) / 2972 });
    expect(stemPoint(s, 15.7)).toEqual({ sid: 15, f: 0 });       // 1 m above section 15's start
    expect(stemPoint(s, 4.3)).toEqual({ sid: 12, f: 1 });        // 6 m below 12's top: 12 ends there (it comes first)
    expect(stemPoint(s, 39.3)).toBeNull();                       // the polygon between 39,231 m and 39,377 m
    expect(stemPoint(s, 39.2)).toEqual({ sid: 15, f: 1 });
    expect(stemPoint(s, 40.1)).toBeNull();
    expect(stemPoint(s, 0)).toEqual({ sid: 11, f: 0 });
  });
});

describe("drawing the reach (R3)", () => {
  it("Englishman: four sections dark whole; the long section both limits fall in is cut into a dark and a light piece", () => {
    const d = reachDraw(ENGLISHMAN, mainStem(ENGLISHMAN_LINES)!)!;
    expect(d.dark).toEqual([11, 12, 13, 14]);
    expect(d.light).toEqual([]);
    expect(d.pieces.map((p) => [p.sid, p.shade, Number(p.from.toFixed(4)), Number(p.to.toFixed(4))])).toEqual([
      [15, "dark", 0, 0.017], [15, "light", 0.017, 0.7607]]);
    expect(d.legend).toEqual([{ shade: "dark", words: "salmon and steelhead" }, { shade: "light", words: "steelhead only" }]);
  });

  it("a limit within 50 m of a section end snaps to it: whole sections, no sliver", () => {
    const d = reachDraw(reach({ salmon: "lower", salmon_km: 15.6, steelhead: "lower", steelhead_km: 39.2 }), mainStem(ENGLISHMAN_LINES)!)!;
    expect([d.dark, d.light, d.pieces]).toEqual([[11, 12, 13], [14, 15], []]);
  });

  it("a stream of one section: the reach is a piece of it (a tile filter alone could not draw it)", () => {
    const stem = mainStem([{ sid: 5, blk: 9, from: 0, to: null, length: 7300 }])!;
    const d = reachDraw(reach({ salmon: "lower", salmon_km: 2.6, steelhead: "lower", steelhead_km: 2.8 }), stem)!;
    expect([d.dark, d.light]).toEqual([[], []]);
    expect(d.pieces.map((p) => [p.shade, Number(p.from.toFixed(4)), Number(p.to.toFixed(4))]))
      .toEqual([["dark", 0, 0.3562], ["light", 0.3562, 0.3836]]);
  });

  it("whole for both: every section dark, side lines too; steelhead whole past salmon: the side lines light", () => {
    const stem = mainStem(ENGLISHMAN_LINES)!;
    const both = reachDraw(reach({ salmon: "whole", steelhead: "whole" }), stem)!;
    expect([both.dark, both.light, both.pieces, both.legend]).toEqual(
      [[11, 12, 13, 14, 15, 16, 21, 22], [], [], [{ shade: "dark", words: "salmon and steelhead" }]]);
    const st = reachDraw(reach({ salmon: "lower", salmon_km: 4.306, steelhead: "whole" }), stem)!;
    expect([st.dark, st.light]).toEqual([[11, 12], [13, 14, 15, 16, 21, 22]]);
  });

  it("(T1363, Vedder Canal) the water's own polygon is lit only when every answer is whole; else unlit (no measure to place it)", () => {
    // the Vedder River's measures as the 0.11.0 release holds them (this test's own section numbers): its own blue line
    // 0-79 m and 4,738-12,950 m, a side line, and the canal (a manmade waterbody on the river's line, 79-4,738 m) as a
    // polygon section with no line
    const stem = mainStem([{ sid: 1, blk: 356363467, from: 0, to: 79, length: 80 },
                           { sid: 2, blk: 356363467, from: 4738, to: 12723, length: 7968 },
                           { sid: 3, blk: 356363467, from: 12723, to: 12950, length: 226 },
                           { sid: 4, blk: 355999181, from: 0, to: null, length: 276 }], [9])!;
    const whole = reachDraw(reach({ salmon: "whole", steelhead: "whole" }), stem)!;
    expect([whole.dark, whole.light, whole.pieces]).toEqual([[1, 2, 3, 4, 9], [], []]);
    expect(reachDraw(reach({ steelhead: "whole" }), stem)!.dark).toEqual([1, 2, 3, 4, 9]);   // one fish, whole
    // salmon to 6 km reach the canal (79-4,738 m) too, but the app cannot place it: never the light "steelhead only" shade
    const mixed = reachDraw(reach({ salmon: "lower", salmon_km: 6, steelhead: "whole" }), stem)!;
    expect([mixed.dark, mixed.light]).toEqual([[1], [3, 4]]);
    const lower = reachDraw(reach({ salmon: "lower", salmon_km: 6, steelhead: "lower", steelhead_km: 12.9 }), stem)!;
    expect([...lower.dark, ...lower.light, ...lower.pieces.map((p) => p.sid)]).not.toContain(9);
  });

  it("one fish answered: its reach dark, named alone; salmon none: all light, steelhead only", () => {
    const stem = mainStem(ENGLISHMAN_LINES)!;
    expect(reachDraw(reach({ steelhead: "lower", steelhead_km: 4.306 }), stem)!.legend).toEqual([{ shade: "dark", words: "steelhead" }]);
    const none = reachDraw(reach({ salmon: "none", steelhead: "lower", steelhead_km: 4.306 }), stem)!;
    expect([none.dark, none.light, none.legend]).toEqual([[], [11, 12], [{ shade: "light", words: "steelhead only" }]]);
  });

  it("nothing to draw: no answer, both none, a lower limit with no km", () => {
    const stem = mainStem(ENGLISHMAN_LINES)!;
    expect(reachDraw(reach({}), stem)).toBeNull();
    expect(reachDraw(reach({ salmon: "none", steelhead: "none" }), stem)).toBeNull();
    expect(reachDraw(reach({ salmon: "lower", salmon_km: null, steelhead: "whole" }), stem)).toBeNull();
  });
});

describe("the runs the fish map speaks against (T1849)", () => {
  const fish = (...codes: (string | null)[]) => codes.map((code) => ({ code }));
  const NONE = reach({ salmon: "none", steelhead: "none" });

  it("both, one alone, in the water's own noun", () => {
    expect(runsDoubt(NONE, fish("CO", "ST"), "creek")).toEqual({
      brief: "Not sure: salmon and steelhead may not get up this creek.",
      why: "The app's fish map says that salmon and steelhead cannot swim up this creek. The runs below can be for a bigger area, or from old counts." });
    expect(runsDoubt(NONE, fish("ST"), "river")!.brief).toBe("Not sure: steelhead may not get up this river.");
    expect(runsDoubt(reach({ salmon: "none", steelhead: "whole" }), fish("CH", "ST"), "creek")!.brief).toBe("Not sure: salmon may not get up this creek.");
  });

  it("no doubt: a fish that gets up, a fish with no run here, no answer, no runs", () => {
    expect(runsDoubt(reach({ salmon: "none", steelhead: "whole" }), fish("ST"), "creek")).toBeNull();
    expect(runsDoubt(ENGLISHMAN, fish("CO", "ST"), "river")).toBeNull();
    expect(runsDoubt(reach({}), fish("CO"), "river")).toBeNull();
    expect(runsDoubt(null, fish("CO"), "river")).toBeNull();
    expect(runsDoubt(NONE, fish(null), "creek")).toBeNull();
    expect(runsDoubt(NONE, [], "creek")).toBeNull();
  });
});
