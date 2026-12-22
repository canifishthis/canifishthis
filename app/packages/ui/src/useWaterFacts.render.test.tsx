/**
 * (T1332) ONE WATER'S FACTS, as data: the source's facts asked once per source and water, `of(ord)` handed back as it is;
 * a release with no facts files is "ready, null" (nothing to show), a file that cannot be read is "failed" — two
 * different things; no water (`ord` null) asks nothing.
 *
 * Mutations each test kills: the hook asks with ord null; a failure read as null; another water's facts returned.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { WaterFacts, WaterFactsOf } from "@app/core";
import type { WaterSource } from "@app/data";
import type { RegsStore } from "@app/data/regs";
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
  const store = (ord: number | null) => ({ itemOrd: async () => ord, wholeWater: async () => null }) as unknown as RegsStore;
  it("the facts of the water the store holds the item as, by its ord", async () => {
    const { result } = renderHook(() => useItemFacts(source(facts), store(3), "gnis:1"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value?.species?.[0]?.last_year).toBe(2023);
  });
  // MUTATION: ask the part's own ord -> Kootenay Lake — Main Body has no fish and no boat launch
  it("(T1658) a part of a split lake: the whole lake's facts, and the lake's name", async () => {
    const parts = { itemOrd: async () => 3, wholeWater: async (o: number) => (o === 3 ? { ord: 9, name: "Kootenay Lake" } : null) } as unknown as RegsStore;
    const { result } = renderHook(() => useItemFacts(source(facts), parts, "wbk:-20"));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toEqual({ ...of(9), whole: "Kootenay Lake" });
  });
  it("no store, an item the release does not hold, or no facts file: ready and null (nothing to show)", async () => {
    const none = renderHook(() => useItemFacts(source(facts), null, "gnis:1"));
    const unknown = renderHook(() => useItemFacts(source(facts), store(null), "gnis:1"));
    const noFile = renderHook(() => useItemFacts(source(null), store(3), "gnis:1"));
    await waitFor(() => expect([none, unknown, noFile].map((h) => h.result.current.state)).toEqual(["ready", "ready", "ready"]));
    expect([none, unknown, noFile].map((h) => h.result.current.value)).toEqual([null, null, null]);
  });
});
