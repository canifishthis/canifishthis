/**
 * T1402 — `usePoll` (the sync check, the conditions colouring, the gauge reading, the in-season notices) ticks only at
 * the front: Android ended the app for the CPU these polls used in the background.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { usePoll } from "./async";
import { appBecameActive, appBecameInactive } from "./today";

const MS = 5 * 60_000;

describe("usePoll", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); act(() => { appBecameActive(); }); vi.useRealTimers(); });

  it("ticks at the front, not in the background, and once at the return", () => {
    const { result } = renderHook(() => usePoll(MS));
    act(() => { vi.advanceTimersByTime(2 * MS); });
    expect(result.current).toBe(2);
    act(() => { appBecameInactive(); });
    act(() => { vi.advanceTimersByTime(12 * MS); });
    expect(result.current).toBe(2);
    act(() => { appBecameActive(); });
    expect(result.current).toBe(3);
    act(() => { vi.advanceTimersByTime(MS); });
    expect(result.current).toBe(4);
  });

  it("off, it never ticks", () => {
    const { result } = renderHook(() => usePoll(MS, false));
    act(() => { vi.advanceTimersByTime(3 * MS); appBecameInactive(); appBecameActive(); });
    expect(result.current).toBe(0);
  });
});
