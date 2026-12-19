/**
 * CAN THE SATELLITE IMAGERY BE REACHED (owner 2026-10-21: satellite is online-only). The device's word where it has
 * one (the web; a phone through NetInfo), an imagery tile failing, and a probe of one tile — the only signal on a phone
 * whose NetInfo module is not linked, and on any phone the recheck while up (its map reports no failed tile). The hook
 * only reports; `mapModes` decides the ground from it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ProbeAnswer } from "@app/core";
import { useImageryReach, type Connectivity, type ImageryReachInput } from "./imagery";

/** A device that can say whether it is online, and change its mind: the web, or a phone through NetInfo
 *  (`probeWhileUp`: its map reports no failed tile). */
function webDevice(online = true, probeWhileUp = false) {
  let cb: ((on: boolean) => void) | null = null;
  const c: Connectivity = {
    watches: true,
    probeWhileUp,
    online: () => online,
    subscribe: (on) => { cb = on; return () => { cb = null; }; },
  };
  return { c, set: (on: boolean) => { online = on; act(() => cb?.(on)); } };
}
/** A phone whose NetInfo module is not linked (a dev client built before it): no source, so it never says. */
const phone: Connectivity = { watches: false, probeWhileUp: true, online: () => true, subscribe: () => () => {} };

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("useImageryReach", () => {
  it("web: offline is down, online is up again by itself — no probe needed to come back", async () => {
    const d = webDevice(true);
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    const r = renderHook((i: ImageryReachInput) => useImageryReach(i),
      { initialProps: { wanted: true, connectivity: d.c, probe } });
    await flush();
    expect(r.result.current.up).toBe(true);
    d.set(false);
    expect(r.result.current.up).toBe(false);
    d.set(true);
    expect(r.result.current.up).toBe(true);
  });

  it("web: once up, nothing is asked again — a failed tile says when it is down", async () => {
    const d = webDevice(true);
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
    await flush();
    await act(async () => { vi.advanceTimersByTime(10_000); });
    expect([r.result.current.up, probe.mock.calls.length]).toEqual([true, 1]);
  });

  it("phone with NetInfo: offline is down at once with no probe; back online asks once; up, it still rechecks (4× slower)",
    async () => {
      const d = webDevice(true, true);
      const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
      const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
      await flush();
      const seen = [`${r.result.current.up} ${probe.mock.calls.length}`];
      await act(async () => { vi.advanceTimersByTime(4000); });
      await flush();
      seen.push(`${r.result.current.up} ${probe.mock.calls.length}`);
      d.set(false);
      seen.push(`${r.result.current.up} ${probe.mock.calls.length}`);
      await act(async () => { vi.advanceTimersByTime(20_000); });
      seen.push(`${r.result.current.up} ${probe.mock.calls.length}`);
      d.set(true);
      await flush();
      seen.push(`${r.result.current.up} ${probe.mock.calls.length}`);
      expect(seen).toEqual(["true 1", "true 2", "false 2", "false 2", "true 3"]);
    });

  it("web: a device already offline starts down", () => {
    const d = webDevice(false);
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe: async (): Promise<ProbeAnswer> => "up" }));
    expect(r.result.current.up).toBe(false);
  });

  it("a failing imagery tile is down while the device says online; a 404 (no imagery there) is not", async () => {
    const d = webDevice(true);
    let answers: ProbeAnswer = "up";
    const probe = vi.fn(async () => answers);
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
    await flush();
    act(() => r.result.current.tileFailed(404));
    expect(r.result.current.up).toBe(true);
    act(() => r.result.current.tileFailed(503));
    expect(r.result.current.up).toBe(false);
    await act(async () => { vi.advanceTimersByTime(1000); });
    await flush();
    expect(r.result.current.up).toBe(true);
    answers = "down";
    act(() => r.result.current.tileFailed(undefined));
    await flush();
    expect(r.result.current.up).toBe(false);
    // it comes back by itself: the recheck probe answers
    answers = "up";
    await act(async () => { vi.advanceTimersByTime(1000); });
    await flush();
    expect(r.result.current.up).toBe(true);
  });

  it("(T1460) a tile failing with no status (Esri's 404 without a CORS header) is a hole while the probe answers; many ask once",
    async () => {
      const d = webDevice(true);
      const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
      const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
      await flush();
      const before = probe.mock.calls.length;
      act(() => { for (let i = 0; i < 3; i++) r.result.current.tileFailed(undefined); });
      await flush();
      expect([r.result.current.up, probe.mock.calls.length - before]).toEqual([true, 1]);
    });

  it("(T1460) no probe for a no-status tile while the device says offline", async () => {
    const d = webDevice(false);
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
    act(() => r.result.current.tileFailed(undefined));
    await flush();
    expect([r.result.current.up, probe.mock.calls.length]).toEqual([false, 0]);
  });

  it("(T1460) a probe sent before a tile failed outright does not bring satellite back over it", async () => {
    const d = webDevice(true);
    const r0 = { done: (_: ProbeAnswer) => {} };
    const probe = vi.fn(() => new Promise<ProbeAnswer>((res) => { r0.done = res; }));
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
    await act(async () => { r0.done("up"); });
    await flush();
    act(() => r.result.current.tileFailed(undefined));
    act(() => r.result.current.tileFailed(503));
    await act(async () => { r0.done("up"); });
    await flush();
    expect([r.result.current.up, probe.mock.calls.length]).toEqual([false, 2]);
  });

  it("phone without NetInfo: the probe is the signal — down when it fails, up when a later probe answers", async () => {
    let answers: ProbeAnswer = "down";
    const probe = vi.fn(async () => answers);
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: phone, probe, recheckMs: 1000 }));
    await flush();
    expect(r.result.current.up).toBe(false);
    answers = "up";
    await act(async () => { vi.advanceTimersByTime(1000); });
    await flush();
    expect(r.result.current.up).toBe(true);
  });

  it("asks nothing while satellite is not chosen", async () => {
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    renderHook(() => useImageryReach({ wanted: false, connectivity: phone, probe, recheckMs: 1000 }));
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(probe).not.toHaveBeenCalled();
  });

  it("web: no probe while the device says offline (the online event brings it back)", async () => {
    const d = webDevice(false);
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 1000 }));
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(probe).not.toHaveBeenCalled();
  });

  it("(T1415) a probe the provider refuses (401 / 403 token, 429 rate limit) is down and said apart from no connection; an answer clears it",
    async () => {
      let answers: ProbeAnswer = "refused";
      const probe = vi.fn(async () => answers);
      const r = renderHook(() => useImageryReach({ wanted: true, connectivity: phone, probe, recheckMs: 1000 }));
      await flush();
      const seen = [`${r.result.current.up} ${r.result.current.refused}`];
      answers = "limited";
      await act(async () => { vi.advanceTimersByTime(1000); });
      await flush();
      seen.push(`${r.result.current.up} ${r.result.current.refused}`);
      answers = "down";
      await act(async () => { vi.advanceTimersByTime(1000); });
      await flush();
      seen.push(`${r.result.current.up} ${r.result.current.refused}`);
      answers = "up";
      await act(async () => { vi.advanceTimersByTime(1000); });
      await flush();
      seen.push(`${r.result.current.up} ${r.result.current.refused}`);
      expect(seen).toEqual(["false true", "false true", "false false", "true false"]);
    });

  it("(T1415) a tile refused with 401 / 403 / 429 is a refusal; a 503 is not; offline is never a refusal", async () => {
    const d = webDevice(true);
    const probe = vi.fn(async (): Promise<ProbeAnswer> => "up");
    const r = renderHook(() => useImageryReach({ wanted: true, connectivity: d.c, probe, recheckMs: 60_000 }));
    await flush();
    const seen: string[] = [];
    for (const status of [401, 403, 429, 503]) {
      act(() => r.result.current.tileFailed(status));
      seen.push(`${status} ${r.result.current.up} ${r.result.current.refused}`);
    }
    act(() => r.result.current.tileFailed(403));
    d.set(false);
    seen.push(`offline ${r.result.current.up} ${r.result.current.refused}`);
    expect(seen).toEqual(["401 false true", "403 false true", "429 false true", "503 false false", "offline false false"]);
  });
});
