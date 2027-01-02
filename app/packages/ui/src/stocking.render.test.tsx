/** (T200) `useStocking`: asked only when a Facts page wants it, the copy at once, the newest after it, a bounded wait, a sync asks again. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { StockingFeed } from "@app/core";
import { useStocking } from "./stocking";

const feed = (newest: string) => ({ newest }) as StockingFeed;
const OLD = feed("2026-12-01"), NEW = feed("2026-12-07");
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
/** what a page reads of it, without the press that asks again */
const seen = (r: { current: ReturnType<typeof useStocking> }) => { const { again: _, ...v } = r.current; return v; };
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });

describe("(T200) the one stocking feed", () => {
  it("is not read until a Facts page or map wants it, and stays read after", async () => {
    const latest = vi.fn(async () => NEW), kept = vi.fn(() => null), source = { kept, latest, lost: () => false };
    const h = renderHook((p: { wanted: boolean }) => useStocking({ source, wanted: p.wanted }), { initialProps: { wanted: false } });
    await flush();
    expect([kept.mock.calls.length, latest.mock.calls.length, seen(h.result)]).toEqual([0, 0, { feed: null, loading: false, lost: false }]);
    h.rerender({ wanted: true });
    expect(seen(h.result)).toEqual({ feed: null, loading: true, lost: false });
    await flush();
    expect(seen(h.result)).toEqual({ feed: NEW, loading: false, lost: false });
    h.rerender({ wanted: false });
    expect(h.result.current.feed).toBe(NEW);
  });

  it("the device's copy is there at once, never waited for, and the newest takes its place", async () => {
    let answer = (_: StockingFeed) => {};
    const source = { kept: () => OLD, latest: () => new Promise<StockingFeed>((r) => { answer = r; }), lost: () => false };
    const h = renderHook(() => useStocking({ source, wanted: true }));
    expect(seen(h.result)).toEqual({ feed: OLD, loading: false, lost: false });
    answer(NEW);
    await flush();
    expect(h.result.current.feed).toBe(NEW);
  });

  it("with no copy it is waited for a second and a half, no longer", async () => {
    const source = { kept: () => null, latest: () => new Promise<null>(() => {}), lost: () => false };
    const h = renderHook(() => useStocking({ source, wanted: true }));
    act(() => { vi.advanceTimersByTime(1400); });
    expect(h.result.current.loading).toBe(true);
    act(() => { vi.advanceTimersByTime(200); });
    expect(seen(h.result)).toEqual({ feed: null, loading: false, lost: false });
  });

  it("a look (a tapped alert) shows the check's copy on a page that is already open, and asks again", async () => {
    let n = 0, hear = () => {};
    let device = OLD;
    const latest = vi.fn(() => (n ? new Promise<StockingFeed>(() => {}) : Promise.resolve(OLD))), source = { kept: () => device, latest, lost: () => false, looks: () => n, subscribe: (f: () => void) => { hear = f; return () => {}; } };
    const h = renderHook(() => useStocking({ source, wanted: true }));
    await flush();
    act(() => { n = 1; device = NEW; hear(); });
    await flush();
    expect(latest).toHaveBeenCalledTimes(2);
    expect(seen(h.result)).toEqual({ feed: NEW, loading: false, lost: false });   // on a slow line too: the check's copy, while the server is asked
  });

  it("a sync that found something new asks again", async () => {
    const latest = vi.fn(async () => NEW), source = { kept: () => null, latest, lost: () => false };
    const h = renderHook((p: { epoch: number }) => useStocking({ source, wanted: true, epoch: p.epoch }), { initialProps: { epoch: 0 } });
    await flush();
    h.rerender({ epoch: 1 });
    await flush();
    expect(latest).toHaveBeenCalledTimes(2);
  });

  it("lost on the way, it is asked for again by itself until it is in; a feed that is not there is not", async () => {
    let lost = true;
    const latest = vi.fn(async () => (lost ? null : NEW)), source = { kept: () => null, latest, lost: () => lost };
    const h = renderHook(() => useStocking({ source, wanted: true }));
    await flush();
    expect(seen(h.result)).toEqual({ feed: null, loading: false, lost: true });
    act(() => { vi.advanceTimersByTime(15_000); });
    // (T2211) said to be lost also while it is asked again, and no page waits for it then
    expect(seen(h.result)).toEqual({ feed: null, loading: false, lost: true });
    await flush();
    expect([latest.mock.calls.length, h.result.current.feed]).toEqual([2, null]);
    lost = false;
    act(() => { vi.advanceTimersByTime(30_000); });
    await flush();
    expect([latest.mock.calls.length, h.result.current.feed, h.result.current.lost]).toEqual([3, NEW, false]);
    const none = vi.fn(async () => null);
    renderHook(() => useStocking({ source: { kept: () => null, latest: none, lost: () => false }, wanted: true }));
    await flush();
    act(() => { vi.advanceTimersByTime(600_000); });
    await flush();
    expect([latest.mock.calls.length, none.mock.calls.length]).toEqual([3, 1]);
  });
  it("(T2211) a press asks again at once; a copy on the device is no loss", async () => {
    let lost = true;
    const latest = vi.fn(async () => (lost ? null : NEW)), h = renderHook(() => useStocking({ source: { kept: () => null, latest, lost: () => lost }, wanted: true }));
    await flush();
    expect(h.result.current.lost).toBe(true);
    lost = false;
    act(() => h.result.current.again());
    await flush();
    expect(seen(h.result)).toEqual({ feed: NEW, loading: false, lost: false });
    const kept = renderHook(() => useStocking({ source: { kept: () => OLD, latest: async () => OLD, lost: () => true }, wanted: true }));
    await flush();
    expect(seen(kept.result)).toEqual({ feed: OLD, loading: false, lost: false });
  });
});
