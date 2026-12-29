// T1841: a forecast that starts far from the gauge's reading is marked, so the app says that it is not sure. Only a model that is not put on
// the reading (CLEVER, ELF) can start far from it: COFFEE is scaled to it (`PEAK_MODELS`).
import { describe, expect, it } from "vitest";
import { farModels, forecastStarts, markDaysFar, markFar, offStepModels, stationChange } from "../src/gauges/change";

const NOW = Date.parse("2026-12-23T20:00:00Z");   // 12:00 on the Centre's clock
/** a daily run that stands at `flow` for five days from today */
const run = (model: string, flow: number) => ({ model, issuedAt: "2026-12-23T08:00:00-08:00", series: {
  step: "1d", at: ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"], mid: [flow, flow, flow, flow, flow] } });
const fed = (runs: Record<string, number>) => Object.fromEntries(Object.entries(runs).map(([m, f]) => [m, run(m, f)])) as any;
const far = (runs: Record<string, number>, observed: number | null) => {
  const change = stationChange(fed(runs), NOW, observed, null)[2];
  return markFar(change, farModels(forecastStarts(fed(runs), NOW), NOW, observed))!.far ?? false;
};

describe("T1841: a forecast that starts far from the reading", () => {
  it("is marked from one and a half times the reading, above or below", () => {
    expect([15, 14.9, 10, 6.7, 6.6].map((f) => far({ CLEVER: f }, 10))).toEqual([true, false, false, false, true]);
  });
  it("is marked where CLEVER is far, COFFEE beside it or not: COFFEE stands on the reading by itself", () => {
    expect(far({ CLEVER: 60, COFFEE: 60 }, 10)).toBe(true);
    expect(far({ COFFEE: 60 }, 10)).toBe(false);
  });
  it("counts ELF only where ELF makes the change", () => {
    expect(far({ ELF: 60 }, 10)).toBe(true);
    expect(far({ CLEVER: 10, ELF: 60 }, 10)).toBe(false);
  });
  it("says nothing without a reading to compare with", () => {
    expect(far({ CLEVER: 60 }, null)).toBe(false);
  });
  it("a reading of 0 is a reading: far from a river, not from a trickle", () => {
    expect([5, 0.02, 0.012, 0.001].map((f) => far({ CLEVER: f }, 0))).toEqual([true, true, false, false]);
    expect(far({ CLEVER: 0.004 }, 0.001)).toBe(false);
  });
  it("marks each day ahead by the models that made its flow, never a day ranked in level alone", () => {
    const days = { 1: { discharge: 0.5, model: "COFFEE" }, 3: { discharge: 0.5, model: "CLEVER+COFFEE", far: true }, 5: { discharge: 0.5, model: "ELF" }, 10: { level: 0.5, model: "ELF" } };
    expect(markDaysFar(days, ["ELF"])).toEqual({ 1: { discharge: 0.5, model: "COFFEE" }, 3: { discharge: 0.5, model: "CLEVER+COFFEE" },
      5: { discharge: 0.5, model: "ELF", far: true }, 10: { level: 0.5, model: "ELF" } });
  });
  it("(T2117) a forecast that hardly moves and puts tomorrow in another band than the reading is marked too; one that moves there is not", () => {
    const off = (now: number | null, discharge: number, move: number | undefined = 1, model = "CLEVER") => offStepModels({ discharge, move, model }, now);
    expect(off(0.77, 0.95)).toEqual(["CLEVER"]);                                              // the Peace, 2026-12-29
    expect([off(0.77, 0.95, 1.2), off(0.77, 0.95, 0.8), off(null, 0.95), offStepModels({ discharge: 0.95, model: "CLEVER" }, 0.5)]).toEqual([[], [], [], []]);
    expect([off(0.3, 0.7), off(0.7, 0.8), off(0.7, 0.86)]).toEqual([[], [], ["CLEVER"]]);     // one band; a hair over the line; past it
    expect(offStepModels({ level: 0.9, model: "ELF" }, 0.2)).toEqual([]);
  });
  it("a stored forecast is compared at the hour of the new reading: a river that rises as forecast is not far, one that stays is", () => {
    const at = Array.from({ length: 24 }, (_, h) => `2026-12-23T${String(h).padStart(2, "0")}:00:00-08:00`);
    const hourly = { CLEVER: { model: "CLEVER", issuedAt: "2026-12-23T08:00:00-08:00", series: { step: "1h", at, mid: at.map((_, h) => (h < 18 ? 10 : 30)) } } } as any;
    const starts = forecastStarts(hourly, NOW), evening = NOW + 6 * 3_600_000;           // noon, then 18:00
    expect([farModels(starts, NOW, 10), farModels(starts, evening, 30), farModels(starts, evening, 10)]).toEqual([[], [], ["CLEVER"]]);
    expect(farModels(forecastStarts(hourly, evening), evening, 10)).toEqual(["CLEVER"]);      // the same as a fresh computation
    expect(starts.flow.CLEVER).toHaveLength(12);                                            // to the end of the Centre's day, not past it
  });
});
