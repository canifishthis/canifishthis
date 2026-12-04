/**
 * T1402 — the shared UI's repeating work runs only at the front. Android ended the app (production kind
 * `2dc5e89461ea7cdd`, "EXCESSIVE CPU USAGE … limit=2") for the CPU its polls used in the background. The scan that
 * keeps a bare `setInterval` out of packages/ui is `tools/front-timers.test.ts` (this package may not read files).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { frontInterval } from "./frontTimer";
import { appAtFront, appBecameActive, appBecameInactive } from "./today";

const MS = 1000;

describe("frontInterval", () => {
  let stops: (() => void)[] = [];
  const start = (fn: () => void) => { const s = frontInterval(fn, MS); stops.push(s); return s; };
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { stops.forEach((s) => s()); stops = []; appBecameActive(); vi.useRealTimers(); });

  it("beats every interval at the front", () => {
    const fn = vi.fn();
    start(fn);
    vi.advanceTimersByTime(3 * MS);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does nothing in the background, and an overdue beat comes once at the return, then on the interval", () => {
    const fn = vi.fn();
    start(fn);
    appBecameInactive();
    vi.advanceTimersByTime(10 * MS);
    expect(fn).toHaveBeenCalledTimes(0);
    appBecameActive();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(MS - 1);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("a beat not yet due at the return comes when it is due, not at once", () => {
    const fn = vi.fn();
    start(fn);
    vi.advanceTimersByTime(300);
    appBecameInactive();
    vi.advanceTimersByTime(300);
    appBecameActive();
    expect(fn).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(399);
    expect(fn).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("started in the background, it waits for the front", () => {
    appBecameInactive();
    expect(appAtFront()).toBe(false);
    const fn = vi.fn();
    start(fn);
    vi.advanceTimersByTime(5 * MS);
    expect(fn).toHaveBeenCalledTimes(0);
    appBecameActive();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("stopped, it hears neither the clock nor the front", () => {
    const fn = vi.fn();
    const stop = start(fn);
    stop();
    vi.advanceTimersByTime(5 * MS);
    appBecameInactive();
    appBecameActive();
    vi.advanceTimersByTime(5 * MS);
    expect(fn).toHaveBeenCalledTimes(0);
  });

  it("a beat that throws does not end the timer", () => {
    let n = 0;
    start(() => { n += 1; throw new Error("beat"); });
    expect(() => vi.advanceTimersByTime(MS)).toThrow("beat");
    expect(() => vi.advanceTimersByTime(MS)).toThrow("beat");
    expect(n).toBe(2);
  });
});
