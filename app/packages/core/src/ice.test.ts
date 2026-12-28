// T1845: a gauge in ice water, said the same way in every place that names it.
import { describe, expect, it } from "vitest";
import { donorCounted, donorReads, donorSilent, donorState } from "./conditions";
import { donorMapLabel } from "./routeMap";
import { quietWord } from "./gaugeSide";

const iced = { percentile: null, ice: true as const, observedAt: "2026-12-24T08:00:00-08:00" };
const now = Date.parse("2026-12-24T09:00:00-08:00");

describe("a gauge in ice water (T1845)", () => {
  it("reports, is not ranked and does not count", () => {
    expect(donorState(iced, { now })).toEqual({ kind: "ice" });
    expect([donorSilent(iced, { now }), donorCounted({ ...iced, weight: 0 } as never)]).toEqual([false, false]);
    expect(donorReads(iced, { now })).toBe("Ice can make this reading too high. The app does not use it.");
    expect(donorMapLabel(iced as never, { now })).toBe("ice, not used");
    expect([quietWord(["ice"], 0), quietWord(["ice", "quiet"], 0)]).toEqual(["with ice, not used", "not reporting, or not compared with past years"]);
  });
  it("says nothing of a day ahead: a forecast is not the iced reading", () => {
    expect(donorState(iced, { now, horizon: 3 }).kind).toBe("no-forecast");
  });
});
