import { describe, expect, it } from "vitest";
import type { Panel, PanelMember, StationId } from "./index";
import { usualShares } from "./panel";

const m = (station: string, areaKm2: number, over: Partial<PanelMember> = {}): PanelMember =>
  ({ station: station as StationId, role: "up", areaKm2, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true, ...over }) as PanelMember;

describe("usualShares (T1560)", () => {
  it("is the panel's core only, shares summing to 1, the nearer-sized gauge heavier", () => {
    const panel: Panel = { areaKm2: 100, members: [m("A", 100), m("B", 90000), m("C", 120), m("D", 150), m("E", 110)] };
    const s = usualShares(panel);
    expect([...s.keys()]).toEqual(["A", "B", "C", "D"]);            // E is reserve: not in the headline's core
    expect([...s.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(s.get("A" as StationId)!).toBeGreaterThan(s.get("B" as StationId)!);
  });
  it("a member with a record too short to rank weighs 0 and is left out; no catchment area: none", () => {
    expect([...usualShares({ areaKm2: 100, members: [m("A", 100), m("S", 100, { years: { discharge: 1, level: 1 } })] }).keys()]).toEqual(["A"]);
    expect(usualShares({ areaKm2: null, members: [m("A", 100)] }).size).toBe(0);
  });
});
