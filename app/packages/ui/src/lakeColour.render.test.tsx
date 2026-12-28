/**
 * THE LAKE MODES' VALUES reach the map the way the Conditions standings do (`useConditionsColour`): from the release,
 * once per source, only on a proven pair, only once asked (`wanted`) and only to a map that labels each tile itself. A new release (a new source) is
 * new facts; a new day is the same facts with another day; nothing else changes them.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { LakeFacts } from "@app/core";
import type { WaterSource } from "@app/data";
import { lakeFileState, releaseHasDepthTint, useLakeColour } from "./lakeColour";

const facts = (tag: string, surveyed = 0): LakeFacts => ({
  handles: tag, asof: 46314, sections: 1, surveyed, sheets: 0, stocked: 0, survey: () => null, stockedDay: () => null, chart: () => null,
});
const source = (f: LakeFacts | null | Error, asked: string[] = []) =>
  ({ lakeFacts: async () => { asked.push("lakeFacts"); if (f instanceof Error) throw f; return f; } } as unknown as WaterSource);
afterEach(cleanup);
const DAY = new Date(2026, 9, 21, 15, 30);
const use = (source: WaterSource, paired = true, wanted = true) => useLakeColour({ source, paired, today: DAY, wanted });

describe("useLakeColour", () => {
  it("the release's facts and today's day number, once ready, on a proven pair", async () => {
    const f = facts("a"), asked: string[] = [], src = source(f, asked);
    const { result } = renderHook(() => use(src));
    expect([result.current.feed, result.current.file]).toEqual([null, "loading"]);   // not asked yet is not "no lake is surveyed"
    await waitFor(() => expect(result.current).toMatchObject({ feed: { facts: f, day: 46314 }, file: "ready" }));
    expect(asked).toEqual(["lakeFacts"]);
  });

  it("READ ONLY WHEN ASKED: nothing is requested until `wanted`; once asked it stays asked", async () => {
    const asked: string[] = [], src = source(facts("a"), asked);
    let wanted = false;
    const { result, rerender } = renderHook(() => use(src, true, wanted));
    await new Promise((r) => setTimeout(r, 0));
    expect([result.current.file, asked]).toEqual(["idle", []]);
    wanted = true; rerender();
    await waitFor(() => expect(result.current.file).toBe("ready"));
    wanted = false; rerender();                                           // the sheet closes: the colouring stays
    expect([result.current.file, asked]).toEqual(["ready", ["lakeFacts"]]);
  });

  it("nothing off a proven pair; no file in the release is 'none', a file that cannot be read is 'failed' — two different things", async () => {
    const asked: string[] = [], src = source(facts("a"), asked);
    const off = renderHook(() => use(src, false));
    const none = renderHook(() => use(source(null)));
    const bad = renderHook(() => use(source(new Error("lake facts: not a lakes/2 file"))));
    await waitFor(() => expect([none.result.current.file, bad.result.current.file]).toEqual(["none", "failed"]));
    expect([off.result.current.feed, off.result.current.file, none.result.current.feed, bad.result.current.feed, asked])
      .toEqual([null, "unpaired", null, null, []]);
  });

  it("what the layer registry is told: idle and loading are 'loading', failed is 'failed', none and ready say nothing", () => {
    expect((["unpaired", "idle", "loading", "none", "failed", "ready"] as const).map(lakeFileState))
      .toEqual([undefined, "loading", "loading", undefined, "failed", undefined]);
  });

  it("the one plain selector the Info picker's Depth segment will read: the release carries depth tint data", () => {
    const c = (f: LakeFacts | null) => ({ feed: f ? { facts: f, day: 1 } : null, file: "ready" as const });
    expect([releaseHasDepthTint(c(null)), releaseHasDepthTint(c(facts("a", 0))), releaseHasDepthTint(c(facts("a", 3)))])
      .toEqual([false, false, true]);
  });

  it("a new release is new facts; the same release on the same day is the SAME object (the map does nothing)", async () => {
    const a = facts("a"), b = facts("b");
    let src = source(a);
    const { result, rerender } = renderHook(() => use(src));
    await waitFor(() => expect(result.current.feed?.facts).toBe(a));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    src = source(b);
    rerender();
    await waitFor(() => expect(result.current.feed).toEqual({ facts: b, day: 46314 }));
  });
});
