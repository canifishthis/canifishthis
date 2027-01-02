/** (T2172) The insect hatches: the words as finished strings (AGENTS 33), the dates a river's spring gives, and the counts behind the bars. */
import { describe, expect, it } from "vitest";
import DATA from "./hatches.json" with { type: "json" };
import { HATCH_WORDS, hatchBars, hatchBest, hatchCard, hatchesOf, hatchInMonth, hatchLines, hatchList, hatchOnDay, hatchToday, springAir, springOf, springWord, type Hatches } from "./hatches";

const river = (spring: number | null = 6.5, item: string | null = null): Hatches => hatchesOf({ kind: "stream", item, spring })!;
const lake = hatchesOf({ kind: "lake", item: null, spring: null })!;
const of = (h: Hatches, id: string) => h.rows.find((r) => r.id === id)!;
const JUNE_12 = { month: 6, day: 12 }, JAN_1 = { month: 1, day: 1 };

describe("which waters have hatches", () => {
  it("a river and a lake have their own lists; any other water has none", () => {
    expect(river().groups).toEqual(["stonefly", "mayfly", "caddis"]);
    expect(lake.groups).toEqual(["mayfly", "caddis", "midge", "dragon", "boatman"]);
    expect([null, "wetland"].map((kind) => hatchesOf({ kind, item: null, spring: null }))).toEqual([null, null]);
  });
  it("every list's dates are in order and in the year, at any spring", () => {
    for (const h of [lake, ...[-5, 2, 3.5, 4.4, 5, 6.5, 8, 10.7, 14, null].map((t) => river(t))])
      for (const r of h.rows) for (const s of r.spans) {
        expect([...s].sort((a, b) => a - b), r.id).toEqual([...s]);
        expect(s[0] >= 1 && s[3] <= 365 && s.every(Number.isInteger), r.id).toBe(true);
      }
  });
});

describe("a river's spring", () => {
  it("is colder higher up and farther north, and not told outside the table", () => {
    const low = springAir(50, -120, 300)!;
    expect(low).toBeGreaterThan(springAir(50, -120, 1200)!);
    expect(low).toBeGreaterThan(springAir(58, -125, 300)!);
    expect([springAir(40, -120, 300), springAir(50, -100, 300), springAir(50, -120, NaN)]).toEqual([null, null, null]);
  });
  it("reads the table itself at its own places and heights, its corners too", () => {
    const a = DATA.air, last = a.tenths.length - 1, cols = a.tenths[0]!.length / 4;
    expect(springAir(48, -140, 0)).toBeCloseTo(a.tenths[0]![0]! / 10);
    expect(springAir(50, -120, 750)).toBeCloseTo(a.tenths[2]![10 * 4 + 1]! / 10);
    expect(springAir(48 + last, -140 + 2 * (cols - 1), 2500)).toBeCloseTo(a.tenths[last]!.at(-1)! / 10);
    expect(springAir(50, -120, 375)).toBeCloseTo((a.tenths[2]![40]! + a.tenths[2]![41]!) / 20);
    expect(springAir(50, -120, 9000)).toBe(springAir(50, -120, 2500));
  });
  it("between its places it weighs each of the four by how near it is", () => {
    const t = (r: number, c: number) => DATA.air.tenths[r]![c * 4]! / 10;
    expect(springAir(50.25, -119.5, 0)).toBeCloseTo(0.75 * (0.75 * t(2, 10) + 0.25 * t(2, 11)) + 0.25 * (0.75 * t(3, 10) + 0.25 * t(3, 11)));
  });
  it("stands at a river's middle: lower on a long river, and null with no point or height", () => {
    const at = { lat: 50, lon: -120 }, s = { mouth_elev: 300, source_rise: 1000, length: 20 };
    expect(springOf(at, s)).toBeCloseTo(springAir(50, -120, 650)!);
    expect(springOf(at, { ...s, length: 200 })).toBeCloseTo(springAir(50, -120, 500)!);
    expect([springOf(null, s), springOf(at, null), springOf(at, { ...s, mouth_elev: null }), springOf(at, { ...s, source_rise: null })]).toEqual([null, null, null, null]);
  });
  it("has a word, and the page says it", () => {
    expect([4.9, 5, 8.5, 8.7].map(springWord)).toEqual(["cold", "middle", "middle", "warm"]);
    expect([2, 6, 11, null].map((t) => river(t).note)).toEqual([
      "Some dates are for rivers with a cold spring, like this one.", "Some dates are for rivers with a cool spring, like this one.",
      "Some dates are for rivers with a warm spring, like this one.", "Usual dates for B.C. rivers, not checked on this river."]);
    expect(lake.note).toBe("Usual dates, most of them for Interior lakes, not checked on this lake.");
  });
});

describe("the dates follow the spring", () => {
  const best = (t: number, id: string) => hatchBest(of(river(t), id), JAN_1);
  it("a column's own air gives its own dates; between two, dates between them, with no jump", () => {
    expect([3.5, 6.5, 10.7].map((t) => best(t, "salmonfly"))).toEqual(["late May to late June", "late May to late June", "late April to late May"]);
    expect([3.5, 6.5, 10.7].map((t) => best(t, "sally"))).toEqual(["late July to mid August", "early to late July", "mid May to mid July"]);
    expect(best(8.6, "sally")).toBe("early June to late July");
    for (let t = 2; t < 13; t += 0.1) expect(Math.abs(of(river(t), "sally").spans[0]![1] - of(river(t + 0.1), "sally").spans[0]![1])).toBeLessThanOrEqual(3);
  });
  it("October caddis are an autumn insect, earlier where the spring is cool, and have no dates for a cold one", () => {
    expect([6.5, 10.7].map((t) => best(t, "october"))).toEqual(["late August to late September", "mid September to mid October"]);
    expect(river(4.9).rows.some((r) => r.id === "october")).toBe(false);
  });
  it("past the ends the dates stay; an unknown spring takes the middle's; an insect with one list does not move", () => {
    expect(of(river(-4), "sally").spans).toEqual(of(river(3.5), "sally").spans);
    expect(of(river(15), "sally").spans).toEqual(of(river(10.7), "sally").spans);
    expect(of(river(null), "sally").spans).toEqual(of(river(6.5), "sally").spans);
    expect(of(river(2), "golden").spans).toEqual(of(river(12), "golden").spans);
  });
  it("spring grannom have no dates for a cold spring and are not listed there", () => {
    expect([4.9, 5, 5.9, 12].map((t) => river(t).rows.some((r) => r.id === "grannom-spring"))).toEqual([false, true, true, true]);
    expect(of(river(5.2), "grannom-spring").spans).toEqual(of(river(6.5), "grannom-spring").spans);
  });
});

describe("a day and a month", () => {
  const r = river();
  it("some at the edges, best between, nothing outside, the last day included", () => {
    const g = of(r, "golden"), on = (m: number, d: number) => hatchOnDay(g, { month: m, day: d });
    expect([on(5, 9), on(5, 10), on(5, 31), on(6, 1), on(7, 17), on(7, 18), on(8, 13), on(8, 14)]).toEqual([0, 1, 1, 2, 2, 1, 1, 0]);
  });
  it("a time that is only ever 'some' is never the best", () => {
    const c = of(lake, "chironomid");
    expect([hatchOnDay(c, { month: 9, day: 30 }), hatchInMonth(c, 9), hatchInMonth(c, 5), hatchInMonth(c, 10)]).toEqual([1, 1, 2, 0]);
  });
  it("a month counts an insect seen on any of its days, and not one that ended the day before it", () => {
    const g = of(r, "golden");
    expect([4, 5, 6, 7, 8, 9].map((m) => hatchInMonth(g, m))).toEqual([0, 1, 2, 2, 1, 0]);
    expect([7, 8].map((m) => hatchInMonth(of(lake, "damsel"), m))).toEqual([2, 0]);
  });
  it("February 29 is told as the 28th", () => { expect(hatchToday({ month: 2, day: 29 })).toBe(hatchToday({ month: 2, day: 28 })); });
  it("the best time is the one on now or next, then the year's first again", () => {
    const b = of(r, "bwo");
    expect([JAN_1, { month: 7, day: 5 }, { month: 7, day: 6 }, { month: 11, day: 20 }].map((d) => hatchBest(b, d))).toEqual([
      "early May to early July", "early May to early July", "early September to mid October", "early May to early July"]);
  });
  it("the bars add up to the month's insects, by group", () => {
    const bars = hatchBars(r.rows);
    expect(bars.map((b) => b.letter).join("")).toBe("JFMAMJJASOND");
    bars.forEach((b, i) => {
      expect(b.total).toBe(r.rows.filter((x) => hatchInMonth(x, i + 1) > 0).length);
      expect(b.parts.reduce((n, p) => n + p.n, 0)).toBe(b.total);
    });
    expect([bars[0]!.label, bars[9]!.label]).toEqual(["January: none of these", "October: 2 hatches"]);
  });
});

describe("the words", () => {
  it("the small chart says how many are likely now and the one at its best", () => {
    expect(hatchCard(river(), JUNE_12)).toEqual({ big: "7 likely now", aside: "7 likely now", sub: "Salmonflies", label: "Insect hatches: 7 likely now. Salmonflies" });
  });
  it("with none on, it names the next to come, over the new year too", () => {
    const say = { big: "From early May", aside: null, sub: "Blue-winged olives", label: "Insect hatches: From early May. Blue-winged olives" };
    expect([hatchCard(river(), JAN_1), hatchCard(river(), { month: 12, day: 24 })]).toEqual([say, say]);
  });
  it("the page's list: today's month is told for today, another for the whole month; the ones on are first", () => {
    const r = river(), now = hatchList(r.rows, 6, JUNE_12), aug = hatchList(r.rows, 8, JUNE_12), dec = hatchList(r.rows, 12, JUNE_12);
    expect([now.heading, aug.heading, dec.heading]).toEqual(["7 likely now", `August: ${aug.rows.filter((x) => x.level > 0).length}`, "December: none of these"]);
    const levels = aug.rows.map((x) => x.level);
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    expect(aug.rows).toHaveLength(r.rows.length);
  });
  it("an opened insect says what is known, and no line for what is not", () => {
    expect(hatchLines(river(6.5, "gnis:16880"), of(river(), "drake"), JUNE_12)).toEqual([
      { label: "Best", value: "Mid June to late July" }, { label: "Time of day", value: "Late afternoon" }, { label: "This river", value: "Young found in 51 of 60 stream surveys" }]);
    expect(hatchLines(river(), of(river(), "golden"), JUNE_12)).toEqual([{ label: "Best", value: "Early June to mid July" }]);
  });
  it("the key and the sources", () => {
    expect(HATCH_WORDS.key).toBe("Thick: best time. Thin: some. Line: today.");
    expect(Object.values(HATCH_WORDS.sources)).toEqual([
      "Dates: sightings of adult insects in B.C. and nearby, by how warm the spring is.", "Dates: sightings of adult insects in B.C. and nearby. One list for all rivers.",
      "Dates: sightings of adult insects in B.C. and nearby. One list for all lakes.", "Dates: B.C. fishing guides. Few sightings to check them.",
      "Dates: sightings of adult insects in B.C. and nearby, and river reports from the Elk.", "Dates: 20 sightings, B.C. guides and river reports from the Elk.", "Dates: B.C. lake fishing guides, for Interior lakes."]);
  });
});

describe("the stream surveys", () => {
  it("none found is said; a river with no list, a lake, and an insect they do not tell apart have no line", () => {
    const none = Object.entries(DATA.surveys).find(([, n]) => n[1] === 0 && n[0] === 22)!;
    expect(river(6.5, none[0]).survey("salmonfly")).toBe("No young found in 22 stream surveys");
    const open = Object.entries(DATA.surveys).find(([, n]) => n[1] === -1)!;   // a survey there named only its family or order
    expect(river(6.5, open[0]).survey("salmonfly")).toBeNull();
    expect(["grannom-spring", "grannom-summer"].map((id) => river(6.5, "gnis:16880").survey(id))).toEqual(Array(2).fill("Grannoms found in 12 of 60 stream surveys"));
    expect([river(6.5, "gnis:0").survey("drake"), river(6.5, "gnis:16880").survey("ped"), river().survey("drake"), lake.survey("damsel")]).toEqual([null, null, null, null]);
  });
  it("every river's row is whole, has 3 surveys or more, and finds no insect in more surveys than there were", () => {
    for (const [item, n] of Object.entries(DATA.surveys)) {
      expect(n, item).toHaveLength(DATA.survey_columns.length + 1);
      expect(n[0]!, item).toBeGreaterThanOrEqual(3);
      expect(Math.max(...n.slice(1)), item).toBeLessThanOrEqual(n[0]!);
    }
  });
  it("the air table is whole", () => { expect(new Set(DATA.air.tenths.map((r) => r.length))).toEqual(new Set([14 * 4])); });
});
