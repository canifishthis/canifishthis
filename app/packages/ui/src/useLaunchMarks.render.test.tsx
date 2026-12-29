/** (T1119) The browse map's launches are read the first time the map is near, once, and kept when it goes far out again. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { WaterSource } from "@app/data";
import { useLaunchMarks } from "./useLaunchMarks";

afterEach(cleanup);
const P = { kind: "launch", lon: -120, lat: 50, name: null, source: "osm", camp_sites: null, possibly_private: null };

describe("(T1119) useLaunchMarks", () => {
  it("asks nothing far out, reads once near, keeps the marks", async () => {
    const waterFacts = vi.fn(async () => ({ accessPoints: () => [P, P, { ...P, kind: "camp" }] }));
    const source = { waterFacts } as unknown as WaterSource;
    const h = renderHook(({ near }) => useLaunchMarks(source, near), { initialProps: { near: false } });
    expect([h.result.current, waterFacts.mock.calls.length]).toEqual([null, 0]);
    h.rerender({ near: true });
    await waitFor(() => expect(h.result.current).toEqual([P]));
    h.rerender({ near: false });
    expect([h.result.current, waterFacts.mock.calls.length]).toEqual([[P], 1]);
  });
  it("a release with no water facts has no marks", async () => {
    const waterFacts = vi.fn(async () => null);
    const h = renderHook(() => useLaunchMarks({ waterFacts } as unknown as WaterSource, true));
    await waitFor(() => expect(waterFacts).toHaveBeenCalled());
    expect(h.result.current).toBeNull();
  });
});
