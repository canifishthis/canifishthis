import { describe, expect, it } from "vitest";
import type { PanelRoute, SectionId, StationId } from "@app/data";
import type { GaugeTrace } from "@app/core";
import { headTrace } from "./headTrace";

const st = (s: string) => s as StationId;
const matched: GaugeTrace = { station: "08MF075", stationName: "Lower Kent", trust: "own" as never, path: [1 as never], metres: 400,
                              reachMagnitude: 1, gaugeMagnitude: 1, lon: -122, lat: 49 };
const routes = [
  { station: st("08KA004"), name: "Hansard", lon: -121, lat: 53, role: "up", path: [7 as SectionId, 8 as SectionId] },
  { station: st("08MF075"), name: "Lower Kent", lon: -122, lat: 49, role: "down", path: [1 as SectionId] },
] as PanelRoute[];

describe("headTrace (T1560)", () => {
  it("today: always the matched gauge, with its facts", () => {
    expect(headTrace("today", st("08KA004"), matched, routes)).toEqual({ trace: matched, facts: true });
  });
  it("x: the headline's route; facts only where the headline is the matched gauge", () => {
    const other = headTrace("x", st("08KA004"), matched, routes);
    expect(other.trace?.station).toBe("08KA004");
    expect(other.trace?.path).toEqual([7, 8]);
    expect(other.facts).toBe(false);
    expect(headTrace("x", st("08MF075"), matched, routes)).toEqual({ trace: matched, facts: true });
  });
  it("y: the headline's route, never facts", () => {
    expect(headTrace("y", st("08MF075"), matched, routes)).toMatchObject({ facts: false, trace: { station: "08MF075" } });
  });
  it("a headline with no drawable route draws nothing", () => {
    expect(headTrace("y", st("08ZZ999"), matched, routes)).toEqual({ trace: null, facts: false });
  });
});
