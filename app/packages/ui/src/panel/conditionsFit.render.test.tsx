/**
 * (T1342, rule 32) DOES A GAUGE FIT THE SECTION, for the view strip: "none" only on a KNOWN no speaker; while it loads, on a failure
 * and with no section it is "unknown", never "none" (not asked is not none).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { speakerFit } from "@app/data";
import type { SectionId, StationId, WaterSource } from "@app/data";
import { setPrerenderAnswers } from "../async";
import { useConditionsFit } from "./conditions";

afterEach(cleanup);

const S = 1 as SectionId;
const src = (extra: Partial<WaterSource>) => ({ panelsFor: async () => new Map(), lakeStationsFor: async () => new Map(),
                                                gaugePoints: async () => [], ...extra } as unknown as WaterSource);

describe("useConditionsFit", () => {
  it("no panel and no lake station: none, once asked (unknown until then)", async () => {
    const { result } = renderHook(() => useConditionsFit(src({}), S));
    expect(result.current).toBe("unknown");
    await waitFor(() => expect(result.current).toBe("none"));
  });
  it("a station in its lake speaks: fits", async () => {
    const source = src({ lakeStationsFor: async () => new Map([[S, "08MG012" as StationId]]) });
    const { result } = renderHook(() => useConditionsFit(source, S));
    await waitFor(() => expect(result.current).toBe("fits"));
  });
  it("a failed read stays unknown, never none", async () => {
    const source = src({ lakeStationsFor: async () => { throw new Error("offline"); } });
    const { result } = renderHook(() => useConditionsFit(source, S));
    await new Promise((r) => setTimeout(r, 50));
    expect(result.current).toBe("unknown");
  });
  it("no section: unknown", async () => {
    const { result } = renderHook(() => useConditionsFit(src({}), null));
    await new Promise((r) => setTimeout(r, 50));
    expect(result.current).toBe("unknown");
  });
  it("a panel with no donors is none (with gauges and no area it still speaks), as the view's refusal says (the one decision, speakerFit)", async () => {
    const panel = (members: unknown[], areaKm2: number | null) => ({ kind: "panel" as const, panel: { members, areaKm2 } as never });
    expect([speakerFit(null), speakerFit(panel([], 10)), speakerFit(panel([{}], null)), speakerFit(panel([{}], 0)),
            speakerFit(panel([{}], 10)), speakerFit({ kind: "lake", station: "08MG012" as StationId })])
      .toEqual(["none", "none", "fits", "fits", "fits", "fits"]);
    const source = src({ panelsFor: async () => new Map([[S, { members: [], areaKm2: 10 } as never]]) });
    const { result } = renderHook(() => useConditionsFit(source, S));
    await waitFor(() => expect(result.current).toBe("none"));
  });
  it("in the SEO prerender it is unknown and asks nothing (the page goes plain, then grey once)", () => {
    const asked = new Map<string, () => Promise<unknown>>();
    setPrerenderAnswers({ answers: new Map([[`speaker:${S}`, { state: "ready", value: { speaker: null, name: null, at: null }, error: null }]]), asked });
    try {
      const { result } = renderHook(() => useConditionsFit(src({}), S));
      expect([result.current, asked.size]).toEqual(["unknown", 0]);
    } finally { setPrerenderAnswers(null); }
  });
});
