import { describe, expect, it } from "vitest";
import { cutLine, isWhole, kmText, moveRing, pointAtKm, riverLine, snapKm, stepRing, stretchDraw, stretchKm, stretchLines,
         stretchPart, stretchStep, stretchWords, type RiverLine } from "./corridorStretch";
import type { LonLat } from "./corridors";

// a made-up river running east along 49° N: 0.01° of longitude there is about 0.73 km
const KM = 0.01 / 0.7303;
const at = (km: number): LonLat => [-123 + km * KM, 49];
const run = (a: number, b: number, step = 1): LonLat[] => {
  const out: LonLat[] = [];
  for (let k = a; a < b ? k <= b : k >= b; k += a < b ? step : -step) out.push(at(k));
  return out;
};

describe("(T1411 pick A) the river as one line, mouth first", () => {
  // the stem cut by tile edges into pieces, found out of order and some reversed, and a side channel beside km 5-7
  const side: LonLat[] = [at(5), [at(6)[0], 49.004], at(7)];
  const pieces = [run(10, 20), run(4, 0), side, run(4, 10)];

  it("joins the pieces into the longest run, the side channel kept beside it", () => {
    const r = riverLine(pieces, at(0))!;
    expect(r.km).toBeCloseTo(20, 1);
    expect(r.pts[0]).toEqual(at(0));
    expect(r.pts[r.pts.length - 1]).toEqual(at(20));
    expect(r.rest).toHaveLength(1);
    expect(r.rest[0]!.at).toBeCloseTo(6, 1);
    expect(r.all).toBe(pieces);
  });

  it("km 0 is the end nearer the mouth", () => {
    const r = riverLine(pieces, at(21))!;
    expect(r.pts[0]).toEqual(at(20));
    expect(snapKm(r, at(15))).toBeCloseTo(5, 1);
  });

  it("a gap in the tiles is bridged straight, never a river cut in two", () => {
    const r = riverLine([run(0, 9), run(10, 20)], at(0))!;
    expect(r.km).toBeCloseTo(20, 1);
  });

  it("no line: none", () => {
    expect(riverLine([], null)).toBeNull();
    expect(riverLine([[at(1)]], null)).toBeNull();
  });
});

describe("(T1411 pick A) a ring on the river", () => {
  const r = riverLine([run(0, 20)], at(0))!;

  it("snaps to the river's nearest point, wherever the finger is beside it", () => {
    expect(snapKm(r, [at(7.5)[0], 49.01])).toBeCloseTo(7.5, 1);
    expect(snapKm(r, at(-3))).toBe(0);
    expect(snapKm(r, at(25))).toBeCloseTo(20, 1);
    expect(pointAtKm(r, 7.5)[0]).toBeCloseTo(at(7.5)[0], 4);   // within 10 m
  });

  it("holds to whole km (tenths under 10 km); within half a step of the top it is the top", () => {
    expect([stretchStep(39.3), stretchStep(3.8)]).toEqual([1, 0.1]);
    expect([stretchKm(7.4, 39.3), stretchKm(7.6, 39.3), stretchKm(38.9, 39.3), stretchKm(-1, 39.3), stretchKm(2.34, 3.8)])
      .toEqual([7, 8, 39.3, 0, 2.3]);
  });

  it("the two rings never cross: each stops a step from the other", () => {
    expect(moveRing([0, 39.3], 0, 12.2, 39.3)).toEqual([12, 39.3]);
    expect(moveRing([12, 20], 0, 30, 39.3)).toEqual([19, 20]);
    expect(moveRing([12, 20], 1, 3, 39.3)).toEqual([12, 13]);
    expect(moveRing([12, 20], 1, 50, 39.3)).toEqual([12, 39.3]);
  });

  it("a screen reader steps a ring a step at a time, off the top too", () => {
    expect(stepRing([0, 39.3], 1, -1, 39.3)).toEqual([0, 38]);
    expect(stepRing([0, 38], 1, 1, 39.3)).toEqual([0, 39.3]);
    expect(stepRing([0, 39.3], 0, 1, 39.3)).toEqual([1, 39.3]);
    expect(stepRing([0, 39.3], 0, -1, 39.3)).toEqual([0, 39.3]);
    expect(stepRing([1.2, 3.8], 0, 1, 3.8)).toEqual([1.3, 3.8]);
  });
});

describe("(T1411 pick A) the cut: what is saved is the river cut at the km, never whole parts", () => {
  const side: LonLat[] = [at(5), [at(6)[0], 49.004], at(7)];
  const r: RiverLine = riverLine([run(0, 20), side], at(0))!;

  it("cuts the stem at both km, between its points", () => {
    const c = cutLine(r, 2.5, 4.5);
    expect(c.map((p) => p[0])).toEqual([at(2.5)[0], at(3)[0], at(4)[0], at(4.5)[0]].map((x) => expect.closeTo(x, 4)));
  });

  it("a stretch is the stem cut and the side channels beside it; the whole river is every line, as before", () => {
    expect(stretchLines(r, [2, 4])).toHaveLength(1);
    expect(stretchLines(r, [4, 8])).toEqual([cutLine(r, 4, 8), side]);
    expect(stretchLines(r, [0, r.km])).toEqual([...r.all]);
    expect(isWhole([0, r.km], r.km)).toBe(true);
  });

  it("names the part for its saved row", () => {
    expect([stretchPart([0, 20], 20), stretchPart([0, 8], 20), stretchPart([8, 20], 20), stretchPart([3, 8], 20)])
      .toEqual(["whole", "lowest", "highest", "middle"]);
  });

  it("draws the stretch, the river outside it in two, and the rings at its ends", () => {
    const d = stretchDraw(r, [4, 8]);
    expect([d.outside.length, d.rings[0][0], d.rings[1][0]])
      .toEqual([2, expect.closeTo(at(4)[0], 4), expect.closeTo(at(8)[0], 4)]);
    expect(stretchDraw(r, [0, r.km]).outside).toEqual([]);
  });
});

describe("(T1411 pick A) the words, whole", () => {
  it("from x km to y km, n km of N km, the rings named", () => {
    expect(stretchWords([8, 21], 39.3, "river")).toEqual({
      range: "From 8 km to 21 km", length: "13 km of 39 km", hint: "Drag the two rings along the river on the map.",
      rings: ["Start of the part, 8 km from the mouth", "End of the part, 21 km from the mouth"] });
    expect(stretchWords([0, 39.3], 39.3, "river").range).toBe("Whole river: 0 km to 39 km");
    expect(stretchWords([0, 3.84], 3.84, "creek")).toMatchObject({ range: "Whole creek: 0 km to 3.8 km", length: "3.8 km of 3.8 km" });
    expect([kmText(12.6, 40), kmText(2.25, 4)]).toEqual(["13", "2.3"]);
  });
});
