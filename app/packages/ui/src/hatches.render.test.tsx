/** (T2172) `useHatches`: a river asks for its own middle point, a lake asks nothing, and a failed read is a failure, never a river told with the wrong dates. */
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { ItemId } from "@app/data";
import { useHatches } from "./hatches";

const stream = { mouth_elev: 300, source_rise: 500, length: 20 }, item = "gnis:1" as ItemId;
const ask = (waterPoint: () => Promise<{ lat: number; lon: number } | null>, w: Partial<Parameters<typeof useHatches>[1]> = {}) => {
  const source = { waterPoint: vi.fn(waterPoint) };
  return { source, ...renderHook(() => useHatches(source, { item, kind: "stream", stream, ...w })) };
};

describe("useHatches", () => {
  it("a river is loading until its point is in, then has the dates of its spring", async () => {
    const { result, source } = ask(async () => ({ lat: 50, lon: -120 }));
    expect(result.current.state).toBe("loading");
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(source.waterPoint).toHaveBeenCalledWith(item);
    expect(result.current.value?.note).toMatch(/^Some dates are for rivers with a (warm|cool|cold) spring, like this one\.$/);
  });
  it("a river with no point, and one with no facts, say that the dates are not its own", async () => {
    const { result } = ask(async () => null);
    await waitFor(() => expect(result.current.state).toBe("ready"));
    const bare = ask(async () => null, { stream: null });
    expect([result.current.value?.note, bare.result.current.value?.note]).toEqual(Array(2).fill("Usual dates for B.C. rivers, not checked on this river."));
    expect(bare.source.waterPoint).not.toHaveBeenCalled();
  });
  it("a lake asks nothing; an unnamed stream has none", () => {
    const l = ask(async () => null, { kind: "lake", stream: null }), u = ask(async () => null, { item: null });
    expect([l.result.current.value?.note, u.result.current.value]).toEqual(["Usual dates, most of them for Interior lakes, not checked on this lake.", null]);
    expect([l.source.waterPoint, u.source.waterPoint].map((f) => f.mock.calls.length)).toEqual([0, 0]);
  });
  it("a failed read is failed", async () => {
    const { result } = ask(async () => { throw new Error("no geo"); });
    await waitFor(() => expect(result.current.state).toBe("failed"));
    expect(result.current.value).toBeNull();
  });
});
