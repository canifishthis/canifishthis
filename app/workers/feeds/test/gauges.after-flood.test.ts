// T1932 (r47-map-1): COFFEE's flood forecast ends on Monday, and Tuesday was "Normal" from ELF, which knows no rain.
import { describe, expect, it } from "vitest";
import { dayMoves, dayPicks, floodLate, forecastDays, stationChange } from "../src/gauges/change";
import { keepFlood } from "../src/gauges/publish";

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
  // Dawson 2026-12-25, q-words-105: "When the flood forecast is late or missing" -> "Yes, say 'no estimate'"
  const issued = (at: string) => ({ ...COFFEE, issuedAt: at });
  it("a flood forecast that is late: no day has an answer, and no change is told", () => {
    const runs = { COFFEE: issued("2026-12-12T08:00:00-08:00"), ELF };
    expect(models(runs)).toEqual(Array<null>(10).fill(null));
    expect(forecastDays(runs as any, NOW, 200, () => 0.4)).toBeNull();
    expect(stationChange(runs as any, NOW, 200, () => 0.4).slice(1)).toEqual([null, null]);
    // bug hunt r57-eve-1: "no estimate" stood over the low-water model's own "rises to about 100% more"
    expect(stationChange(runs as any, NOW, 200, () => 0.4)[0]).not.toHaveProperty("ELF");
    expect(stationChange({ ELF } as any, NOW, 200, () => 0.4)[0]).toHaveProperty("ELF");
  });
  it("a flood model that lists the gauge but has no file for it: the same", () => {
    const { series: _s, ...row } = COFFEE;
    expect(models({ COFFEE: row, ELF })).toEqual(Array<null>(10).fill(null));
  });
  it("(T1952) is said to be late or missing: overdue, or with no file; not while one runs, nor out of season, nor where no flood model looks", () => {
    const { series: _s, ...noFile } = COFFEE, late = issued("2026-12-12T08:00:00-08:00"), CLEVER = run("CLEVER", [200, 210, 220]);
    const said = (runs: any) => floodLate(runs, NOW);
    expect([{ COFFEE: late, ELF }, { COFFEE: noFile, ELF }, { COFFEE: late }].map(said)).toEqual([true, true, true]);
    expect([{ COFFEE, ELF }, { COFFEE: late, CLEVER }, { COFFEE: issued("2026-12-10T11:00:00-08:00"), ELF }, { ELF }, {}, null].map(said))
      .toEqual([false, false, false, false, false, false]);
  });
  it("after 14 days without a new one the flood season is over: the low-water model speaks again", () => {
    const runs = { COFFEE: issued("2026-12-10T11:00:00-08:00"), ELF };
    expect(models(runs)).toEqual(Array<string>(10).fill("ELF"));
    expect(stationChange(runs as any, NOW, 200, () => 0.4)[2]).toMatchObject({ models: ["ELF"], lowWater: true });
  });
  it("a flood model whose list comes back empty keeps its last rows, for 14 days; one that lists any gauge does not", () => {
    const row = issued("2026-12-24T08:00:00-08:00"), last = { A: { COFFEE: row, ELF }, B: { COFFEE: issued("2026-12-01T08:00:00-08:00") } } as any;
    const empty: any = { A: { ELF } };
    expect(keepFlood(empty, last, NOW)).toEqual(["COFFEE"]);
    expect(empty).toEqual({ A: { ELF, COFFEE: row } });
    const some: any = { C: { COFFEE: row } };
    expect(keepFlood(some, last, NOW)).toEqual([]);
    expect(some).toEqual({ C: { COFFEE: row } });
    expect(keepFlood({}, null, NOW)).toEqual([]);
  });
});
