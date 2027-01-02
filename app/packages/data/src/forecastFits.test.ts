// T1866: the Harrison. Its own gauges have a reading and no forecast; a creek with a small part of its land has both.
import { describe, expect, it } from "vitest";
import { answerFrom, panelStanding, type Panel, type StationId } from "./index";

const member = (station: string, areaKm2: number, sameRiver: boolean) =>
  ({ station: station as StationId, role: "up" as const, areaKm2, years: { discharge: 30, level: 30 }, regulated: false, sameRiver });
const river = (creekKm2: number): Panel => ({ areaKm2: 8000, members: [member("OWN", 7900, true), member("CREEK", creekKm2, false)] });
const INDEX = { stations: {
  OWN: { percentile: 0.4, discharge: 0.4, parameter: "discharge" },
  CREEK: { percentile: 0.5, discharge: 0.5, parameter: "discharge", ahead: { 3: { discharge: 0.98, model: "CLEVER" } }, change: { discharge: 0.9, dir: "rise", ratio: 6 } },
} } as never;

describe("T1866: a creek's forecast on the river it flows into", () => {
  it.each([3, "change"] as const)("is refused at %s where the creek has 8% of the land; the map has no colour there", (horizon) => {
    expect(answerFrom(river(640), INDEX, "discharge", horizon).answer).toEqual({ ok: false, why: "forecast-elsewhere" });
    expect(panelStanding(river(640), INDEX, "discharge", horizon)).toBe(-0.01);
  });
  it("stands where the creek has a fifth of the land, on the sheet and on the map alike", () => {
    const { answer } = answerFrom(river(1600), INDEX, "discharge", 3);
    expect(answer.ok && answer.value.percentile).toBe(panelStanding(river(1600), INDEX, "discharge", 3));
    expect(answer.ok).toBe(true);
  });
  it("counts every gauge with a forecast, also one that the answer leaves out: the same two creeks answer on a day and under Change", () => {
    // Puntledge, 2026-12-24: together a quarter of the land, the first alone less than a fifth; under Change they say opposite things
    const two: Panel = { areaKm2: 629, members: [member("BROWNS", 124.7, false), member("DOVE", 30.9, false)] };
    const idx = { stations: { BROWNS: { discharge: 0.9, ahead: { 3: { discharge: 0.9 } }, change: { discharge: 0.88 } },
                              DOVE: { discharge: 0.9, ahead: { 3: { discharge: 0.8 } }, change: { discharge: 0.13 } } } } as never;
    expect(([3, "change"] as const).map((h) => { const a = answerFrom(two, idx, "discharge", h).answer; return a.ok || a.why; })).not.toContain("forecast-elsewhere");
  });
  it("leaves the reading now as it was", () => {
    expect(answerFrom(river(640), INDEX, "discharge", 0).answer.ok).toBe(true);
  });
});

// MUTATION PIN (T2213, clogic-7): the Duncan had the Lardeau's colours on every day ahead, and its gauge's page said "The dam controls the flow"
describe("(T2213) a river whose own gauge stands below a dam that can't be told", () => {
  const at = (warns: string, sameRiver = true) => { const p = river(1600); return [{ ...p, members: [{ ...p.members[0]!, sameRiver }, p.members[1]!] } as Panel,
    { stations: { ...(INDEX as { stations: object }).stations, OWN: { percentile: 0.4, discharge: 0.4, parameter: "discharge", dam: { kind: "dam", warns } } } } as never] as const; };
  it.each([3, "change"] as const)("has no answer at %s from another river's forecast, on the page and on the map; today stays", (horizon) => {
    const [panel, idx] = at("no");
    expect(answerFrom(panel, idx, "discharge", horizon).answer).toEqual({ ok: false, why: "no-forecast" });
    expect(panelStanding(panel, idx, "discharge", horizon)).toBe(-0.01);
    expect(answerFrom(panel, idx, "discharge", 0).answer.ok).toBe(true);
  });
  it("a dam that can be told, or one on another river, takes nothing away", () => {
    for (const [panel, idx] of [at("well"), at("no", false)]) expect(answerFrom(panel, idx, "discharge", 3).answer.ok).toBe(true);
  });
});
