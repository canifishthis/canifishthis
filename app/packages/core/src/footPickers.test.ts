/**
 * (T1189) The foot pickers' words, whole, and the Info picker's rule: a segment appears from its data being present.
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_PICKER, INFO_PICKER, conditionsOptionOn, conditionsOptionPress, infoSegments, type ConditionsOption, type ConditionsPicked } from "./footPickers";
import { SALMON_WORDS } from "./salmon";

describe("the foot pickers", () => {
  it("Conditions: Flow | Level | Temp | Change (T1401); Info's words; the Rules picker: Game fish | Salmon (owner 2026-11-28)", () => {
    expect(CONDITIONS_PICKER.options.map((o) => [o.key, o.chip])).toEqual([["discharge", "Flow"], ["level", "Level"], ["temperature", "Temp"], ["change", "Change"]]);
    // (T2006, Dawson 2026-12-25) heard as it opens ("Expected change, next 10 days"), never as the days' own arrows
    expect(CONDITIONS_PICKER.options.map((o) => o.said).at(-1)).toBe("Change: how much the flow is expected to rise or fall in the next 10 days");
    expect(INFO_PICKER.segments.runs.said).toBe("Runs: when fish come in from the sea");
    expect(Object.entries(INFO_PICKER.segments).map(([k, v]) => [k, v.chip])).toEqual([["runs", "Runs"], ["stocked", "Stocked"], ["depth", "Depth"]]);
    expect([SALMON_WORDS.toggle.rail.standard, SALMON_WORDS.toggle.rail.salmon]).toEqual(["Game fish", "Salmon"]);
  });

  it("a segment is drawn only when its data is present: one, two or three, always in the one order", () => {
    const has = (runs: boolean, stocked: boolean, depth: boolean) => infoSegments({ runs, stocked, depth });
    expect([has(true, false, false), has(true, false, true), has(true, true, false), has(true, true, true), has(false, true, true), has(false, false, false)])
      .toEqual([["runs"], ["runs", "depth"], ["runs", "stocked"], ["runs", "stocked", "depth"], ["stocked", "depth"], []]);
  });

  it("(lane ii) Depth appears with Runs only from the release carrying depth tint data; Stocked stays absent (no stocking in any release)", () => {
    // the Info foot asks `infoSegments({ runs, stocked: false, depth: releaseHasDepthTint(..) })`
    const info = (depth: boolean) => infoSegments({ runs: true, stocked: false, depth });
    expect([info(false), info(true)]).toEqual([["runs"], ["runs", "depth"]]);
  });

  it("(T1304, T1401) one segment is lit; Change is Flow on the Change horizon, and a tap on Flow is the way back to Now", () => {
    const keys = CONDITIONS_PICKER.options.map((o) => o.key) as ConditionsOption[];
    const lit = (at: ConditionsPicked) => keys.filter((k) => conditionsOptionOn(k, at));
    expect([lit({ quantity: "discharge", horizon: 0 }), lit({ quantity: "discharge", horizon: 3 }), lit({ quantity: "discharge", horizon: "change" }),
            lit({ quantity: "level", horizon: "change" }), lit({ quantity: "temperature", horizon: 2 })])
      .toEqual([["discharge"], ["discharge"], ["change"], ["level"], ["temperature"]]);
    expect(conditionsOptionPress("change", { quantity: "level", horizon: 2 })).toEqual({ quantity: "discharge", horizon: "change" });
    expect(conditionsOptionPress("discharge", { quantity: "discharge", horizon: "change" })).toEqual({ quantity: "discharge", horizon: 0 });
    expect(conditionsOptionPress("discharge", { quantity: "level", horizon: 3 })).toEqual({ quantity: "discharge", horizon: 3 });
    expect(conditionsOptionPress("level", { quantity: "discharge", horizon: "change" })).toEqual({ quantity: "level", horizon: 0 });   // (T2103) Level shows the level now
    expect(conditionsOptionPress("temperature", { quantity: "discharge", horizon: "change" })).toEqual({ quantity: "temperature", horizon: 0 });
    expect(conditionsOptionPress("level", { quantity: "discharge", horizon: 3 })).toEqual({ quantity: "level", horizon: 3 });
  });
});
