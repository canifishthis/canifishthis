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
  it("on the flood forecast's last day, and after it until the next is due, the low-water model still says nothing for the days ahead", () => {
    const from = (k: number) => run("COFFEE", [400, 500, 560], k);
    expect(models({ COFFEE: from(-2), ELF })).toEqual([...Array<null>(9).fill(null), "ELF"]);   // ends today
    expect(models({ COFFEE: from(-3), ELF })).toEqual([...Array<null>(9).fill(null), "ELF"]);   // ended yesterday
  });
  it("a day before the flood forecast's first has no answer either", () => {
    expect(models({ CLEVER: run("CLEVER", [300, 310, 320], 3), ELF }))
      .toEqual([null, null, "CLEVER", "CLEVER", "CLEVER", null, null, null, null, "ELF"]);
  });
  it("COFFEE without a gauge reading to scale it by: no answer, not the low-water model's", () => {
    expect(dayPicks({ COFFEE, ELF } as any, NOW, null)[1].map((p) => p && p[0].join("+"))).toEqual([...Array<null>(9).fill(null), "ELF"]);
  });
  it("a flood run that is overdue is gone, and the low-water model speaks alone, as before", () => {
    expect(models({ COFFEE: { ...COFFEE, issuedAt: "2026-12-10T08:00:00-08:00" }, ELF })).toEqual(Array<string>(10).fill("ELF"));
  });
});
