/**
 * (T1013) THE RUNS FEED READ AHEAD on a phone: the source's own `latest()` (the one the Runs tab asks), once, idle a few
 * seconds after the map is paired; never before it is paired, and not at all once the screen is gone.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { warmSearchIndex, waterOpener } from "@app/ui";
import { usePrewarmFacts, usePrewarmRuns, usePrewarmSearch } from "./prewarm.native";

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("T1013 usePrewarmRuns (phone)", () => {
  it("asks latest() once, idle after the map is paired", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const latest = vi.fn(async () => null);
    const { rerender } = renderHook(({ p }: { p: boolean }) => usePrewarmRuns({ latest }, p), { initialProps: { p: false } });
    vi.advanceTimersByTime(10_000);
    expect(latest).not.toHaveBeenCalled();          // not before the map is paired
    rerender({ p: true });
    vi.advanceTimersByTime(3_000);
    expect(latest).not.toHaveBeenCalled();          // the map's own first paint goes first
    vi.advanceTimersByTime(2_000);
    expect(latest).toHaveBeenCalledTimes(1);
  });
  it("asks nothing once the screen is gone", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const latest = vi.fn(async () => null);
    const { unmount } = renderHook(() => usePrewarmRuns({ latest }, true));
    unmount();
    vi.advanceTimersByTime(10_000);
    expect(latest).not.toHaveBeenCalled();
  });
});

describe("T1535 usePrewarmFacts (phone)", () => {
  it("reads the water-facts and lake files once, idle after the release is up; nothing once the screen is gone", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const loader = { waterFacts: vi.fn(async () => null), lakes: vi.fn(async () => null) };
    const { unmount } = renderHook(() => usePrewarmFacts(loader as never));
    vi.advanceTimersByTime(3_000);
    expect(loader.waterFacts).not.toHaveBeenCalled();     // the regulations' prewarm and the map's first paint go first
    vi.advanceTimersByTime(4_000);
    expect(loader.waterFacts).toHaveBeenCalledTimes(1);
    expect(loader.lakes).toHaveBeenCalledTimes(1);
    unmount();
    const again = { waterFacts: vi.fn(async () => null), lakes: vi.fn(async () => null) };
    const second = renderHook(() => usePrewarmFacts(again as never));
    second.unmount();
    vi.advanceTimersByTime(10_000);
    expect(again.waterFacts).not.toHaveBeenCalled();
  });
});

/** a loader whose regulations can't be read: search is made ready all the same */
const NO_FILES = { release: "r-1", manifest: { files: {} } } as never;
describe("usePrewarmSearch (phone)", () => {
  it("reads search's names once, idle after the regulations; nothing once the screen is gone", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const names = () => ({ searchIndex: vi.fn(async () => ({ waters: [], aliases: [], places: [] })) });
    const source = names();
    const first = renderHook(() => usePrewarmSearch(NO_FILES, source as never, "map", false));
    await vi.advanceTimersByTimeAsync(2_500);
    expect(source.searchIndex).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(source.searchIndex).toHaveBeenCalledTimes(1);
    first.unmount();
    const gone = names();
    renderHook(() => usePrewarmSearch(NO_FILES, gone as never, "map", false)).unmount();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(gone.searchIndex).not.toHaveBeenCalled();
  });
  it("a water tapped just before reads first: it waits until the reader has been still for two seconds, then reads once", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const source = { searchIndex: vi.fn(async () => ({ waters: [], aliases: [], places: [] })) };
    const { rerender } = renderHook(({ route, tapping }: { route: string; tapping?: boolean }) => usePrewarmSearch(NO_FILES, source as never, route, !!tapping), { initialProps: { route: "map" } as { route: string; tapping?: boolean } });
    await vi.advanceTimersByTimeAsync(2_900);
    rerender({ route: "map", tapping: true });              // the finger lifted; the water is still looked up
    await vi.advanceTimersByTimeAsync(500);
    rerender({ route: "water" });
    await vi.advanceTimersByTimeAsync(1_900);
    expect(source.searchIndex).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(source.searchIndex).toHaveBeenCalledTimes(1);
    rerender({ route: "map" });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(source.searchIndex).toHaveBeenCalledTimes(1);
  });
  it("a water opened while the names are read stops them until it is on screen; a search asked for stops for nothing", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (f: () => void) => setTimeout(f, 0) as unknown as number);
    vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
    const reading = () => {
      let steps = 0;
      return { read: () => steps, searchIndex: async (mayGoOn: () => Promise<void>) => {
        for (; steps < 100; steps++) { await mayGoOn(); await new Promise((f) => setTimeout(f, 10)); }
        return { waters: [], aliases: [], places: [] };
      } };
    };
    const one = reading();
    const { rerender, unmount } = renderHook(({ of, opening }) => usePrewarmSearch(NO_FILES, of as never, "map", opening), { initialProps: { of: one, opening: false } });
    await vi.advanceTimersByTimeAsync(3_300);
    expect(one.read()).toBeGreaterThan(5);
    rerender({ of: one, opening: true });
    await vi.advanceTimersByTimeAsync(20);
    const at = one.read();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(one.read()).toBe(at);
    rerender({ of: one, opening: false });
    await vi.advanceTimersByTimeAsync(1_900);              // the page is up and still reads what it shows
    expect(one.read()).toBe(at);
    await vi.advanceTimersByTimeAsync(200);
    expect(one.read()).toBeGreaterThan(at + 5);
    // a tap whose water takes long to look up: nothing of the shell's says so yet
    const slow = waterOpener({ itemForSection: () => new Promise((f) => setTimeout(() => f(null), 450)) } as never, () => {});
    const tapped = slow.tap(7 as never, [-121, 49] as never, "regs");
    await vi.advanceTimersByTimeAsync(20);
    const then = one.read();
    await vi.advanceTimersByTimeAsync(400);
    expect(one.read()).toBe(then);
    await vi.advanceTimersByTimeAsync(100);
    await tapped;
    expect(one.read()).toBeGreaterThan(then);
    rerender({ of: one, opening: true });
    warmSearchIndex(one as never);                         // search opened
    await vi.advanceTimersByTimeAsync(5_000);
    expect(one.read()).toBe(100);
    unmount();
  });
  it("made ahead, it takes only idle moments: the map's own work goes first; a search that opens waits for none", async () => {
    vi.useFakeTimers();
    let busy = false;
    const later: (() => void)[] = [];
    vi.stubGlobal("requestIdleCallback", (f: () => void) => { if (busy) later.push(f); else setTimeout(f, 0); return 1; });
    vi.stubGlobal("cancelIdleCallback", () => {});
    let steps = 0;
    const source = { searchIndex: async (mayGoOn: () => Promise<void>) => {
      for (; steps < 100; steps++) { await mayGoOn(); await new Promise((f) => setTimeout(f, 10)); }
      return { waters: [], aliases: [], places: [] };
    } };
    renderHook(() => usePrewarmSearch(NO_FILES, source as never, "map", false));
    await vi.advanceTimersByTimeAsync(3_200);
    busy = true;
    await vi.advanceTimersByTimeAsync(20);
    const at = steps;
    expect(at).toBeGreaterThan(3);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(steps).toBe(at);
    busy = false; for (const f of later.splice(0)) f();
    await vi.advanceTimersByTimeAsync(50);
    expect(steps).toBeGreaterThan(at);
    busy = true;
    await vi.advanceTimersByTimeAsync(20);
    warmSearchIndex(source as never);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(steps).toBe(100);
  });
});
