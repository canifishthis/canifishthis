/** (T2196) The river page's two charts: every value against the normal of its own day. */
import { describe, expect, it } from "vitest";
import { rowOf, type Band, type ClarityStep } from "@app/core";
import { buildNextDays, buildPastYear, outlookOf, type NextDaysInput } from "./standingChart";

const H = 3_600_000, NOW = Date.parse("2027-01-01T20:00:00Z");
const B: Band = [20, 30, 45, 70, 100];
const iso = (h: number) => new Date(NOW + h * H).toISOString();
const input = (over: Partial<NextDaysInput> = {}): NextDaysInput => {
  const at = Array.from({ length: 73 }, (_, i) => iso(i - 72));
  return { at, values: at.map(() => 50), band: at.map(() => B), bandOn: () => B, width: 340, height: 280, nowLabel: "Now", ...over };
};
const ahead = (v: (h: number) => number) => { const hs = Array.from({ length: 120 }, (_, i) => i + 1); return { at: hs.map(iso), mid: hs.map(v) }; };
const points = (d: string) => [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

describe("rowOf", () => {
  it("puts each knot of the record on a row's edge, and rises in between", () => {
    expect(B.filter((_, i) => i !== 2).map((v) => rowOf(v, B, 0, 200))).toEqual([1, 2, 3, 4]);
    expect(rowOf(0, B, 0, 200)).toBe(0);
    expect(rowOf(200, B, 0, 200)).toBe(5);
    const all = Array.from({ length: 201 }, (_, v) => rowOf(v, B, 0, 200));
    expect(all.every((r, i) => !i || r > all[i - 1]!)).toBe(true);
  });
  it("a value many years share stands in the middle of the rows that share it", () => {
    expect(rowOf(0, [0, 0, 0, 5, 9], 0, 20)).toBe(1);
  });
});

describe("the next days", () => {
  it("a steady flow stays level while the normal range moves with its days", () => {
    const high: Band = [100, 150, 200, 300, 400];
    const c = buildNextDays(input({ forecast: ahead(() => 50), bandOn: (d) => (d >= "2027-01-03" ? high : B) }))!;
    const ys = [...c.forecast!.line.matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(new Set(ys).size).toBe(1);
    const still = buildNextDays(input({ forecast: ahead(() => 50) }))!;
    expect(c.normal).not.toBe(still.normal);
  });
  it("marks a peak above normal, and none for a river that stays normal", () => {
    expect(buildNextDays(input({ forecast: ahead((h) => (h === 48 ? 150 : 50)) }))!.peak!.value).toBe(150);
    expect(buildNextDays(input({ forecast: ahead(() => 50) }))!.peak).toBeNull();
  });
  it("keeps every part inside the frame, a record flood too", () => {
    const c = buildNextDays(input({ forecast: ahead((h) => h * 40) }))!;
    for (const [x, y] of points(c.measured.area + c.forecast!.area)) {
      expect(x).toBeGreaterThanOrEqual(c.plot.x - 0.1); expect(x).toBeLessThanOrEqual(c.width + 0.1);
      expect(y).toBeGreaterThanOrEqual(c.plot.y); expect(y).toBeLessThanOrEqual(c.plot.y + c.plot.height + 0.1);
    }
  });
  it("breaks the line where nobody measured", () => {
    const i = input();
    expect(buildNextDays({ ...i, values: i.values.map((v, k) => (k > 45 && k < 60 ? null : v)) })!.measured.line.match(/M/g)).toHaveLength(2);
  });
  it("no forecast: no forecast shape, and the chart ends just after now", () => {
    const c = buildNextDays(input())!;
    expect(c.forecast).toBeNull();
    expect(c.now.x).toBeGreaterThan(c.width * 0.8);
  });
  // MUTATION: put "Now" at the newest reading again -> half the word is past the chart's edge
  it("(T2212) the word Now stays whole inside a chart with no day ahead, at any width", () => {
    for (const width of [150, 340]) {
      const c = buildNextDays(input({ width }))!;
      expect(c.days[0]!.label).toBe("Now");
      expect(c.days[0]!.x).toBeLessThanOrEqual(width - 16);
    }
  });
  it("no normal range, or no reading: no chart", () => {
    const i = input();
    expect(buildNextDays({ ...i, band: i.band.map(() => null) })).toBeNull();
    expect(buildNextDays({ ...i, values: i.values.map(() => null) })).toBeNull();
  });
  it("gives each day its clarity, and none past the last estimate", () => {
    const steps: Record<string, ClarityStep> = { "2027-01-01": 0, "2027-01-02": 0, "2027-01-03": 2 };
    const c = buildNextDays(input({ forecast: ahead(() => 50), clarityOn: (d) => steps[d] ?? null }))!;
    expect(c.days.map((d) => [d.label, d.step])).toEqual([["Now", 0], ["Sat", 0], ["Sun", 2], ["Mon", null], ["Tue", null]]);   // Wednesday's name would be cut at the edge
    expect(c.fill[0]!.step).toBe(0); expect(c.fill[c.fill.length - 1]!.step).toBeNull();
    expect(c.fill.every((s, k) => !k || s.at >= c.fill[k - 1]!.at)).toBe(true);
    expect(buildNextDays(input({ clarityOn: () => null }))!.fill).toEqual([]);
  });
});

describe("the days as a table", () => {
  it("the table says each day's highest value, as the chart's peak does", () => {
    const rows = outlookOf(input({ forecast: ahead((h) => (h === 48 ? 150 : 50)) })).rows;
    expect(rows.map((r) => [r.day, r.value, r.forecast])).toEqual([["2027-01-01", 50, false], ["2027-01-02", 50, true], ["2027-01-03", 150, true],
      ["2027-01-04", 50, true], ["2027-01-05", 50, true], ["2027-01-06", 50, true]]);
  });
});

describe("(T2213) what is left of today", () => {
  const rows = (v: (h: number) => number, now = 50) => outlookOf(input({ values: Array.from({ length: 73 }, () => now), forecast: { at: [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 44].map(iso), mid: [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 44].map(v) } }));
  // MUTATION PIN: the rest of today left out. North Alouette, January 2: now Normal, tomorrow Normal, and three times the water at 2 pm
  it("has a row of its own where it reaches another word, and a climb is told as a rise today", () => {
    const o = rows((h) => (h === 5 ? 150 : 48));
    expect(o.rows.map((r) => [r.day, r.standing, r.forecast])).toEqual([["2027-01-01", "normal", false], ["2027-01-01", "much-above", true], ["2027-01-02", "normal", true], ["2027-01-03", "normal", true]]);
    expect(o.today).toEqual({ up: true, to: "much-above", day: "2027-01-01" });
  });
  // MUTATION PIN (review): the reading's day taken for today. At 1 in the morning "Rising fast: very high" stood there for an hour already past
  it("goes by the clock: what is past is not coming, and after midnight the new day is today", () => {
    const at = [0, 2, 9, 10, 20, 44].map(iso), t = (h: number) => Date.parse(iso(h));
    const on = (mid: number[], clock: number) => outlookOf(input({ forecast: { at, mid } }), undefined, clock);
    expect([on([48, 150, 48, 48, 48, 48], t(1)).today?.day, on([48, 150, 48, 48, 48, 48], t(3)).today]).toEqual(["2027-01-01", undefined]);
    const next = on([48, 150, 48, 48, 150, 48], t(12.5));
    expect(next.rows.map((r) => [r.day, r.standing])).toEqual([["2027-01-01", "normal"], ["2027-01-02", "much-above"], ["2027-01-03", "normal"]]);
    expect(next.today).toMatchObject({ day: "2027-01-02", to: "much-above" });
  });
  it("no row where the word stays the same", () => {
    const o = rows((h) => (h === 5 ? 60 : 48));
    expect([o.rows.filter((r) => r.day === "2027-01-01").length, o.today]).toEqual([1, undefined]);
  });
  // MUTATION PIN: a forecast that only starts too high told as a rise
  // MUTATION PIN (audit): a row for it. Fraser at Hope read 782 (normal) over a flat forecast of about 700 (low): "Today Low", a drop nobody forecasts
  it("a flat forecast that stands beside the reading from the start is no row of today's, and no rise", () => {
    for (const [v, to] of [[150, "much-above"], [20, "much-below"]] as const) {
      const o = rows((h) => v - h / 50);
      expect([o.rows.map((r) => [r.day, r.standing]).slice(0, 2), o.today]).toEqual([[["2027-01-01", "normal"], ["2027-01-02", to]], undefined]);
    }
  });
  it("a fall that the forecast itself makes today is a row", () => {
    expect(rows((h) => (h === 5 ? 20 : 48)).rows.map((r) => [r.day, r.leastStanding, r.standing]).slice(0, 2)).toEqual([["2027-01-01", "normal", "normal"], ["2027-01-01", "much-below", "normal"]]);
  });
  // MUTATION PIN (review): a forecast of whole days read between its points. By 8 in the morning most of the way to today's noon counted as done, and the rise was gone
  it("a forecast of whole days is compared with the day before: its rise today is a row and told", () => {
    const daily = (mid: number[], from = -1) => outlookOf(input({ forecast: { at: mid.map((_, k) => iso(8 + 24 * (k + from))), mid } }));
    expect([daily([48, 150, 48]).rows[1], daily([48, 150, 48]).today]).toMatchObject([{ day: "2027-01-01", standing: "much-above" }, { to: "much-above", day: "2027-01-01" }]);
    expect([daily([150, 150, 150]).rows[1]!.day, daily([150, 150, 150]).today]).toEqual(["2027-01-02", undefined]);
    // no day before to compare with: the row stays, and no rise is claimed
    expect([daily([150, 48], 0).rows[1]!.day, daily([150, 48], 0).today]).toEqual(["2027-01-01", undefined]);
  });
  it("a small climb into the next word is a row; so is a large one inside the word it starts in", () => {
    const first = (v: (h: number) => number, now?: number) => rows(v, now).rows[1]!.day;
    expect([first((h) => (h === 5 ? 75 : 60)), first((h) => (h === 5 ? 1000 : 150))]).toEqual(["2027-01-01", "2027-01-01"]);
  });
  it("nor is a climb that ends at normal, or one from a forecast far under the reading", () => {
    expect([rows((h) => (h === 5 ? 50 : 15), 15).today, rows((h) => (h === 5 ? 110 : 20), 95).today]).toEqual([undefined, undefined]);
  });
  it("below a dam the range says nothing of today", () => {
    const at = [1, 2, 24, 48].map(iso);
    expect(outlookOf(input({ range: { at, low: [20, 20, 20, 20], high: [150, 150, 150, 150] } })).rows.map((r) => r.day)).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("the past year", () => {
  const summer = (k: number) => 1 + Math.max(0, Math.sin((k - 60) / 365 * 2 * Math.PI));
  const band = Array.from({ length: 366 }, (_, k) => B.map((v) => v * summer(k)) as unknown as Band);
  const values = Array.from({ length: 365 }, (_, k) => 45 * summer(k));
  it("reads its newest day until a day is picked, never an old flood or drought", () => {
    const low = values.map((v, k) => (k === 195 ? 2 : v));
    const c = buildPastYear({ year: 2026, values: low, band, width: 340, height: 280 })!;
    expect([c.read.day, c.read.standing]).toEqual(["2026-12-31", "normal"]);
    const short = low.map((v, k) => (k > 200 ? null : v));
    expect(buildPastYear({ year: 2026, values: short, band, width: 340, height: 280 })!.read.day).toBe("2026-07-20");
    expect(buildPastYear({ year: 2026, values: low, band, width: 340, height: 280, at: 10 })!.read.day).toBe("2026-01-11");
  });
  it("(T2212) fewer months are written where every second one would touch", () => {
    const months = (width: number) => buildPastYear({ year: 2026, values, band, width, height: 280 })!.xTicks.map((t) => t.label);
    expect([months(340), months(150)]).toEqual([["Jan", "Mar", "May", "Jul", "Sep", "Nov"], ["Jan", "May", "Sep"]]);
  });
  it("the same flow is normal in winter and low in summer", () => {
    const same = values.map(() => 45), at = (k: number) => buildPastYear({ year: 2026, values: same, band, width: 340, height: 280, at: k })!.read;
    expect(at(5).standing).toBe("normal"); expect(at(150).standing).toBe("below");
    expect(at(150).normal![0]).toBeGreaterThan(at(5).normal![0]);
  });
  it("breaks at a day nobody measured, and the finger and keys step over it", () => {
    const gap = values.map((v, k) => (k === 100 ? null : v)), c = buildPastYear({ year: 2026, values: gap, band, width: 340, height: 280 })!;
    expect(c.line.match(/M/g)).toHaveLength(2);
    expect(c.step(99, 1)).toBe(101); expect(c.step(364, 1)).toBe(364);
    expect(c.indexAt(-50)).toBe(0); expect(c.indexAt(999)).toBe(364);
  });
  it("draws a level below its gauge's zero, and has a 366th day in a leap year", () => {
    const level: Band = [-0.6, -0.4, -0.2, 0.1, 0.4];
    const c = buildPastYear({ year: 2028, values: Array.from({ length: 366 }, () => -0.3), band: band.map(() => level), width: 340, height: 280, at: 365 })!;
    expect(c.read.day).toBe("2028-12-31");
    expect(points(c.line + c.low + c.high).every(([, y]) => Number.isFinite(y) && y >= c.plot.y - 0.1)).toBe(true);
  });
  it("no normal range: no chart", () => { expect(buildPastYear({ year: 2026, values, band: [], width: 340, height: 280 })).toBeNull(); });
});

describe("the likely range round a forecast", () => {
  const nums = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const daily = Array.from({ length: 8 }, (_, k) => iso(24 * (k + 1)));
  it("opens at the newest reading, with no step there, however wide the first hours are given", () => {
    const at = Array.from({ length: 120 }, (_, k) => iso(k + 1));
    const c = buildNextDays(input({ forecast: ahead(() => 50), range: { at, low: at.map(() => 30), high: at.map(() => 80) } }))!;
    expect(nums(c.range!.high)[0]).toEqual([Number(c.now.x.toFixed(1)), Number(c.now.y.toFixed(1))]);
    expect(nums(c.range!.high)[1]![1]).toBeLessThan(c.now.y);
  });
  it("one value a day: the last day is drawn to its end, and the peak's number knows the range over it", () => {
    const c = buildNextDays(input({ forecast: { at: daily, mid: [50, 50, 50, 60, 90, 140, 90, 60] },
                                    range: { at: daily, low: daily.map(() => 30), high: [55, 60, 70, 90, 140, 190, 150, 90] } }))!;
    const line = nums(c.forecast!.line), last = line[line.length - 1]!;
    expect(last[0]).toBeCloseTo(c.width, 0);
    expect(c.peak!.x).toBeLessThan(c.width - 10);
    expect(c.peak!.top).toBeLessThan(c.peak!.y);
  });
});
