// T1932 (r47-map-1): COFFEE's flood forecast ends on Monday, and Tuesday was "Normal" from ELF, which knows no rain.
import { describe, expect, it } from "vitest";
import { dayMoves, dayPicks, forecastDays } from "../src/gauges/change";

const NOW = Date.parse("2026-12-24T20:00:00Z");   // 12:00 on the Centre's clock
const day = (k: number) => new Date(Date.UTC(2026, 11, 24 + k)).toISOString().slice(0, 10);
/** a daily run from today on: its flow each day */
const run = (model: string, mid: number[], from = 0) =>
  ({ model, issuedAt: "2026-12-24T08:00:00-08:00", series: { step: "1d", at: mid.map((_, k) => day(k + from)), mid } });
const ELF = run("ELF", Array<number>(11).fill(40));
const COFFEE = run("COFFEE", [200, 300, 400, 500, 560]);
const models = (runs: Record<string, any>) => dayPicks(runs, NOW, 200)[1].map((p) => p && p[0].join("+"));

describe("T1932: the days after the flood forecast ends", () => {
  // MUTATION: `return [first, values.map(combineDay)]` -> days 5 to 9 are "ELF"
  it("have no answer from the low-water model; the tenth day keeps it", () => {
    expect(models({ COFFEE, ELF })).toEqual(["COFFEE", "COFFEE", "COFFEE", "COFFEE", null, null, null, null, null, "ELF"]);
    const days = forecastDays({ COFFEE, ELF } as any, NOW, 200, (v) => (v > 100 ? 0.95 : 0.4))!;
    expect(days).toEqual({ from: "2026-12-25", discharge: [0.95, 0.95, 0.95, 0.95, null, null, null, null, null, 0.4],
                           model: ["COFFEE", "COFFEE", "COFFEE", "COFFEE", null, null, null, null, null, "ELF"], lowWater: [9] });
    expect(dayMoves({ COFFEE, ELF } as any, NOW, 200)).toEqual([1.5, 400 / 300, 1.25, 1.12, null, null, null, null, null, 1]);
  });
  it("a flood model that goes on longer still speaks alone", () => {
    expect(models({ CLEVER: run("CLEVER", [200, 210, 220, 230, 240, 250, 260, 250, 240, 230]), COFFEE, ELF }))
      .toEqual([...Array<string>(4).fill("CLEVER+COFFEE"), ...Array<string>(5).fill("CLEVER"), "ELF"]);
  });
  it("a gauge that no flood model forecasts keeps every day of the low-water model", () => {
    expect(models({ ELF })).toEqual(Array<string>(10).fill("ELF"));
  });
  it("days of the low-water model before the first flood day stay", () => {
    expect(models({ CLEVER: run("CLEVER", [300, 310, 320], 3), ELF }).slice(0, 6)).toEqual(["ELF", "ELF", "CLEVER", "CLEVER", "CLEVER", null]);
  });
});
