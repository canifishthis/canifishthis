/**
 * (T1189) The Conditions foot's forecast row, headless: the map's group, its days read from the SAME standing classes and gauge
 * feed the map holds (one load path), every state a shown state: loading, failed, in no group, feed absent (offline), ready;
 * the last group's row stays up while the next loads (T417).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { codedChange } from "@app/core";
import { buildStandingClasses, type Basin, type BasinMember, type StationId, type WaterSource } from "@app/data";
import { viewBasinAsk } from "./basinDays";
import { useForecastRow, type ForecastRowState } from "./forecastRow";
import type { PanelFeed } from "./panel";

afterEach(cleanup);

const SAT = new Date(2026, 10, 28, 12);
const CHWK: Basin = { id: "CHWK", name: "Chilliwack River" };
const LFRA: Basin = { id: "LFRA", name: "Lower Fraser" };
const m = (station: string): BasinMember => ({ station: station as StationId, areaKm2: 100, years: { discharge: 40, level: 40 } });
let classCalls = 0;
const CLASSES = buildStandingClasses("r-test", [], new Map(), new Map(), new Map([["CHWK", [m("A")]], ["LFRA", [m("B")]]]));
const source = { standingClasses: async () => { classCalls++; return CLASSES; } } as unknown as WaterSource;
/** A (Chilliwack): very low now, very high on days 1-2. B (Lower Fraser): normal now and tomorrow. */
const IDX = { stations: {
  A: { percentile: 0.05, discharge: 0.05, parameter: "discharge", ahead: { 1: { discharge: 0.95 }, 2: { discharge: 0.95 } } },
  B: { percentile: 0.5, discharge: 0.5, parameter: "discharge", ahead: { 1: { discharge: 0.5 } } },
} };
const feed = (index: () => Promise<unknown> = async () => IDX) => ({ index } as unknown as PanelFeed);
const ask = (b: Basin | null, f: PanelFeed | undefined, q: "discharge" | "level" = "discharge", enabled = true) =>
  useForecastRow({ source, feed: f, basin: viewBasinAsk(b, null), quantity: q, horizon: 0, enabled, now: SAT });
const ready = (s: ForecastRowState) => (s.state === "ready" ? s.vm : null);

describe("useForecastRow", () => {
  it("the map's group: a sentence and a tile per day, read from the one feed", async () => {
    const h = renderHook(() => ask(CHWK, feed()));
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
    const vm = ready(h.result.current)!;
    expect(vm.sentence).toBe("Chilliwack River: very low now, very high from Sun until the end of Mon");
    expect(vm.tiles).toHaveLength(8);
    expect(vm.tiles[0]!.on).toBe(true);
  });

  it("(T2103) under Change: the group's change in one sentence, from the same feed", async () => {
    const h = renderHook(() => useForecastRow({ source, feed: feed(async () => ({ stations: { A: { ...IDX.stations.A, change: { discharge: codedChange(4) } } } })),
                                                basin: viewBasinAsk(CHWK, null), quantity: "discharge", horizon: "change", enabled: true, now: SAT }));
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
    expect(ready(h.result.current)).toMatchObject({ sentence: "Chilliwack River: a big rise expected", tiles: [] });
  });

  it("Level has no forecast in the feed: the row says so (a note), never an invented week", async () => {
    const f = feed(async () => ({ stations: { A: { percentile: 0.05, level: 0.05, parameter: "level" } } }));
    const h = renderHook(() => ask(CHWK, f, "level"));
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
    expect(ready(h.result.current)!.note).toBe("No forecast for level");
  });

  it("no feed at all is the offline state, said apart from 'no reading now'", async () => {
    const h = renderHook(() => ask(CHWK, undefined));
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
    const vm = ready(h.result.current)!;
    expect([vm.offline, vm.sentence]).toEqual([true, "Could not load the river readings"]);
  });

  it("a failed read is a failed state (shown), a place in no group is said, nothing is asked while off", async () => {
    const bad = renderHook(() => ask(CHWK, feed(async () => { throw new Error("feed 500"); })));
    await waitFor(() => expect(bad.result.current).toMatchObject({ state: "failed", error: { message: "feed 500" } }));
    const none = renderHook(() => ask(null, feed()));
    expect(none.result.current).toEqual({ state: "none", line: "No watershed group is on the map" });
    const before = classCalls;
    const off = renderHook(() => ask(CHWK, feed(), "discharge", false));
    expect([off.result.current.state, classCalls]).toEqual(["loading", before]);
  });

  it("(T2211) while the feed hangs the row hands over what sends it again; its own Try again gives up what hangs first", async () => {
    const cut = vi.fn(), stuck = () => cut;
    const f = { ...feed(() => new Promise(() => {})), stuck } as PanelFeed, h = renderHook(() => ask(CHWK, f));
    expect(h.result.current).toEqual({ state: "loading", stuck });
    let n = 0;
    const g = { ...feed(async () => { if (++n === 1) throw new Error("x"); return IDX; }), stuck } as PanelFeed, lost = renderHook(() => ask(CHWK, g));
    await waitFor(() => expect(lost.result.current.state).toBe("failed"));
    act(() => { (lost.result.current as { again: () => void }).again(); });
    await waitFor(() => expect(lost.result.current.state).toBe("ready"));
    expect(cut).toHaveBeenCalledTimes(1);
  });

  it("(T417) moving to another group keeps the last group's row up, under ITS name, then swaps in one render", async () => {
    let release: (() => void) | null = null;
    let slow = false;
    const f = feed(() => (slow ? new Promise((r) => { release = () => r(IDX); }) : Promise.resolve(IDX)));
    const h = renderHook(({ b }) => ask(b, f), { initialProps: { b: CHWK } });
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
    slow = true;
    h.rerender({ b: LFRA });
    expect(h.result.current).toMatchObject({ state: "ready", basin: CHWK });
    expect(ready(h.result.current)!.sentence.startsWith("Chilliwack River:")).toBe(true);
    release!();
    await waitFor(() => expect((h.result.current as { basin?: Basin }).basin).toEqual(LFRA));
    expect(ready(h.result.current)!.sentence).toBe("Lower Fraser: normal until the end of Sun");
  });
});
