// T1841: a forecast that starts far from the gauge's reading is marked, so the app says that it is not sure. Only a model that is not put on
// the reading (CLEVER, ELF) can start far from it: COFFEE is scaled to it (`PEAK_MODELS`).
import { describe, expect, it } from "vitest";
import { forecastStarts, startsFar, stationChange } from "../src/gauges/change";

const NOW = Date.parse("2026-12-23T20:00:00Z");   // 12:00 on the Centre's clock
/** a daily run that stands at `flow` for five days from today */
const run = (model: string, flow: number) => ({ model, issuedAt: "2026-12-23T08:00:00-08:00", series: {
  step: "1d", at: ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"], mid: [flow, flow, flow, flow, flow] } });
const far = (runs: Record<string, number>, observed: number | null) => {
  const [per, source] = stationChange(Object.fromEntries(Object.entries(runs).map(([m, f]) => [m, run(m, f)])) as any, NOW, observed, null);
  return startsFar(forecastStarts(per, source), observed);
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
    expect([far({ CLEVER: 60 }, null), far({ CLEVER: 60 }, 0)]).toEqual([false, false]);
  });
});
