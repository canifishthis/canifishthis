// T2082: COFFEE gives one number a day, that day's highest water. While today's is still to come the river does not stand there, so
// a storm is told as a rise, never as a fall. Real runs: the Oyster (2026-10-28), the Bella Coola, the Tuya, the Elk, the San Juan.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changeHeadline } from "../../../packages/core/src/change";
import { dayHigh, dayPicks, gaugeScale, stationChange } from "../src/gauges/change";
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
/** The same forecast, issued on the Friday of the storm: 14.5 today, 4.6 tomorrow. */
const STORM = runOf("2026-10-30", [14.5, 4.6, 2.4]);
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
    expect(tomorrow(1.5)).toBeCloseTo(tomorrow(2.5), 6);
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
  it("during: the river is high, and the fall is told", () => {
    expect(told({ COFFEE: STORM }, EVENING, 14)).toMatchObject({ says: "A big fall expected", dir: "fall" });
    // the San Juan in flood, 367 for a forecast of 289
    expect(told({ COFFEE: (flood as any)["08HA010"].forecasts.COFFEE }, at((flood as any).now), 367)!.dir).toBe("steady");
  });
  it("after: today's readings reached the forecast's peak, so no rise is told for today and the days after it are", () => {
    expect(told({ COFFEE: STORM }, EVENING, 5, 13)).toMatchObject({ says: "A big fall expected", dir: "fall" });
    const [per] = all({ COFFEE: STORM }, EVENING, 2.5, 13);
    expect(per.COFFEE.days.map((d: any) => d[0])).toEqual(["2026-10-31", "2026-11-01"]);
    expect(per.COFFEE.peak.ratio).toBeLessThan(1);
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
    expect(told({ COFFEE: run }, now, 15)).toMatchObject({ says: "A big rise expected", day: "2026-11-27" });
    expect(told({ COFFEE: run }, now, 90)!.says).toBe("A big fall expected");
  });
  it("the whole run hands over today's highest reading, and the index and the station file agree", async () => {
    // the Coquitlam: 9.66 now, 11.7 at its highest today, 24.1 forecast for today: that peak may have been
    const run = await recordedRun(FIX.pathname.replace(/\/$/, ""), "https://ntfy.sh/parity-test");
    const file = JSON.parse(run.files.get("08MH002.json")!), index = JSON.parse(run.files.get("index.json")!).stations["08MH002"];
    expect(file.forecasts.COFFEE.change.days[0][0]).toBe("2026-10-29");
    expect(index.change.models).toEqual(file.change.models);
    expect([file.change.peak.ratio, file.change.trough.ratio]).toContain(index.change.ratio);
  });
  it("today's highest reading is of the Centre's day, and of the flow", () => {
    const rows = [["2026-10-29T23:55:00-08:00", 1, 99], ["2026-10-30T00:05:00-08:00", 9, 7], ["2026-10-30T09:00:00-08:00", 1, null]] as const;
    expect([dayHigh(rows, MORNING), dayHigh(rows.slice(2), MORNING)]).toEqual([7, null]);
  });
});
