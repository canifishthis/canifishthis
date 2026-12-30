import { describe, expect, it } from "vitest";
import { cutLines, isWhole, kmText, moveRing, pointAtKm, riverLine, snapKm, startStretch, stepRing, stretchDraw, stretchParts, stretchKm, stretchLines,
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
    // (review 3) no mouth handed in: km 0 is one end, said so (the words then never say "from the mouth")
    expect([r.fromMouth, riverLine(pieces, null)!.fromMouth]).toEqual([true, false]);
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

  it("(review 5) a dragged ring follows the river round a tight bend, never jumps across it", () => {
    // a hairpin: east 10 km along 49° N, back west 10 km 300 m north of it
    const N = 49.0027;
    const hairpin = riverLine([[...run(0, 10), ...run(10, 0).map(([x]) => [x, N] as LonLat)]], at(0))!;
    const finger: LonLat = [at(4)[0], N - 0.0005];   // nearer the far side of the bend (km 16) than this side (km 4)
    expect(snapKm(hairpin, finger)).toBeCloseTo(16, 0);          // the whole river looked at: across the bend
    expect(snapKm(hairpin, finger, 4.5)).toBeCloseTo(4, 0);      // from the ring's km: this side
    // (T1579) a finger far along a straight river is followed in one move (the window reaches twice its distance)
    expect(snapKm(r, at(15), 5)).toBeCloseTo(15, 1);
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

  it("(review 4) under the top the lower ring stops on a whole km, so the km it shows is the km it cuts at", () => {
    expect(moveRing([0, 39.37], 0, 39, 39.37)).toEqual([38, 39.37]);
    expect(moveRing([0, 3.84], 0, 3.84, 3.84)).toEqual([3.7, 3.84]);
  });

  it("(owner 2026-12-06) \"Choose another part\" opens on the part saved, held to the river as read now; a whole one opens whole", () => {
    const s = (saved: { from: number; to: number; total: number } | null) => startStretch(r, saved);
    expect([s({ from: 4, to: 12, total: 20 }), s({ from: 4, to: 25, total: 25 }), s({ from: 30, to: 40, total: 40 }), s(null)])
      .toEqual([[4, 12], [4, r.km], [0, r.km], [0, r.km]]);
  });

  it("(review 8) a river shorter than one step: the rings stay at its two ends", () => {
    expect(moveRing([0, 0.06], 0, 0.05, 0.06)).toEqual([0, 0.06]);
    expect(moveRing([0, 0.06], 1, 0, 0.06)).toEqual([0, 0.06]);
    expect(stepRing([0, 0.06], 0, 1, 0.06)).toEqual([0, 0.06]);
    expect(stepRing([0, 0.06], 1, -1, 0.06)).toEqual([0, 0.06]);
    expect(stretchWords([0, 0.06], 0.06, "creek")).toMatchObject({ range: "Whole creek: 0 km to 0.1 km", length: "0.1 km of 0.1 km" });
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
    const c = cutLines(r, 2.5, 4.5);
    expect(c).toHaveLength(1);
    expect(c[0]!.map((p) => p[0])).toEqual([at(2.5)[0], at(3)[0], at(4)[0], at(4.5)[0]].map((x) => expect.closeTo(x, 4)));
  });

  it("a stretch is the stem cut and the side channels beside it; the whole river is every line, as before", () => {
    expect(stretchLines(r, [2, 4])).toHaveLength(1);
    expect(stretchLines(r, [4, 8])).toEqual([...cutLines(r, 4, 8), side]);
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

  it("(T2158) a lake the river runs through adds no km, and nothing is saved or drawn along it", () => {
    // 5 km of river, a lake 30 km long, 10 km of river; handed in from the top too
    for (const lines of [[run(0, 5), run(35, 45)], [run(35, 45), run(0, 5)]]) {
      const l = riverLine(lines, at(0))!;
      expect([l.km, l.gaps.length]).toEqual([expect.closeTo(15, 1), 1]);
      expect(cutLines(l, 3, 8).map((c) => [c[0]![0], c.at(-1)![0]])).toEqual([[expect.closeTo(at(3)[0], 3), expect.closeTo(at(5)[0], 3)],
                                                                             [expect.closeTo(at(35)[0], 3), expect.closeTo(at(38)[0], 3)]]);
      expect(cutLines(l, 6, 8)).toHaveLength(1);
      expect(cutLines(l, 1, 4)).toHaveLength(1);
      expect([stretchDraw(l, [3, 8]).inside.length, stretchDraw(l, [3, 8]).outside.length]).toEqual([2, 2]);
    }
    // the mouth at the other end: the lake is still where it was
    expect(cutLines(riverLine([run(0, 5), run(35, 45)], at(45))!, 9, 11)).toHaveLength(2);
  });

  it("(T2158) no mouth placed on a river of several parts: km 0 is the lowest part's end, also where that part is most of the river", () => {
    // the lowest part is 40 km of the 50, handed in from its top; its middle is nearer the top end
    for (const lines of [[run(10, 50), run(0, 10)], [[...run(10, 50)].reverse(), [...run(0, 10)].reverse()]]) {
      const l = riverLine(lines, null, [0, 1])!;
      expect([l.pts[0]![0], l.fromMouth]).toEqual([expect.closeTo(at(50)[0], 4), false]);
      expect([stretchParts(l, [0, 30]), stretchParts(l, [0, 40.4]), stretchParts(l, [38, 45]), stretchParts(l, [41, 50])]).toEqual([[0], [0], [0, 1], [1]]);
    }
  });

  it("(T2158, review 2) a part of side channels only does not say which end is the lower one (Burman, Bedwell: theirs lie at the sea)", () => {
    // part 0: the river from its mouth, its longest piece the lower one; part 1: channels beside its lowest km
    const channel = run(1, 4).map(([x, y], i, all) => [x, i && i < all.length - 1 ? y + 0.004 : y] as LonLat);
    for (const river of [[run(0, 25), run(25, 40)], [[...run(25, 40)].reverse(), [...run(0, 25)].reverse()]])
      expect(riverLine([...river, channel], null, [0, 0, 1], new Set([1]))!.pts[0]![0]).toBeCloseTo(at(0)[0], 4);
    // between parts that do have an order the channels do not vote
    expect(riverLine([run(0, 10), run(10, 20), channel], null, [0, 1, 2], new Set([2]))!.pts[0]![0]).toBeCloseTo(at(0)[0], 4);
  });

  it("(T2158) across a lake the next part in order follows, not the nearest piece (the Columbia: its headwaters lie nearer Castlegar than Revelstoke does)", () => {
    // part 0 ends at 10 km; part 1 begins 60 km off to the north-east, part 2 comes back to 5 km from part 0's end
    const north = (km: number, up: number): LonLat => [at(km)[0], 49 + up / 110.54];
    const p1 = Array.from({ length: 21 }, (_, k) => north(40 + k, 60)), p2 = Array.from({ length: 51 }, (_, k) => north(60 - k * 0.86, 60 - k));
    const l = riverLine([run(0, 10), p1, p2], at(0), [0, 1, 2])!;
    expect(l.gaps).toHaveLength(1);
    expect([1, 11, 28, 40, 90].map((km) => stretchParts(l, [km, km + 1.5])[0])).toEqual([0, 1, 1, 2, 2]);
  });

  it("(T2158) a part with side channels alone is of the stretch that has them", () => {
    const l = riverLine([run(0, 20), [at(5), [at(6)[0], 49.004], at(7)]], at(0), [0, 1])!;
    expect([stretchParts(l, [3, 9]), stretchParts(l, [9, 15])]).toEqual([[0, 1], [0]]);
  });

  it("(T2158) a side channel's km is the stem's point nearest it, on a long river too", () => {
    const wavy = (from: number, to: number, off: number): LonLat[] => Array.from({ length: (to - from) * 10 + 1 }, (_, k) => [at(from + k / 10)[0], 49 + off + (k % 7) * 0.0002]);
    const l = riverLine([wavy(0, 60, 0), wavy(20, 22, 0.003), wavy(41, 42, -0.004)], at(0))!;
    expect(l.rest.map((x) => x.at)).toEqual(l.rest.map((x) => snapKm(l, x.line[Math.floor(x.line.length / 2)]!)));
    expect(l.rest).toHaveLength(2);
  });
});

describe("(T1411 pick A) the words, whole", () => {
  it("from x km to y km, n km of N km, the rings named", () => {
    expect(stretchWords([8, 21], 39.3, "river")).toEqual({
      range: "From 8 km to 21 km", length: "13 km of 39 km", hint: "Slide the two ends to save less. You can also drag the rings on the map.",
      rings: ["Start of the part", "End of the part"], values: ["8 km from the mouth", "21 km from the mouth"] });
    expect(stretchWords([8, 21], 39.3, "river", false).values).toEqual(["8 km", "21 km"]);
    expect(stretchWords([0, 39.3], 39.3, "river").range).toBe("Whole river: 0 km to 39 km");
    expect(stretchWords([0, 3.84], 3.84, "creek")).toMatchObject({ range: "Whole creek: 0 km to 3.8 km", length: "3.8 km of 3.8 km" });
    expect([kmText(12.6, 40), kmText(2.25, 4)]).toEqual(["13", "2.3"]);
  });
});
