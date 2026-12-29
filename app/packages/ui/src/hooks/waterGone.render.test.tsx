/** (T2096) `useWaterGone`: gone only when the release was read and does not hold the water; a read that failed is asked again. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ItemId, WaterSource } from "@app/data";
import { RETRY_WAITS_MS } from "../askAgain";
import { useWaterGone } from "./water";

const GONE = "gnis:9" as ItemId, HELD = "gnis:1" as ItemId;
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("(T2096) useWaterGone", () => {
  it("a step from a gone water to one the app has never says gone for it, not for one render", async () => {
    const source = { water: async (i: ItemId) => (i === HELD ? { item: i } : null) } as unknown as WaterSource;
    const seen: [ItemId | null, boolean][] = [];
    const { rerender } = renderHook(({ item }: { item: ItemId | null }) => { seen.push([item, useWaterGone(source, item)]); }, { initialProps: { item: GONE as ItemId | null } });
    await waitFor(() => expect(seen.at(-1)).toEqual([GONE, true]));
    for (const item of [HELD, null]) { rerender({ item }); await act(async () => {}); }
    expect(seen.filter(([i, gone]) => i !== GONE && gone)).toEqual([]);
    expect(seen[0]).toEqual([GONE, false]);
  });

  it("a read that fails is not gone; asked again, its answer counts", async () => {
    vi.useFakeTimers();
    let broken = true;
    const source = { water: async () => { if (broken) throw new Error("no signal"); return null; } } as unknown as WaterSource;
    const { result } = renderHook(() => useWaterGone(source, GONE));
    await act(async () => {});
    expect(result.current).toBe(false);
    broken = false;
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_WAITS_MS[0]! + 10); });
    expect(result.current).toBe(true);
  });
});
