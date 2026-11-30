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
import { useWaterFacts } from "./useWaterFacts";

afterEach(cleanup);
const of = (ord: number) => ({ species: [{ sp: "RB", last_year: 2020 + ord, spawn: true }] }) as unknown as WaterFactsOf;
const facts: WaterFacts = { handles: "h", items: "i", files: ["water-facts"], of };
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
