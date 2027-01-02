/** (T2211) Under a fish that turns for 5 seconds: that it is still loading, and the way to ask again where a request hangs. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LIGHT } from "../theme";
import { STILL_AFTER_MS, StillLoading } from "./NetWaiting";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

it("nothing for five seconds, then the words and Try again; a press asks and starts the wait anew", () => {
  const again = vi.fn();
  render(<StillLoading palette={LIGHT} feed={{ stuck: () => again }} />);
  wait(STILL_AFTER_MS - 1);
  expect(screen.queryByTestId("still-loading")).toBeNull();
  wait(1);
  expect(screen.getByTestId("still-loading").textContent).toBe("Still loadingTry again");
  fireEvent.click(screen.getByTestId("still-loading-again"));
  expect([again.mock.calls.length, screen.queryByTestId("still-loading")]).toEqual([1, null]);
  wait(STILL_AFTER_MS);
  expect(screen.getByTestId("still-loading")).toBeTruthy();
});
it("with no request that hangs there is no button", () => {
  render(<StillLoading palette={LIGHT} feed={{ stuck: () => null }} />);
  wait(STILL_AFTER_MS);
  expect(screen.getByTestId("still-loading").textContent).toBe("Still loading");
});
it("a request that starts to hang after the words gets its button then", () => {
  let hangs: (() => void) | null = null;
  render(<StillLoading palette={LIGHT} feed={{ stuck: () => hangs }} />);
  wait(STILL_AFTER_MS);
  expect(screen.queryByTestId("still-loading-again")).toBeNull();
  hangs = () => {};
  wait(1_000);
  expect(screen.getByTestId("still-loading-again")).toBeTruthy();
});
