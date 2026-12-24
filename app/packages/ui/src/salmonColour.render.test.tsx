/**
 * (T211) THE STANDARD / SALMON TOGGLE, from the hooks' side: the toggle moves the map's MODES and nothing else (owner
 * 2026-10-27: "toggling Standard/Salmon should be instant — no re-fetch/re-tile").
 *
 *   modes      Salmon paints every water through the salmon channel (`salmon`, per tile), only on the Map tab under
 *              the Regulations colouring; Standard is the day's status
 *   no fetch   the release's salmon is asked ONCE per source, before any toggle (after the day's status is in), and the
 *              feed handed to the map is the SAME object whichever way the toggle is set — so a toggle reaches no
 *              engine, no labels, no network
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useState } from "react";
import { wallIso, type SalmonFacts } from "@app/core";
import type { WaterSource } from "@app/data";
import { mapModes, type MapModeInput } from "./mapModes";
import { useFinfishCue, useMethodColour, useSalmonColour, useSalmonHead, type RegsLayer } from "./salmonColour";

const FACTS = { handles: "0".repeat(16), chains: 1, chainOf: () => 0,
                payload: { chains: [{ m: [0, 3] }] } } as unknown as SalmonFacts;
const source = (asked: string[]) =>
  ({ salmonFacts: async () => { asked.push("salmonFacts"); return FACTS; } } as unknown as WaterSource);
const DAY = new Date(2026, 6, 20, 12);

const base: MapModeInput = {
  tab: "map", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: true,
  water: "regulations", groups: {}, basemap: "map", imageryUp: true,
};

describe("mapModes: Standard / Salmon", () => {
  it("Salmon paints every water by DFO's salmon; Standard by the day's status — the toggle changes only the modes", () => {
    const std = mapModes(base), sal = mapModes({ ...base, salmon: true });
    expect([std.modes.stream, sal.modes.stream, sal.modes.lake, sal.modes.lake_flowing, sal.modes.wetland_flowing])
      .toEqual(["profile", "salmon", "salmon", "salmon", "salmon"]);
    const { modes: _a, ...restStd } = std, { modes: _b, ...restSal } = sal;
    expect(restSal).toEqual(restStd);
  });

  it("never on Conditions, under a lake measure, or off a proven pair", () => {
    expect([mapModes({ ...base, salmon: true, tab: "conditions" }).modes.stream,
            mapModes({ ...base, salmon: true, water: "stocked" }).modes.lake,
            mapModes({ ...base, salmon: true, paired: false }).modes.stream]).toEqual(["standing", "stocked", "plain"]);
  });
});

describe("useSalmonColour: fetched once, before the toggle, and the same feed whichever way it is set", () => {
  it("not asked until the day's status is in on the Map tab; then once; a toggle asks nothing and changes no feed", async () => {
    const asked: string[] = [];
    const src = source(asked);
    const { result, rerender } = renderHook((p: { statusOk: boolean }) => {
      const [paint, setPaint] = useState<RegsLayer>("standard");
      const s = useSalmonColour({ source: src, paired: true, statusOk: p.statusOk, mapTab: true, day: DAY });
      return { paint, setPaint, s };
    }, { initialProps: { statusOk: false } });
    await new Promise((r) => setTimeout(r, 0));
    expect([asked, result.current.s.feed]).toEqual([[], null]);    // first paint is not competed with
    rerender({ statusOk: true });
    await waitFor(() => expect(result.current.s.feed?.facts).toBe(FACTS));
    const feed = result.current.s.feed;
    for (const p of ["salmon", "standard", "salmon"] as const) {
      act(() => result.current.setPaint(p));
      expect(result.current.s.feed).toBe(feed);
    }
    expect(asked).toEqual(["salmonFacts"]);
  });

  it("T182: not asked while the web is unsettled (before its idle prefetch); asked once it settles", async () => {
    const asked: string[] = [];
    const src = source(asked);
    const { result, rerender } = renderHook((p: { settled: boolean }) =>
      useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: true, day: DAY, settled: p.settled }),
      { initialProps: { settled: false } });
    await new Promise((r) => setTimeout(r, 0));
    expect([asked, result.current.feed]).toEqual([[], null]);
    rerender({ settled: true });
    await waitFor(() => expect(result.current.facts).toBe(FACTS));
    expect(asked).toEqual(["salmonFacts"]);
  });

  it("T182 (web, onDemand): offered at once, read only on the first Salmon press (loading meanwhile), then kept", async () => {
    const asked: string[] = [];
    const src = source(asked);
    const { result, rerender } = renderHook((p: { wanted: boolean }) =>
      useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: true, day: DAY, onDemand: true,
                        wanted: p.wanted }), { initialProps: { wanted: false } });
    await new Promise((r) => setTimeout(r, 0));
    expect([asked, result.current.offered, result.current.loading, result.current.feed]).toEqual([[], true, false, null]);
    rerender({ wanted: true });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.facts).toBe(FACTS));
    expect(result.current.loading).toBe(false);
    rerender({ wanted: false });
    rerender({ wanted: true });
    expect([asked, result.current.feed?.facts]).toEqual([["salmonFacts"], FACTS]);
  });

  it("T182 (web, onDemand): a release with no salmon file stops offering the toggle once read", async () => {
    const src = { salmonFacts: async () => null } as unknown as WaterSource;
    const { result } = renderHook(() => useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: true,
                                                          day: DAY, onDemand: true, wanted: true }));
    await waitFor(() => expect(result.current.offered).toBe(false));
  });

  it("(T1426 item 5) a phone draws the toggle at once, while the file is still being read; a release with none drops it", async () => {
    let release!: (f: SalmonFacts | null) => void;
    const slow = { salmonFacts: () => new Promise<SalmonFacts | null>((r) => { release = r; }) } as unknown as WaterSource;
    const { result } = renderHook(() => useSalmonColour({ source: slow, paired: true, statusOk: true, mapTab: true, day: DAY }));
    expect([result.current.offered, result.current.feed]).toEqual([true, null]);
    await act(async () => { release(FACTS); });
    expect([result.current.offered, result.current.feed?.facts]).toEqual([true, FACTS]);
    const none = { salmonFacts: async () => null } as unknown as WaterSource;
    const gone = renderHook(() => useSalmonColour({ source: none, paired: true, statusOk: true, mapTab: true, day: DAY }));
    await waitFor(() => expect(gone.result.current.offered).toBe(false));
  });

  it("leaving the Map tab keeps what was read: coming back asks nothing", async () => {
    const asked: string[] = [];
    const src = source(asked);
    const { result, rerender } = renderHook((p: { mapTab: boolean }) =>
      useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: p.mapTab, day: DAY }), { initialProps: { mapTab: true } });
    await waitFor(() => expect(result.current.facts).toBe(FACTS));
    rerender({ mapTab: false });
    rerender({ mapTab: true });
    expect(asked).toEqual(["salmonFacts"]);
  });
});

describe("(T796 A6, T1091) the web reads the salmon slices for Standard only on a day the salmon head closes a place to all fishing", () => {
  /** the salmon head as the loader composes it (the feed's capture or the release's own): one chain under a "Finfish
   *  closure" on Jul 20 only (day 201) when `fin`; what was asked of the source */
  const head = (fin: boolean) => ({ handles: "0".repeat(16), chains: 2, chainOf: () => 0,
    payload: { verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", ...(fin ? { f: 1 } : {}) }],
               chains: [{ sp: [[0, 0]] }, { sp: [[0, 0, 201, 1, 202, 0]] }] } } as unknown as SalmonFacts);
  const run = (fin: boolean, day: Date, enabled = true) => {
    const asked: string[] = [];
    const src = { salmonFacts: async () => { asked.push("salmonFacts"); return FACTS; },
                  salmonHead: async () => { asked.push("salmonHead"); return head(fin); } } as unknown as WaterSource;
    const hook = renderHook(() => {
      const { head } = useSalmonHead({ source: src, paired: true, statusOk: true, mapTab: enabled });
      const cue = useFinfishCue({ head, day, enabled });
      return { cue, s: useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: true, day, onDemand: true, wanted: cue }) };
    });
    return { ...hook, asked };
  };

  it("a day with none: the head is asked, the slices are not", async () => {
    for (const [fin, day] of [[false, DAY], [true, new Date(2026, 6, 21, 12)]] as const) {
      const r = run(fin, day);
      await waitFor(() => expect(r.asked).toEqual(["salmonHead"]));
      await new Promise((res) => setTimeout(res, 0));
      expect([r.result.current.cue, r.asked, r.result.current.s.feed]).toEqual([false, ["salmonHead"], null]);
    }
  });

  it("a day the head closes a place to all fishing: the slices are read, and the map handed them", async () => {
    const r = run(true, DAY);
    await waitFor(() => expect(r.result.current.s.feed?.facts).toBe(FACTS));
    expect([r.result.current.cue, r.asked]).toEqual([true, ["salmonHead", "salmonFacts"]]);
  });

  it("not enabled (a phone, another colouring): the head is not even asked", async () => {
    const r = run(true, DAY, false);
    await new Promise((res) => setTimeout(res, 0));
    expect([r.result.current.cue, r.asked]).toEqual([false, []]);
  });
});

describe("T551: no day picked is B.C.'s today, and it rolls over", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("the salmon and gear feeds move to the new day at midnight with no pick and no tap", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(Date.parse("2026-11-10T06:59:50Z"));        // 23:59:50 PT, Nov 9
    const src = { salmonFacts: async () => FACTS, methodFacts: async () => ({}) } as unknown as WaterSource;
    const { result } = renderHook(() => ({
      s: useSalmonColour({ source: src, paired: true, statusOk: true, mapTab: true, day: null }),
      m: useMethodColour({ source: src, paired: true, statusOk: true, mapTab: true, day: null }),
    }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect([wallIso(result.current.s.feed!.day), wallIso(result.current.m.feed!.day)]).toEqual(["2026-11-09", "2026-11-09"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect([wallIso(result.current.s.feed!.day), wallIso(result.current.m.feed!.day)]).toEqual(["2026-11-10", "2026-11-10"]);
  });
});
