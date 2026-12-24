/** (T1820) A line over the map closes into the bell, and leaves the bell when its fault is fixed. */
import { afterEach, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { resetStandingNotices, useStandingNotices, type StandingState } from "./standingNotices";

afterEach(() => { cleanup(); resetStandingNotices(); });
const LOST: StandingState = { id: "dfo", text: "Closures did not load." }, GEAR: StandingState = { id: "gear", text: "Marks did not load." };
const start = (states: readonly StandingState[]) => renderHook((s: readonly StandingState[]) => useStandingNotices(s), { initialProps: states });

it("closed, a line leaves the map for the bell; the others stay", () => {
  const { result } = start([LOST, GEAR]);
  expect([result.current.map, result.current.bell]).toEqual([[LOST, GEAR], []]);
  act(() => result.current.close("dfo"));
  expect([result.current.map, result.current.bell]).toEqual([[GEAR], [LOST]]);
});

it("a tab that cannot tell keeps it in the bell; fixed, it leaves; broken again, it is over the map", () => {
  const { result, rerender } = start([LOST]);
  act(() => result.current.close("dfo"));
  rerender([{ id: "dfo", text: undefined }]);
  expect([result.current.map, result.current.bell]).toEqual([[], [LOST]]);
  rerender([{ id: "dfo", text: null }]);
  expect([result.current.map, result.current.bell]).toEqual([[], []]);
  rerender([LOST]);
  expect([result.current.map, result.current.bell]).toEqual([[LOST], []]);
});

it("new words of a closed line are the bell's, never over the map again", () => {
  const { result, rerender } = start([LOST]);
  act(() => result.current.close("dfo"));
  const old: StandingState = { id: "dfo", text: "Closures last checked Dec 19." };
  rerender([old]);
  expect([result.current.map, result.current.bell]).toEqual([[], [old]]);
});
