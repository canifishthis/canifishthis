/**
 * (T1342, rule 32) DOES A GAUGE FIT THE SECTION, for the view strip: "none" only on a KNOWN no speaker; while it loads, on a failure
 * and with no section it is "unknown", never "none" (not asked is not none).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { SectionId, StationId, WaterSource } from "@app/data";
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
});
