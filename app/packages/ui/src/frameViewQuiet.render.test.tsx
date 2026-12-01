/**
 * (T1342) ONE FAULT, ONE REPORT for the frame read: on a store that loaded, a failing nav read (`navRows`) is reported by the
 * view's `useFrameView` once; the fit's `useFrameViewQuiet` over the same store returns the same failure without reporting it.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import type { ItemId } from "@app/data";
import type { RegsStore } from "@app/data/regs";
import { useFrameView, useFrameViewQuiet } from "./frameView";

const reports: unknown[] = [];
let restore: () => void;
beforeEach(() => { reports.length = 0; restore = setFailureSink((e) => { reports.push(e); }); });
afterEach(() => { cleanup(); restore(); });

const store = { itemOrd: async () => 1, navRows: async () => { throw new Error("nav read fell over"); } } as unknown as RegsStore;
const f = { item: "gnis:1" as ItemId, part: 3, tapSid: null, at: null };

describe("the frame read, reported once", () => {
  it("the view's read reports the nav fault; the fit's quiet read over the same store says it failed and reports nothing", async () => {
    const view = renderHook(() => useFrameView(store, f));
    const fit = renderHook(() => useFrameViewQuiet(store, f));
    await waitFor(() => expect([view.result.current.state, fit.result.current.state]).toEqual(["failed", "failed"]));
    expect([reports.length, (reports[0] as Error).message, fit.result.current.error?.message])
      .toEqual([1, "nav read fell over", "nav read fell over"]);
  });
});
