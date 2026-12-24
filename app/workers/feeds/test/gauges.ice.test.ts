// T1845: ice lifts the water at a gauge, and the source does not say so. Water at the freezing point with a high reading is not ranked.
import { describe, expect, it } from "vitest";
import { iceGate } from "../src/gauges/publish";

const entry = (over: Record<string, unknown> = {}) => ({
  percentile: 0.95, parameter: "discharge", reports: ["discharge", "level"], discharge: 0.95, level: 0.9, observedAt: "2026-12-23T08:00:00-08:00",
  temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true, ...over });
const iced = (over: Record<string, unknown>) => iceGate(entry(over) as Record<string, unknown>).ice ?? false;

describe("T1845: a gauge in ice water", () => {
  it("loses its ranks, and keeps what it reports and when", () => {
    expect(iceGate(entry())).toEqual({ percentile: null, parameter: "discharge", reports: ["discharge", "level"], ice: true, observedAt: "2026-12-23T08:00:00-08:00",
      temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true });
  });
  it("is water of 0.5 °C or colder whose flow ranks in the highest quarter; anything else is as before", () => {
    expect([0.5, 0.6, -0.1].map((temperatureC) => iced({ temperatureC }))).toEqual([true, false, true]);
    expect([0.75, 0.74].map((discharge) => iced({ discharge }))).toEqual([true, false]);
    expect(iced({ temperatureC: undefined })).toBe(false);
    const warm = entry({ temperatureC: 4 });
    expect(iceGate(warm)).toBe(warm);
  });
  it("a gauge that reports no flow goes by its level; one whose flow has no record says nothing by its level", () => {
    const level = { discharge: undefined, parameter: "level", percentile: 0.9 };
    expect([iced({ ...level, reports: ["level"] }), iced(level)]).toEqual([true, false]);
  });
  it("a forecast put on the reading goes with it; one that stands on its own stays, and the change keeps its ratio", () => {
    const out = iceGate(entry({
      ahead: { 1: { discharge: 0.9, model: "CLEVER+COFFEE" }, 2: { discharge: 0.4, model: "CLEVER" }, 3: { discharge: 0.4, level: 0.9, model: "CLEVER", levelModel: "COFFEE" } },
      aheadDays: { from: "2026-12-24", discharge: [0.9, 0.4], model: ["CLEVER+COFFEE", "CLEVER"] },
      change: { discharge: 2.2, models: ["CLEVER"], ratio: 1.5, percentile: 0.97 } }) as Record<string, unknown>);
    expect([out.ahead, out.aheadDays, out.change]).toEqual([{ 2: { discharge: 0.4, model: "CLEVER" } },
      { from: "2026-12-24", discharge: [null, 0.4], model: [null, "CLEVER"] }, { discharge: 2.2, models: ["CLEVER"], ratio: 1.5 }]);
    const none = iceGate(entry({ ahead: { 1: { discharge: 0.9, model: "COFFEE" } }, aheadDays: { from: "2026-12-24", discharge: [0.9], model: ["COFFEE"] } }) as Record<string, unknown>);
    expect(["ahead" in none, "aheadDays" in none]).toEqual([false, false]);
  });
});
