// T1864: on a river that runs, a day in which CLEVER holds an hour of exactly 0 is no forecast. The fixture is the real recording of the
// storm of 2026-12-24: the San Juan (08HA010), in flood at 367 m3/s, was given 0 for the next day, and "Far lower than normal" for Saturday.
import { describe, expect, it } from "vitest";
import { dayMoves, dayPicks, stationChange, zeroDays } from "../src/gauges/change";
import type { Runs } from "../src/gauges/forecast";
import { addDays } from "../src/gauges/time";
import fx from "./fixtures/t1864-zero-in-a-flood.json";

const NOW = Date.parse(fx.now);
type Gauge = "08HA010" | "08GF007" | "08HA003";
const runs = (g: Gauge) => fx[g].forecasts as unknown as Runs;
const picks = (r: Runs, flow: number | null) => dayPicks(r, NOW, flow)[1].map((p) => (p ? [p[0].join("+"), Math.round(p[1])] : null));
const change = (r: Runs, flow: number | null, now = NOW) => stationChange(r, now, flow, null);

/** a run of hourly flows from the start of 2026-12-24: one list per day, stretched over its 24 hours */
const hourly = (model: string, days: readonly (readonly number[])[]): Runs => ({ [model]: { model, issuedAt: "2026-12-24T08:00:00", series: {
  at: days.flatMap((_, d) => Array.from({ length: 24 }, (_x, h) => `${addDays("2026-12-24", d)}T${String(h).padStart(2, "0")}:00:00`)),
  mid: days.flatMap((vs) => Array.from({ length: 24 }, (_x, h) => vs[Math.floor((h * vs.length) / 24)]!)),
} } }) as unknown as Runs;

describe("T1864: a forecast of 0 on a river that runs", () => {
  it("the San Juan: COFFEE speaks alone to Monday, and nobody after it", () => {
    expect(picks(runs("08HA010"), fx["08HA010"].flow)).toEqual(
      [["COFFEE", 364], ["COFFEE", 307], ["COFFEE", 316], ["COFFEE", 262], null, null, null, null, null, null]);
    expect(change(runs("08HA010"), fx["08HA010"].flow)[2]).toMatchObject({ models: ["COFFEE"], dir: "steady", ratio: 0.7128, day: "2026-12-28" });
    // a day's move is from the runs of its value: never the fall into the 0
    expect(dayMoves(runs("08HA010"), NOW, fx["08HA010"].flow).slice(0, 5).map((m) => (m === null ? null : Math.round(m * 100) / 100))).toEqual([0.99, 0.84, 1.03, 0.83, null]);
  });

  it("the San Juan says the same all day, as the hours of its fall go by", () => {
    for (let h = 0; h <= 12; h++)
      expect(change(runs("08HA010"), fx["08HA010"].flow, NOW + h * 3600_000)[2], `${h} h later`).toMatchObject({ models: ["COFFEE"], dir: "steady" });
  });

  it("the Wakeman: only the days at 0 go, so its big rise on Sunday stays", () => {
    expect(picks(runs("08GF007"), fx["08GF007"].flow)).toEqual([["COFFEE", 67], ["CLEVER+COFFEE", 83], ["CLEVER+COFFEE", 191], ["CLEVER+COFFEE", 172],
      ["CLEVER", 49], ["CLEVER", 45], null, null, null, null]);
    expect(change(runs("08GF007"), fx["08GF007"].flow)[1]!.peak).toMatchObject({ day: "2026-12-27", ratio: 7.7887 });
  });

  it("the Koksilah: a run that comes to 0 on its last days loses those days only", () => {
    expect([...zeroDays("CLEVER", runs("08HA003").CLEVER, NOW, fx["08HA003"].flow)].sort()).toEqual(["2027-01-01", "2027-01-02"]);
  });

  it("the day that falls into the 0 goes too, the day that climbs out of it, and a day alone between two; a slow fall and a day beside only one stay", () => {
    const left = (days: readonly (readonly number[])[]) => [...zeroDays("CLEVER", hourly("CLEVER", days).CLEVER, NOW, 100)].sort().map((d) => d.slice(5));
    expect(left([[100], [100, 9], [0], [50], [50]])).toEqual(["12-25", "12-26"]);
    expect(left([[100], [100, 10], [0], [50], [50]])).toEqual(["12-26"]);
    expect(left([[100], [100], [0], [50], [0], [50], [50]])).toEqual(["12-26", "12-27", "12-28"]);
    expect(left([[100], [0], [0.5, 30, 60], [80]])).toEqual(["12-25", "12-26"]);
    expect(left([[100], [0], [6, 30, 60], [80]])).toEqual(["12-25"]);
    expect(left([[100], [50, 0.001, 50], [50]])).toEqual([]);
    expect(left([[0, 100, 100, 100], [100]])).toEqual([]);   // an hour of 0 this morning, before now, is no forecast
  });

  it("a creek with no water now may be forecast at 0; with no reading, the run's own flow now decides", () => {
    const r = hourly("CLEVER", [[5], [5], [0], [0]]);
    expect(zeroDays("CLEVER", r.CLEVER, NOW, 0).size).toBe(0);
    expect(picks(r, 0).slice(0, 3)).toEqual([["CLEVER", 5], ["CLEVER", 0], ["CLEVER", 0]]);
    expect([...zeroDays("CLEVER", r.CLEVER, NOW, null)]).toEqual(["2026-12-26", "2026-12-27"]);
    expect(zeroDays("CLEVER", hourly("CLEVER", [[0], [5], [0]]).CLEVER, NOW, null).size).toBe(0);
  });

  it("a level day goes by the run's flow: the reading of a level says nothing of it", () => {
    const r = hourly("CLEVER", [[5], [0], [5]]);
    (r.CLEVER!.series as Record<string, unknown>).level_mid = (r.CLEVER!.series!.mid as number[]).map(() => 1.5);
    expect(dayPicks(r, NOW, 0, "level")[1].slice(0, 2)).toEqual([null, [["CLEVER"], 1.5, false]]);
  });

  it("only CLEVER: a 0 of another model is as it was", () => {
    expect(zeroDays("COFFEE", hourly("COFFEE", [[5], [0]]).COFFEE, NOW, 5).size).toBe(0);
  });

  it("where every day of the run is at 0 and no other model speaks, there is no change to tell", () => {
    expect(change(hourly("CLEVER", [[5, 0], [0], [0]]), 5)).toEqual([{}, null, null]);
  });
});
