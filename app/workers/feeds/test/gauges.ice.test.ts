// T1845: ice lifts the water at a gauge, and the source does not say so. Water at the freezing point with a high reading is not ranked.
import { describe, expect, it } from "vitest";
import { iceGate } from "../src/gauges/publish";

const entry = (over: Record<string, unknown> = {}) => ({
  percentile: 0.95, parameter: "discharge", reports: ["discharge", "level"], discharge: 0.95, level: 0.9, observedAt: "2026-12-23T08:00:00-08:00",
  temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true, ...over });
const NOW = Date.parse("2026-12-23T17:00:00Z"), gate = (e: object, before: object | null = null, far: string[] = []) => iceGate(e as Record<string, unknown>, before as never, NOW, far);
const iced = (over: Record<string, unknown>, before: object | null = null) => gate(entry(over), before).ice ?? false;

describe("T1845: a gauge in ice water", () => {
  it("loses its ranks, and keeps what it reports and when", () => {
    expect(gate(entry())).toEqual({ percentile: null, parameter: "discharge", reports: ["discharge", "level"], ice: true, iceAt: "2026-12-23T08:00:00-08:00", observedAt: "2026-12-23T08:00:00-08:00",
      temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true });
  });
  it("is water of 0.5 °C or colder whose flow ranks in the highest quarter; anything else is as before", () => {
    expect([0.5, 0.6, -0.1].map((temperatureC) => iced({ temperatureC }))).toEqual([true, false, true]);
    expect([0.75, 0.74].map((discharge) => iced({ discharge, level: 0.5 }))).toEqual([true, false]);
    expect(iced({ temperatureC: undefined })).toBe(false);
    const warm = entry({ temperatureC: 4 });
    expect(gate(warm)).toBe(warm);
  });
  it("the higher of its two ranks decides: a level can be all that is compared, or all that is high", () => {
    expect([iced({ discharge: undefined }), iced({ discharge: 0.4 }), iced({ discharge: 0.4, level: undefined })]).toEqual([true, true, false]);
  });
  it("stays marked over a missed temperature for a day, and until the water is clearly warmer", () => {
    const was = (iceAt: string) => ({ ice: true, iceAt }), today = was("2026-12-23T00:00:00-08:00");
    expect([iced({ temperatureC: undefined }, today), iced({ temperatureC: undefined }, was("2026-12-22T00:00:00-08:00"))]).toEqual([true, false]);
    expect([0.6, 1, 1.1].map((temperatureC) => iced({ temperatureC }, today))).toEqual([true, true, false]);
    expect(gate(entry({ temperatureC: undefined, temperatureAt: undefined }), today).iceAt).toBe("2026-12-23T00:00:00-08:00");
  });
  // MUTATION: keep CLEVER whatever it starts from -> the Chilcotin: no answer today, "Far higher than normal" tomorrow (r46-cond-1)
  it("(T1903) a forecast that begins at the reading goes with it too: today and tomorrow say the same", () => {
    const said = entry({ ahead: { 1: { discharge: 0.95, model: "CLEVER" }, 2: { discharge: 0.9, model: "CLEVER+COFFEE" }, 3: { level: 0.9, model: "ELF" } } });
    expect(gate(said).ahead).toEqual({});
    expect(gate(said, null, ["CLEVER"]).ahead).toEqual({ 1: { discharge: 0.95, model: "CLEVER" } });
  });
  it("a forecast put on the reading goes with it; one that starts far from it stays, and the change keeps its ratio", () => {
    const out = gate(entry({
      ahead: { 1: { discharge: 0.9, model: "CLEVER+COFFEE" }, 2: { discharge: 0.4, model: "CLEVER" }, 3: { discharge: 0.4, level: 0.9, model: "CLEVER", levelModel: "COFFEE" } },
      aheadDays: { from: "2026-12-24", discharge: [0.9, 0.4], model: ["CLEVER+COFFEE", "CLEVER"] },
      change: { discharge: 2.2, models: ["CLEVER"], ratio: 1.5, percentile: 0.97 } }), null, ["CLEVER"]);
    expect([out.ahead, out.aheadDays, out.change]).toEqual([{ 2: { discharge: 0.4, model: "CLEVER" } },
      { from: "2026-12-24", discharge: [null, 0.4], model: [null, "CLEVER"] }, { discharge: 2.2, models: ["CLEVER"], ratio: 1.5 }]);
    const none = gate(entry({ ahead: { 1: { discharge: 0.9, model: "COFFEE" } }, aheadDays: { from: "2026-12-24", discharge: [0.9], model: ["COFFEE"] } }));
    expect([none.ahead, "aheadDays" in none]).toEqual([{}, false]); // empty, never absent: that would say "no past years"
  });
});
