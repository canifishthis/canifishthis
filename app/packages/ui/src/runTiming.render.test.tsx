/** (T624, replaces T620 G10) Runs' day is its own: opens on today, nothing the map does moves it, scrubbing is Runs' alone. */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { pentadOf } from "@app/core";
import type { ReactNode } from "react";
import { NetContext, NO_NET } from "./net";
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

describe("(T1673) Runs left open past midnight", () => {
  it("a day nobody scrubbed follows today; a scrubbed day stays", () => {
    const later = new Date(NOW.getTime() + 6 * 86400000);
    expect(pentadOf(later)).not.toBe(pentadOf(NOW));
    const at = (now: Date) => ({ source: null, wanted: true, paired: true, tiles: null, now });
    const left = renderHook((p: { now: Date }) => useRunTiming(at(p.now)), { initialProps: { now: NOW } });
    left.rerender({ now: later });
    expect(left.result.current.pentad).toBe(pentadOf(later));
    act(() => left.result.current.setPentad(10));
    left.rerender({ now: new Date(later.getTime() + 6 * 86400000) });
    expect(left.result.current.pentad).toBe(10);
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

  it("(T733) a first ask after syncs found feeds moved (epoch past 0) draws the read-ahead first, then checks it fresh once behind it", async () => {
    const args: unknown[] = [];
    const answers = [{ facts: null, from: "live" }, { facts: null, from: "live" }, { facts: null, from: "live" }];
    const source = { latest: async (a?: unknown) => { args.push(a); return answers[args.length - 1] as never; } };
    const { result, rerender } = renderHook((p: { epoch: number }) =>
      useRunTiming({ source, wanted: true, paired: true, tiles: "a.1", epoch: p.epoch, now: NOW }), { initialProps: { epoch: 3 } });
    await act(async () => {});
    await act(async () => {});
    // the held answer first (no network wait), then one fresh check; the tab shows the first while the check runs
    expect(args).toEqual([{ handles: "a", fresh: false }, { handles: "a", fresh: true }]);
    expect(result.current.loading).toBe(false);
    rerender({ epoch: 4 });                                              // a sync while the tab is in use: fresh, as before
    await act(async () => {});
    expect(args).toEqual([{ handles: "a", fresh: false }, { handles: "a", fresh: true }, { handles: "a", fresh: true }]);
  });

  it("(T2002) the saved copy stands on a slow line, and the new one takes its place when it comes", async () => {
    const [old, next] = [{ handles: "a", slots: ["Steelhead"], defaultSlot: 0 }, { handles: "a", slots: ["Steelhead"], defaultSlot: 0 }];
    let come: (v: unknown) => void = () => {};
    const source = { latest: async () => ({ facts: old, from: "capture", coming: new Promise((r) => { come = r; }) }) as never };
    const { result } = renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles: "a.1", now: NOW }));
    await act(async () => {});
    expect([result.current.loading, result.current.facts === (old as unknown), result.current.captured]).toEqual([false, true, true]);
    await act(async () => { come({ facts: next, from: "live" }); });
    expect([result.current.facts === (next as unknown), result.current.captured]).toEqual([true, false]);
  });
  it("(T733) on epoch 0 (nothing synced yet) the first ask is the only one: no recheck", async () => {
    const args: unknown[] = [];
    const source = { latest: async (a?: unknown) => { args.push(a); return { facts: null, from: "live" } as never; } };
    renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles: "a.1", epoch: 0, now: NOW }));
    await act(async () => {});
    await act(async () => {});
    expect(args).toEqual([{ handles: "a", fresh: false }]);
  });

  it("(T1446) keyed tiles: it asks for the handles the caller names (the release's), never the tiles' key prefix", async () => {
    const args: unknown[] = [];
    const source = { latest: async (a?: unknown) => { args.push(a); return null; } };
    renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles: "ab12cd34ef56ab12.1", handles: "70ae251e968ca3b2", now: NOW }));
    await act(async () => {});
    expect(args).toEqual([{ handles: "70ae251e968ca3b2", fresh: false }]);
  });
});

describe("(T1682) run timing that could not be read", () => {
  it("is asked again when the line comes back, and on Try again: its source says it with a null, never a throw", async () => {
    let asks = 0, offline = true;
    const source = { latest: async () => { asks += 1; return null; } };
    const wrapper = ({ children }: { children: ReactNode }) =>
      <NetContext.Provider value={{ ...NO_NET, mode: { low: false, why: null, offline } }}>{children}</NetContext.Provider>;
    const { result, rerender } = renderHook(() => useRunTiming({ source, wanted: true, paired: true, tiles: "a.1", epoch: 0, now: NOW }), { wrapper });
    await act(async () => {});
    expect([result.current.problem, asks]).toEqual(["failed", 1]);
    offline = false; rerender();
    await act(async () => {});
    expect(asks).toBe(2);
    await act(async () => result.current.again());
    expect(asks).toBe(3);
  });
});
