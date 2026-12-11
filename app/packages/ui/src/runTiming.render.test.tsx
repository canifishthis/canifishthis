/** (T624, replaces T620 G10) Runs' day is its own: opens on today, nothing the map does moves it, scrubbing is Runs' alone. */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { pentadOf } from "@app/core";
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

describe("(T552 item 5) Runs asks again for a new release", () => {
  it("the tiles changing (a release applied in the running app) or a sync epoch asks the source once more", async () => {
    let asks = 0;
    const args: unknown[] = [];
    const source = { latest: async (a?: unknown) => { asks += 1; args.push(a); return null; } };
    const { rerender } = renderHook((p: { tiles: string; epoch: number }) =>
      useRunTiming({ source, wanted: true, paired: true, tiles: p.tiles, epoch: p.epoch, now: NOW }), { initialProps: { tiles: "a.1", epoch: 0 } });
    await act(async () => {});
    rerender({ tiles: "a.1", epoch: 0 });
    await act(async () => {});
    expect(asks).toBe(1);
    rerender({ tiles: "b.1", epoch: 0 });
    await act(async () => {});
    rerender({ tiles: "b.1", epoch: 1 });
    await act(async () => {});
    expect(asks).toBe(3);
    // the asker names the handles of the tiles it holds (no parent effect), and a sync epoch asks fresh
    expect(args).toEqual([{ handles: "a", fresh: false }, { handles: "b", fresh: false }, { handles: "b", fresh: true }]);
  });

  it("(T733) a first ask after syncs found feeds moved (epoch already past 0) takes the read-ahead; only a later sync asks fresh", async () => {
    const args: unknown[] = [];
    const source = { latest: async (a?: unknown) => { args.push(a); return null; } };
    const { rerender } = renderHook((p: { epoch: number }) =>
      useRunTiming({ source, wanted: true, paired: true, tiles: "a.1", epoch: p.epoch, now: NOW }), { initialProps: { epoch: 3 } });
    await act(async () => {});
    rerender({ epoch: 4 });
    await act(async () => {});
    expect(args).toEqual([{ handles: "a", fresh: false }, { handles: "a", fresh: true }]);
  });

  it("(T1446) keyed tiles: it asks for the handles the caller names (the release's), never the tiles' key prefix", async () => {
    const args: unknown[] = [];
    const source = { latest: async (a?: unknown) => { args.push(a); return null; } };
    renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles: "ab12cd34ef56ab12.1", handles: "70ae251e968ca3b2", now: NOW }));
    await act(async () => {});
    expect(args).toEqual([{ handles: "70ae251e968ca3b2", fresh: false }]);
  });
});
