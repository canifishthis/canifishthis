/**
 * (T1332) ONE WATER'S FACTS, as data: the source's facts asked once per source and water, `of(ord)` handed back as it is;
 * a release with no facts files is "ready, null" (nothing to show), a file that cannot be read is "failed" — two
 * different things; no water (`ord` null) asks nothing.
 *
 * Mutations each test kills: the hook asks with ord null; a failure read as null; another water's facts returned.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { WaterFacts, WaterFactsOf } from "@app/core";
import type { WaterSource } from "@app/data";
import type { RegsStore } from "@app/data/regs";
import { useAskAgain } from "./askAgain";
import { NetContext, NO_NET } from "./net";
import { useItemFacts, useWaterFacts } from "./useWaterFacts";

afterEach(cleanup);
const of = (ord: number) => ({ species: [{ sp: "RB", last_year: 2020 + ord, spawn: true }] }) as unknown as WaterFactsOf;
const facts: WaterFacts = { handles: "h", items: "i", of };
const source = (f: WaterFacts | null | Error, asked: string[] = []) =>
  ({ waterFacts: async () => { asked.push("waterFacts"); if (f instanceof Error) throw f; return f; } } as unknown as WaterSource);

describe("useWaterFacts", () => {
  it("the water's facts, by its ord", async () => {
    const asked: string[] = [], src = source(facts, asked);
    const { result } = renderHook(() => useWaterFacts(src, 3));
    expect(result.current.state).toBe("loading");
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect([result.current.value?.species?.[0]?.last_year, asked]).toEqual([2023, ["waterFacts"]]);
  });
  it("no water asks nothing; no facts file is null; an unreadable file is failed", async () => {
    const asked: string[] = [];
    const idle = renderHook(() => useWaterFacts(source(facts, asked), null));
    const none = renderHook(() => useWaterFacts(source(null), 3));
    const bad = renderHook(() => useWaterFacts(source(new Error("water facts water-facts: truncated")), 3));
    await waitFor(() => expect([none.result.current.state, bad.result.current.state]).toEqual(["ready", "failed"]));
    expect([none.result.current.value, idle.result.current.state, asked]).toEqual([null, "loading", []]);
  });
});

describe("useItemFacts", () => {
  const store = (ord: number | null) => ({ itemOrd: async () => ord, wholeWater: async () => null, kmOutsideBc: async () => null }) as unknown as RegsStore;
  it("the facts of the water the store holds the item as, by its ord", async () => {
    const { result } = renderHook(() => useItemFacts(source(facts), store(3), "gnis:1"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value?.species?.[0]?.last_year).toBe(2023);
  });
  // MUTATION: ask the part's own ord -> Kootenay Lake — Main Body has no fish and no boat launch
  it("(T1658) a part of a split lake: the whole lake's facts, and the lake's own item and name", async () => {
    const parts = { itemOrd: async () => 3, wholeWater: async (o: number) => (o === 3 ? { ord: 9, item: "wbk:9", name: "Kootenay Lake" } : null) } as unknown as RegsStore;
    const { result } = renderHook(() => useItemFacts(source(facts), parts, "wbk:-20"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toEqual({ ...of(9), whole: { item: "wbk:9", name: "Kootenay Lake" } });
  });
  // MUTATION: leave `outsideKm` out -> the Similkameen's falls stand at km 148.3, its part at km 199.4
  it("(T1869) a river whose mouth is outside B.C.: its facts carry the km below the border", async () => {
    const out = { itemOrd: async () => 3, wholeWater: async () => null, kmOutsideBc: async (o: number) => (o === 3 ? 44.8 : null) } as unknown as RegsStore;
    const { result } = renderHook(() => useItemFacts(source(facts), out, "gnis:26324"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toEqual({ ...of(3), outsideKm: 44.8 });
  });
  // MUTATION: never ask `lakeLeavesBc` -> Osoyoos Lake's B.C. part stands as the whole lake's size
  it("(T2136) a lake that goes on outside B.C.: its facts say so", async () => {
    const { result } = renderHook(() => useItemFacts(source(facts), store(3), "wbk:328961724"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toEqual({ ...of(3), leavesBc: true });
  });
  it("(T1682) Back from a named water to one with no name: no facts, never the last water's", async () => {
    const src = source(facts), st = store(3);
    const { result, rerender } = renderHook(({ item }) => useItemFacts(src, st, item), { initialProps: { item: "gnis:1" as string | null } });
    await waitFor(() => expect(result.current.state).toBe("ready"));
    rerender({ item: null });
    expect([result.current.state, result.current.value]).toEqual(["loading", null]);
  });
  it("(T1682) a failed read is asked again on Try again and when the line comes back; one that has its answer is not", async () => {
    let down = true, asks = 0;
    const src = { waterFacts: async () => { asks++; if (down) throw Object.assign(new Error("cut"), { environment: true }); return facts; } } as unknown as WaterSource;
    let offline = false;
    const st = store(3), wrapper = ({ children }: { children: ReactNode }) =>
      <NetContext.Provider value={{ ...NO_NET, mode: { low: false, why: null, offline } }}>{children}</NetContext.Provider>;
    const { result, rerender } = renderHook(() => {
      const ask = useAskAgain(), read = useItemFacts(src, st, "gnis:1", ask.n);
      ask.watch(read.state === "failed");
      return { read, again: ask.again };
    }, { wrapper });
    await waitFor(() => expect(result.current.read.state).toBe("failed"));
    act(() => result.current.again());
    await waitFor(() => expect([result.current.read.state, asks]).toEqual(["failed", 2]));
    down = false; offline = true; rerender(); offline = false; rerender();
    await waitFor(() => expect([result.current.read.state, asks]).toEqual(["ready", 3]));
    offline = true; rerender(); offline = false; rerender();
    await act(async () => {});
    expect(asks).toBe(3);
  });
  it("no store, an item the release does not hold, or no facts file: ready and null (nothing to show)", async () => {
    const none = renderHook(() => useItemFacts(source(facts), null, "gnis:1"));
    const unknown = renderHook(() => useItemFacts(source(facts), store(null), "gnis:1"));
    const noFile = renderHook(() => useItemFacts(source(null), store(3), "gnis:1"));
    await waitFor(() => expect([none, unknown, noFile].map((h) => h.result.current.state)).toEqual(["ready", "ready", "ready"]));
    expect([none, unknown, noFile].map((h) => h.result.current.value)).toEqual([null, null, null]);
  });
});
