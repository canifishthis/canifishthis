/** (T2092) A day picked ahead is today once it comes, and follows today from then on; a day gone by that was picked on purpose stays. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { wallIso } from "@app/core";
import { createAddressHold, useMapDay } from "./mapDay";
import { appBecameActive } from "./today";

// B.C. is UTC-7 all year from 2026
const at = (s: string) => Date.parse(`${s}-07:00`);
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const said = (d: Date | null) => (d ? wallIso(d) : "today");
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(at("2026-12-30T09:30:00")); });
afterEach(() => { vi.useRealTimers(); });

const open = (s: string) => { vi.setSystemTime(at(s)); act(() => { appBecameActive(); }); };
const mount = (initial: Date | null = null) => renderHook(() => useMapDay(initial)).result;

it("(T2092) the day after tomorrow: kept until it comes, by the B.C. clock, then today and each day after", () => {
  const r = mount();
  act(() => { r.current[1](day(2027, 1, 1)); });
  const seen = ["2026-12-31T23:59:00", "2027-01-01T00:01:00", "2027-01-02T08:00:00"].map((s) => { open(s); return said(r.current[0]); });
  expect(seen).toEqual(["2027-01-01", "today", "today"]);
});
it("(T2092) at midnight with the app open, with no return to it", () => {
  const r = mount();
  act(() => { r.current[1](day(2026, 12, 31)); });
  act(() => { vi.advanceTimersByTime(at("2026-12-30T23:59:58") - Date.now()); });
  expect(said(r.current[0])).toBe("2026-12-31");
  act(() => { vi.advanceTimersByTime(5_000); });
  expect(said(r.current[0])).toBe("today");
});
it("(T2092) a day that went by in the background is today when the app opens again, a link's day too", () => {
  const r = mount(day(2026, 12, 31));
  open("2027-01-01T08:00:00");
  expect(said(r.current[0])).toBe("today");
});
it("(T2092) a day gone by picked on purpose stays, also the very day that was dropped, picked again", () => {
  const r = mount();
  act(() => { r.current[1](day(2026, 12, 10)); });
  open("2026-12-31T08:00:00");
  expect(said(r.current[0])).toBe("2026-12-10");
  act(() => { r.current[1](day(2027, 1, 1)); });
  open("2027-01-02T08:00:00");
  expect(said(r.current[0])).toBe("today");
  act(() => { r.current[1](day(2027, 1, 1)); });
  open("2027-01-03T08:00:00");
  expect(said(r.current[0])).toBe("2027-01-01");
});
it("(T2092) a day picked just after midnight on a calendar drawn before it is today", () => {
  const r = mount();
  vi.setSystemTime(at("2026-12-31T00:00:20"));
  act(() => { r.current[1](day(2026, 12, 31)); });
  open("2027-01-01T08:00:00");
  expect(said(r.current[0])).toBe("today");
});
it("(T2092) the address kept for a screen built again or a restart ages the same way, the Conditions day with it", () => {
  const h = createAddressHold();
  expect(h.read()).toBeNull();
  const kept = (s: string) => { vi.setSystemTime(at(s)); const a = h.read()!; return [said(a.day), a.horizon]; };
  h.hold({ day: day(2026, 12, 31), horizon: 2 });
  expect([kept("2026-12-30T23:59:00"), kept("2026-12-31T08:00:00"), kept("2027-01-02T08:00:00")])
    .toEqual([["2026-12-31", 2], ["today", 1], ["today", 0]]);
  h.hold({ day: day(2026, 12, 10), horizon: "change" });
  expect(kept("2027-01-05T08:00:00")).toEqual(["2026-12-10", "change"]);
});
