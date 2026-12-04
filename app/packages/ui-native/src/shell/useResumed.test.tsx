/**
 * T1402 — the shell tells the shared UI where the app is, including at a start in the background (Android starting or
 * restoring the app there, a page opened in a hidden tab), when no change event comes until the front. Read here
 * through react-native-web's AppState, which answers from the page's visibility.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { appAtFront, appBecameActive } from "@app/ui";
import { useResumed } from "./useResumed";

const visible = (on: boolean) => act(() => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: on ? "visible" : "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
});

describe("useResumed", () => {
  afterEach(() => { cleanup(); visible(true); appBecameActive(); });

  it("mounted in the background: the shared UI is told at once, and the front when it comes", () => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    const { result } = renderHook(() => useResumed());
    expect(appAtFront()).toBe(false);
    visible(true);
    expect(appAtFront()).toBe(true);
    expect(result.current).toBe(1);
  });

  it("mounted at the front: at the front, and away when the app leaves", () => {
    visible(true);
    renderHook(() => useResumed());
    expect(appAtFront()).toBe(true);
    visible(false);
    expect(appAtFront()).toBe(false);
  });
});
