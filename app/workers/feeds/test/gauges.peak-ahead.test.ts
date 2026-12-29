// T2082: COFFEE gives one number a day, that day's highest water. While today's is still to come the river does not stand there, so
// a storm is told as a rise, never as a fall. Real runs: the Oyster (2026-10-28), the Bella Coola, the Tuya, the Elk, the San Juan.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changeHeadline } from "../../../packages/core/src/change";
import { changeMore } from "../../../packages/core/src/changeWords";
import { changeUnknown, dayHigh, dayMoves, dayPicks, dayValues, forecastDays, gaugeScale, silentPeaks, stationChange } from "../src/gauges/change";
import { parseSeries } from "../src/gauges/forecast";
import { recordedRun } from "../parity/gauges/recorded-run";
import elk from "./fixtures/t1278-elk-08HD018.json";
import flood from "./fixtures/t1864-zero-in-a-flood.json";

const FIX = new URL("./fixtures/gauges/", import.meta.url);
const coffee = (issuedAt: string, series: any) => ({ model: "COFFEE", issuedAt, series });
const body = (file: string) => coffee("2026-10-28T09:04:00-07:00", parseSeries(readFileSync(new URL(`bodies/${file}`, FIX), "utf-8"), "COFFEE"));
const OYSTER = body("dbf498b95609ad641d2d");        // 1.9, 4, 14.5, 4.6, 2.4 from October 28
const runOf = (from: string, mid: number[]) => coffee(`${from}T09:00:00-08:00`, {
  step: "1d", at: mid.map((_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10)), mid });
/** The same forecast, issued on the Thursday before the storm: 4 yesterday, 14.5 today, 4.6 tomorrow. */
const STORM = runOf("2026-10-29", [4, 14.5, 4.6, 2.4]);
/** Issued on the Friday of the storm: it has no yesterday, so nothing in it says that the river is to climb today. */
const SAME_DAY = runOf("2026-10-30", [14.5, 4.6, 2.4]);
const at = (iso: string) => Date.parse(iso);
const MORNING = at("2026-10-30T18:00:00Z"), EVENING = at("2026-10-31T05:00:00Z");   // 10:00 and 21:00 on the Centre's clock

const all = (runs: any, now: number, flow: number | null, high: number | null = flow) => stationChange(runs, now, flow, null, high);
const told = (runs: any, now: number, flow: number | null, high: number | null = flow) => {
  const s = all(runs, now, flow, high)[2];
  return s && { says: changeHeadline(s.ratio), day: s.day, dir: s.dir };
};

describe("COFFEE while today's high water is still ahead (T2082)", () => {
  it("calm: a number inside the usual gap over the reading, or a little past it, is no rise", () => {
    const tuya = body("d47429eb45ce88a0eba6"), bella = body("68864c3881c0ec7e5a90"), now = at("2026-10-28T22:47:06Z");
    expect(told({ COFFEE: tuya }, now, 20)!.says).toBe("Little change expected");
    expect(told({ COFFEE: bella }, now, 48.3)!.says).toBe("Little change expected");
    // the Tuya on October 23: 61.5 for a reading of 23.5, day after day
    expect(told({ COFFEE: runOf("2026-10-23", [61.5, 61.5, 59.6]) }, at("2026-10-23T20:00:00Z"), 23.5)!.says).toBe("Little change expected");
  });
  it("the days before: the rise to come, as it was", () => {
    expect(told({ COFFEE: OYSTER }, at("2026-10-28T22:47:06Z"), 1.9)).toEqual({ says: "A big rise expected", day: "2026-10-30", dir: "rise" });
  });
  it("the morning of the storm: a big rise today, in the index and in the station file", () => {
    expect(told({ COFFEE: STORM }, MORNING, 2.5)).toMatchObject({ says: "A big rise expected", day: "2026-10-30" });
    const [per, station, index] = all({ COFFEE: STORM }, MORNING, 2.5);
    expect([per.COFFEE.peak.day, station!.peak.day, index!.day]).toEqual(Array(3).fill("2026-10-30"));
    expect([per.COFFEE.peak.ratio, station!.peak.ratio]).toEqual([index!.ratio, index!.ratio]);
  });
  it("the same run, tomorrow is put on the gauge by the usual gap, not by how far off today's peak is", () => {
    const tomorrow = (flow: number) => dayPicks({ COFFEE: STORM } as any, MORNING, flow)[1][0]![1];
    expect(tomorrow(2.5)).toBeCloseTo(4.6 / 2.17, 6);
    expect(tomorrow(2)).toBeCloseTo(tomorrow(2.5), 6);
    expect(tomorrow(1.5)).toBeCloseTo((4.6 * 1.5) / 14.5, 6);   // past the gap yesterday too: the run never stood on this river
    expect(gaugeScale("COFFEE", STORM as any, MORNING, 14.5)).toBe(1);
  });
  it("between the two: today's number is past the usual gap, and it can't be known if the peak is ahead. No change is told, never a fall", () => {
    expect(all({ COFFEE: STORM }, MORNING, 5)).toEqual([{}, null, null]);
    expect(dayPicks({ COFFEE: STORM } as any, MORNING, 5)[1][0]).not.toBeNull();
    for (let flow = 0.5; flow < 14.5 / 2.17; flow += 0.25) {
      const s = told({ COFFEE: STORM }, MORNING, flow);
      expect([flow, s === null || s.says === "A big rise expected"]).toEqual([flow, true]);
    }
  });
  it("a run issued today holds no climb into today: neither a rise nor a fall is told, and its days are scaled as before", () => {
    for (const flow of [0.5, 2.5, 5]) expect([flow, all({ COFFEE: SAME_DAY }, MORNING, flow)]).toEqual([flow, [{}, null, null]]);
    expect(gaugeScale("COFFEE", SAME_DAY as any, MORNING, 2.5)).toBeCloseTo(2.5 / 14.5, 6);
  });
  it("calm, at gauges where COFFEE stands far over the river every day: a flat or falling run is no rise, however wide the gap", () => {
    // the forecast of 2026-12-24 at five gauges, with the reading of the evening of the 28th, its last day (four to seven times under it)
    const REAL: [string, number[], number][] = [["08GA047", [15.8, 17.9, 14.1, 12.7, 12.3], 1.93], ["08MH166", [52.2, 56.3, 65.6, 39.1, 22.3], 3.1],
      ["08MH168", [32.7, 29.6, 41.8, 23.3, 9.7], 1.33], ["08HA068", [2.5, 2, 2.4, 1.8, 2.1], 0.419], ["08HA069", [23.3, 18.8, 22.2, 17, 19.8], 3.69]];
    for (const [gauge, mid, flow] of REAL) {
      const run = { COFFEE: runOf("2026-12-24", mid) }, now = at("2026-12-29T04:05:09Z");
      expect([gauge, told(run, now, flow), changeUnknown(run as any, now)]).toEqual([gauge, null, true]);
    }
    for (const gap of [2.8, 4.4, 12]) {
      const flat = { COFFEE: runOf("2026-10-29", [gap, gap, gap, gap]) };
      expect([gap, told(flat, MORNING, 1)!.says]).toEqual([gap, "Little change expected"]);
      expect(dayPicks(flat as any, MORNING, 1)[1][0]![1]).toBeCloseTo(1, 6);
    }
  });
  it("a climb from a day that was past the gap already is no rise: the run never stood on this river", () => {
    // 08HA068, 2026-12-28: 1.8 yesterday and 2.1 today for a reading of 0.419, five times under it. 08HA072: 3.5 and 7.1 for 1.25
    expect(told({ COFFEE: runOf("2026-10-29", [1.8, 2.1, 2.1]) }, MORNING, 0.419)!.says).toBe("Little change expected");
    expect(told({ COFFEE: runOf("2026-10-29", [3.5, 7.1, 7.1]) }, MORNING, 1.25)!.says).toBe("Little change expected");
    expect(told({ COFFEE: runOf("2026-10-29", [2, 9]) }, MORNING, 1)).toMatchObject({ says: "A big rise expected", day: "2026-10-30" });
  });
  it("a run with no day after today is not compared with itself: no change, and the feed says that the forecast can't tell", () => {
    // 08GA061 on the live feed of 2026-12-29, 3.2 for today and nothing after it; the same inside the gap, and with no reading
    const last = { COFFEE: runOf("2026-10-29", [3.9, 3.2]) };
    for (const flow of [0.459, 2.5, null]) expect([flow, all(last, MORNING, flow), changeUnknown(last as any, MORNING)]).toEqual([flow, [{}, null, null], true]);
    // its today still tells a rise: the day before it was inside the gap
    expect(told({ COFFEE: runOf("2026-10-29", [4, 14.5]) }, MORNING, 2.5)!.says).toBe("A big rise expected");
    // a day after today, the same as today: that is a forecast
    expect(told({ COFFEE: runOf("2026-10-29", [3.2, 3.2, 3.2]) }, MORNING, 2.5)!.says).toBe("Little change expected");
  });
  it("the feed says that a forecast can't tell only where one runs: none, a late one and a past one are not that", () => {
    expect(changeUnknown({ COFFEE: STORM } as any, MORNING)).toBe(true);
    expect([null, {}, { COFFEE: { model: "COFFEE", issuedAt: STORM.issuedAt } }, { COFFEE: { ...STORM, issuedAt: "2026-10-20T09:00:00-08:00" } }]
      .map((r) => changeUnknown(r as any, MORNING))).toEqual([false, false, false, false]);
  });
  it("two peaks: today's, and a higher one after a deep fall. The fall between them is not told while today's is ahead", () => {
    expect(told({ COFFEE: runOf("2026-10-30", [10, 1, 21]) }, MORNING, 2)).toBeNull();
  });
  it("during: the river is high, and the fall is told", () => {
    expect(told({ COFFEE: STORM }, EVENING, 14)).toMatchObject({ says: "A big fall expected", dir: "fall" });
    // the San Juan in flood, 367 for a forecast of 289
    expect(told({ COFFEE: (flood as any)["08HA010"].forecasts.COFFEE }, at((flood as any).now), 367)!.dir).toBe("steady");
  });
  it("after: today's readings reached the forecast's peak, so no rise is told for today, and the fall is", () => {
    expect(told({ COFFEE: STORM }, EVENING, 5, 13)).toMatchObject({ says: "A big fall expected", dir: "fall" });
    const [per] = all({ COFFEE: STORM }, EVENING, 2.5, 13);
    expect([per.COFFEE.peak.ratio, per.COFFEE.dir]).toEqual([1, "fall"]);
  });
  it("with CLEVER: the days are still joined; where COFFEE can't be told, CLEVER speaks alone", () => {
    const at24 = Array.from({ length: 48 }, (_, h) => new Date(at("2026-10-30T08:00:00Z") + h * 3_600_000).toISOString());
    const CLEVER = { model: "CLEVER", issuedAt: "2026-10-30T09:00:00-08:00", series: { at: at24, mid: at24.map((_, h) => (h < 12 ? 2.5 : 8)) } };
    const joined = all({ CLEVER, COFFEE: STORM }, MORNING, 2.5)[1]!;
    expect(joined.models).toEqual(["CLEVER", "COFFEE"]);
    expect(joined.peak.ratio).toBeCloseTo(Math.sqrt((8 / 2.5) * (14.5 / (2.17 * 2.5))), 3);
    expect(all({ CLEVER, COFFEE: STORM }, MORNING, 5)[1]!.models).toEqual(["CLEVER"]);
  });
  it("a real storm day, the Elk on November 27: 95.3 today, 47.7 tomorrow", () => {
    const run = coffee(elk.runs.COFFEE.issuedAt, parseSeries(elk.runs.COFFEE.csv, "COFFEE")), now = at("2026-11-27T18:00:00Z");
    expect(told({ COFFEE: run }, now, 15)).toBeNull();   // issued that morning: no fall, and no rise it can't show
    expect(told({ COFFEE: run }, now, 90)!.says).toBe("A big fall expected");
  });
  it("the whole run hands over today's highest reading, and the index and the station file agree", async () => {
    // the Coquitlam: 9.66 now, 11.7 at its highest today, 24.1 forecast for today: that peak may have been, so COFFEE still speaks
    const run = await recordedRun(FIX.pathname.replace(/\/$/, ""), "https://ntfy.sh/parity-test");
    const file = JSON.parse(run.files.get("08MH002.json")!), index = JSON.parse(run.files.get("index.json")!).stations["08MH002"];
    expect(file.change.models).toEqual(["CLEVER", "COFFEE"]);
    expect(index.change.models).toEqual(file.change.models);
    expect([file.change.peak.ratio, file.change.trough.ratio]).toContain(index.change.ratio);
  });
  it("today's highest reading is of the Centre's day, and of the flow", () => {
    const rows = [["2026-10-29T23:55:00-08:00", 1, 99], ["2026-10-30T00:05:00-08:00", 9, 7], ["2026-10-30T09:00:00-08:00", 1, null]] as const;
    expect([dayHigh(rows, MORNING), dayHigh(rows.slice(2), MORNING)]).toEqual([7, null]);
  });
});

describe("the coming days while COFFEE's change can't be told (T2113)", () => {
  const silentAt = (runs: any, now: number, flow: number, high: number | null = flow) => silentPeaks(runs, now, flow, null, high);
  // the Klaskish on December 26: 14.57 on the gauge, 86 forecast for that day. The river went to 26 the next day; the app worked out 12.3
  const KLASKISH = { COFFEE: runOf("2026-12-24", [75, 41, 86, 72.7, 67.2]) } as any, DEC26 = at("2026-12-26T18:00:00Z");
  it("are never under the reading, and no arrow tells of the way there", () => {
    const silent = silentAt(KLASKISH, DEC26, 14.57);
    expect([...silent]).toEqual(["COFFEE"]);
    expect(dayPicks(KLASKISH, DEC26, 14.57)[1][0]![1]).toBeCloseTo(12.32, 1);
    expect(dayPicks(KLASKISH, DEC26, 14.57, "discharge", silent)[1].slice(0, 2).map((d) => d![1])).toEqual([14.57, 14.57]);
    expect(dayMoves(KLASKISH, DEC26, 14.57)[0]).toBeCloseTo(72.7 / 86, 4);
    expect(dayMoves(KLASKISH, DEC26, 14.57, silent).slice(0, 2)).toEqual([null, null]);
    const rank = (v: number) => v / 100;
    expect(forecastDays(KLASKISH, DEC26, 14.57, rank, silent)!.discharge.slice(0, 3)).toEqual([0.1457, 0.1457, null]);
  });
  it("a day that the same run puts over the reading keeps its flow", () => {
    const runs = { COFFEE: runOf("2026-10-30", [10, 1, 21]) } as any;
    expect(dayPicks(runs, MORNING, 2, "discharge", silentAt(runs, MORNING, 2))[1].slice(0, 2).map((d) => d![1])).toEqual([2, 4.2]);
  });
  it("where the change is told, the days are as before: a rise to come, a peak that has been, and a calm river", () => {
    for (const [flow, high] of [[2.5, 2.5], [5, 13], [14, 14]] as const) {
      const silent = silentAt({ COFFEE: STORM }, MORNING, flow, high);
      expect([flow, [...silent], dayPicks({ COFFEE: STORM } as any, MORNING, flow, "discharge", silent)]).toEqual([flow, [], dayPicks({ COFFEE: STORM } as any, MORNING, flow)]);
    }
  });
  it("CLEVER beside it keeps its own days", () => {
    const at24 = Array.from({ length: 48 }, (_, h) => new Date(at("2026-10-30T08:00:00Z") + h * 3_600_000).toISOString());
    const runs = { CLEVER: { model: "CLEVER", issuedAt: "2026-10-30T09:00:00-08:00", series: { at: at24, mid: at24.map((_, h) => (h < 24 ? 5 : 3)) } }, COFFEE: STORM } as any;
    expect(dayValues(runs, MORNING, 5, "discharge", silentAt(runs, MORNING, 5))[1][0]).toEqual({ CLEVER: 3, COFFEE: 5 });
  });
});

describe("a forecast whose last day turns (T2113)", () => {
  // 08HB025 on the feed of 2026-12-29: 3 m3/s in the small hours of January 2, 39 that night
  const hourly = (last: number[]) => { const mid = [...Array(24).fill(39), ...Array(24).fill(20), ...last]; return { model: "CLEVER", issuedAt: "2026-10-30T08:00:00-08:00",
    series: { at: mid.map((_, h) => new Date(at("2026-10-30T08:00:00Z") + h * 3_600_000).toISOString()), mid } }; };
  const more = (mid: number[]) => { const c: any = stationChange({ CLEVER: hourly(mid) } as any, MORNING, 39, null)[1]; return [c.trough.day, c.trough.turned ?? c.peak.turned ?? false, changeMore(c, [], "2026-10-30").filter((l) => /last day/.test(l))]; };
  const ramp = (a: number, b: number) => Array.from({ length: 24 }, (_, h) => a + ((b - a) * h) / 23);
  it("is not said to be still falling when it climbs from its low before the day ends", () => {
    expect(more([...ramp(18, 3).filter((_, h) => h % 2 === 0), ...ramp(3, 39).filter((_, h) => h % 2 === 1)])).toEqual(["2026-11-01", true, []]);
  });
  it("is said to be when it ends at its low, however far it fell that day", () => {
    expect(more(ramp(20, 3))).toEqual(["2026-11-01", false, ["The water is still falling on the last day shown."]]);
    expect(more([...ramp(20, 3).slice(0, 23), 3.6])).toEqual(["2026-11-01", false, ["The water is still falling on the last day shown."]]);
  });
  it("nor still rising when it is on its way down by then", () => {
    const up = (mid: number[]) => { const c: any = stationChange({ CLEVER: hourly(mid) } as any, MORNING, 39, null)[1]; return changeMore(c, [], "2026-10-30").filter((l) => /last day|after that/.test(l)); };
    expect(up(ramp(20, 100))).toEqual(["The water is still rising on the last day shown."]);
    expect(up([...ramp(20, 100).slice(0, 12), 100, ...ramp(100, 20).slice(0, 11)])).toEqual([]);
  });
});
