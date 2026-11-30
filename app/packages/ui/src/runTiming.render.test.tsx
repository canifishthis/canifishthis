/** (T624, replaces T620 G10) Runs' day is its own: opens on today, nothing the map does moves it, scrubbing is Runs' alone. */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { pentadOf, type RunTimingFacts } from "@app/core";
import type { RunTimingSource } from "@app/data";
import { useRunTiming } from "./runTiming";

afterEach(cleanup);
const NOW = new Date(2026, 10, 10);

describe("Runs' day", () => {
  it("opens on today and holds a scrub; a new render (the map's day moving elsewhere) never moves it", () => {
    const { result, rerender } = renderHook(() => useRunTiming({ source: null, wanted: true, paired: true, tiles: null, now: NOW }));
    expect(result.current.pentad).toBe(pentadOf(NOW));
    act(() => result.current.setPentad(10));
    rerender();
    expect(result.current.pentad).toBe(10);
    expect(result.current.today).toBe(pentadOf(NOW));
  });
});

describe("(T1316) a data update with the app open", () => {
  it("goes feed -> loading -> feed on the new atlas, with no 'stale' between", async () => {
    const asked: (string | null | undefined)[] = [];
    const facts = (h: string) => ({ handles: h, slots: ["Steelhead"], defaultSlot: 0 }) as unknown as RunTimingFacts;
    const source: RunTimingSource = { latest: async (h) => { asked.push(h); return { facts: facts(h ?? ""), from: "live" }; } };
    let tiles = "h1.b1";
    const { result, rerender } = renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles, now: NOW }));
    await waitFor(() => expect(result.current.facts?.handles).toBe("h1"));
    const seen: (string | null)[] = [];
    tiles = "h2.b2";
    rerender();
    seen.push(result.current.problem);
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.facts?.handles).toBe("h2"));
    seen.push(result.current.problem);
    expect(seen).toEqual([null, null]);
    expect(asked).toEqual(["h1", "h2"]);
  });
});
