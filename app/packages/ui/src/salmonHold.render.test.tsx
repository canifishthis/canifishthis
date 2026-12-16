/**
 * (T1413 / T1052 leftover, owner 2026-12-11 "Hold the wait (Recommended)") THE PAGE'S WAIT FOR ITS SALMON CARD: held only on
 * a page the card may still make one block (core `mayCloseWithSalmon`), and never past `START_COMING_MAX_MS` (the T1049
 * bound): past it the page draws with the card's pending face. The screen half is `WaterScreen.oneClosure.test.tsx`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, act } from "@testing-library/react";
import { START_COMING_MAX_MS, mayCloseWithSalmon, type RegsPage, type RuleIndex } from "@app/core";
import { useSalmonHold } from "./regs";

const RULE = "r4:wilkie_creek@4-30::wilkie_creek.r1";
const banner = (over: Record<string, unknown> = {}) => ({ kind: "closed", big: [], paras: [], reopen: null, merged: null,
  chain: [{ text: "No Fishing.", scope: "This water", rule: RULE, book: null }], ...over });
const page = (b: unknown) => ({ keep: { banner: b } }) as unknown as RegsPage;
const rules = (facts: Record<string, unknown> = {}) => ({ byKey: (k: string) => (k === RULE ? { key: RULE, facts } : null) }) as unknown as RuleIndex;

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("(T1413) mayCloseWithSalmon: the page-side half of the one-block gate", () => {
  it("closed by a chain of closures, all year or (T1126) until a reopening: may; merged stretches, no chain, a tidal banner, an unless-opened rule: never", () => {
    expect([
      mayCloseWithSalmon(page(banner()), rules()),
      mayCloseWithSalmon(page(banner({ reopen: { text: "Opens Jun 15", day: { month: 6, day: 15 } } })), rules()),
      mayCloseWithSalmon(page(banner({ merged: { label: "Closed all year on 2 stretches", items: [] } })), rules()),
      mayCloseWithSalmon(page(banner({ chain: [] })), rules()),
      mayCloseWithSalmon(page(banner({ kind: "tidal" })), rules()),
      mayCloseWithSalmon(page(banner()), rules({ unless_opened: "Closed unless opened by Parks Canada." })),
      mayCloseWithSalmon(page(null), rules()),
    ]).toEqual([true, true, false, false, false, false, false]);
  });
});

describe("(T1413) useSalmonHold", () => {
  it("holds while the card is coming on a page that may merge, and lets go at the bound", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ coming }) => useSalmonHold(page(banner()), rules(), coming), { initialProps: { coming: true } });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(START_COMING_MAX_MS - 1); });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(false);
    rerender({ coming: false });
    expect(result.current).toBe(false);
  });

  it("never holds a page the card cannot merge, nor once the card is in", () => {
    const open = renderHook(() => useSalmonHold(page(null), rules(), true));
    const landed = renderHook(() => useSalmonHold(page(banner()), rules(), false));
    expect([open.result.current, landed.result.current]).toEqual([false, false]);
  });
});
