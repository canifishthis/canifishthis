// T1904 (r46-cond-3): ELF knows no rain, and it alone gives a level. A river in flood was "Normal" for Saturday under Level, and
// "Far higher than normal" under Flow.
import { describe, expect, it } from "vitest";
import { forecastPercentiles } from "../src/gauges/publish";
import bands from "./fixtures/t1278-elk-08HD018.json";

const NOW = Date.parse("2026-12-24T20:00:00Z");   // 12:00 on the Centre's clock
const at = ["2026-12-24", "2026-12-25", "2026-12-26"];
const run = (model: string, series: Record<string, number[]>) => ({ model, issuedAt: "2026-12-24T08:00:00-08:00", series: { step: "1d", at, ...series } });
const ahead = (runs: Record<string, Record<string, number[]>>) =>
  forecastPercentiles(Object.fromEntries(Object.entries(runs).map(([m, s]) => [m, run(m, s)])) as any, { discharge: bands.discharge, level: bands.discharge }, NOW, { discharge: 200, level: 200 });
const ranked = (days: Record<string, any>) => Object.fromEntries(Object.entries(days).map(([n, d]) => [n, ["discharge", "level"].filter((q) => q in d).join("+") + ` ${d.model}`]));

describe("T1904: a coming day's level by ELF alone is not ranked", () => {
  // MUTATION: rank it again -> each day has "discharge+level"
  it("where a flood forecast gives the flow of the day, only the flow is", () => {
    expect(ranked(ahead({ CLEVER: { mid: [200, 190, 180] }, ELF: { mid: [200, 40, 20], level_mid: [200, 40, 20] } }))).toEqual({ 1: "discharge CLEVER", 2: "discharge CLEVER" });
  });
  it("where the gauge has no flow forecast at all, the day is not there", () => {
    expect(ahead({ ELF: { level_mid: [200, 40, 20] } })).toEqual({});
  });
  it("a level from a forecast that knows the rain is still ranked", () => {
    expect(ranked(ahead({ CLEVER: { mid: [200, 190, 180], level_mid: [200, 190, 180] } }))).toEqual({ 1: "discharge+level CLEVER", 2: "discharge+level CLEVER" });
  });
});
