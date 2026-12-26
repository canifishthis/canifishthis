/** (T1956, isbug-r65-open-1) The day an angler picked stays that day over midnight, and is Now once it is here. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { Horizon } from "@app/data";
import { useHorizon } from "./panel/horizon";
import { appBecameActive } from "./today";

// B.C. is UTC-7 all year from 2026: the evening of Friday, December 25
const EVENING = Date.parse("2026-12-25T20:00:00-07:00"), DAY = 86_400_000;
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(EVENING); });
afterEach(() => { vi.useRealTimers(); });

const lit = (h: ReturnType<typeof useHorizon>) => h.chips.find((c) => c.on)?.chip;
/** the horizon and the lit day's date on the evening of the pick, and on each of the next three days, the app opened again */
const nights = (pick: Horizon) => {
  const { result, unmount } = renderHook(() => useHorizon());
  act(() => { result.current.pick(pick); });
  const seen = [0, 1, 2, 3].map((n) => {
    vi.setSystemTime(EVENING + n * DAY);
    act(() => { appBecameActive(); });
    return [result.current.horizon, lit(result.current)];
  });
  unmount();
  return seen;
};

it("Sunday picked on Friday is Sunday on Saturday, Now on Sunday, and Now after it", () => {
  const seen = nights(2);
  expect(seen.map(([h]) => h)).toEqual([2, 1, 0, 0]);
  expect(seen[1]![1]).toBe(seen[0]![1]);
});
it("Now and Change stay what they are", () => {
  expect(nights(0).map(([h]) => h)).toEqual([0, 0, 0, 0]);
  vi.setSystemTime(EVENING);
  expect(nights("change").map(([h]) => h)).toEqual(["change", "change", "change", "change"]);
});
it("the control handed to the map is one function, and a pick made after midnight counts from the new day", () => {
  const { result } = renderHook(() => useHorizon());
  const { pick } = result.current;
  vi.setSystemTime(EVENING + DAY);
  act(() => { appBecameActive(); });
  expect(result.current.pick).toBe(pick);
  act(() => { pick(2); });
  expect(result.current.horizon).toBe(2);
});
