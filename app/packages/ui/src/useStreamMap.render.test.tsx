/**
 * (T1332 M2 + R3) The stream map card's data: the main stem read from the release (sections, their `lines` measures with an
 * open end, their lengths), core's view over the facts, the water's box. Fakes of the three reads; nothing else asked.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { WaterFactsOf } from "@app/core";
import { LINE_OPEN } from "@app/data/regs/place";
import { lakeNameLookup, stemLakeNames, stemSections, useStreamMap, useWaterStreamMap } from "./useStreamMap";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });

const ORD = 2855;
/** Two parts: the lower river (sections 1, 2) and the upper (3, a tributary's section 9 that is the water's too). */
const store = {
  navRows: async (ord: number) => {
    if (ord !== ORD) throw new Error("asked of another water");
    return { geo: [{ partIx: 0, midSid: 1, mid: [-124.3, 49.3] as const, box: [-124.30, 49.28, -124.26, 49.33] as const },
                   { partIx: 1, midSid: 3, mid: [-124.4, 49.2] as const, box: [-124.60, 49.20, -124.33, 49.30] as const }],
             marks: [], sections: [{ sid: 1, partIx: 0 }, { sid: 2, partIx: 0 }, { sid: 3, partIx: 1 }, { sid: 9, partIx: 1 }], exit: null,
             continues: [] } as never;
  },
  partLengths: async (_ord: number, ix: number) =>
    new Map<number, number | null>(ix === 0 ? [[1, 4000], [2, 11000]] : [[3, 20000], [9, 3000]]),
};
const LINES: Record<number, { blk: number; from: number; to: number }> = {
  1: { blk: 7, from: 0, to: 4000 }, 2: { blk: 7, from: 4000, to: 15000 }, 3: { blk: 7, from: 15000, to: LINE_OPEN },
  9: { blk: 8, from: 0, to: LINE_OPEN },
};
const lines = { hasLines: async () => true, sectionLine: async (sid: number) => LINES[sid] ?? null };
const REACH = facts({
  reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: false },
  falls: [{ km: 15.7, name: "Englishman River Falls", height_m: null }],
});

describe("the stream's main stem, as the release holds it", () => {
  it("each section with a line, its measures (an open end null) and its length; the water's box over its parts", async () => {
    expect(await stemSections(store, lines, ORD)).toEqual({
      sections: [{ sid: 1, blk: 7, from: 0, to: 4000, length: 4000 }, { sid: 2, blk: 7, from: 4000, to: 15000, length: 11000 },
                 { sid: 3, blk: 7, from: 15000, to: null, length: 20000 }, { sid: 9, blk: 8, from: 0, to: null, length: 3000 }],
      polys: [],
      box: [-124.6, 49.2, -124.26, 49.33],
    });
  });

  it("(T1363) a section with no line (the water's own polygon: a canal) is a poly, and the stem lists it beside the lines", async () => {
    const withCanal = { ...store, navRows: async (ord: number) => {
      const nav = await store.navRows(ord) as { sections: { sid: number; partIx: number }[] };
      return { ...nav, sections: [...nav.sections, { sid: 12, partIx: 0 }] } as never;
    } };
    const got = await stemSections(withCanal, lines, ORD);
    expect([got.sections.map((s) => s.sid), got.polys]).toEqual([[1, 2, 3, 9], [12]]);
    const whole = facts({ reach: { salmon: "whole", salmon_km: null, salmon_dam_below: false, steelhead: "whole", steelhead_km: null,
                                   steelhead_dam_below: false } });
    const lakeName = () => null;
    const { result } = renderHook(() => useStreamMap({ store: withCanal, lines, ord: ORD, facts: whole, lakeName }));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect([result.current.value!.stem!.off, result.current.value!.stem!.polys]).toEqual([[9], [12]]);
    expect(result.current.value!.view.reach!.dark).toEqual([1, 2, 3, 9, 12]);
    cleanup();
  });

  it("a release without `lines`: no sections, the box still", async () => {
    expect(await stemSections(store, { hasLines: async () => false, sectionLine: async () => null }, ORD))
      .toEqual({ sections: [], polys: [], box: [-124.6, 49.2, -124.26, 49.33] });
  });
});

describe("useStreamMap", () => {
  afterEach(cleanup);
  const lakeName = () => null;

  it("the card: the reach drawn on the stem, the falls placed, a key naming the water and its stem", async () => {
    const { result } = renderHook(() => useStreamMap({ store, lines, ord: ORD, facts: REACH, lakeName }));
    expect(result.current.state).toBe("loading");
    await waitFor(() => expect(result.current.state).toBe("ready"));
    const m = result.current.value!;
    // the key: the store's identity in this session, the water, its stem's blue line
    expect(m.key).toMatch(/^\d+:2855:7$/);
    const other = renderHook(() => useStreamMap({ store: { ...store }, lines, ord: ORD, facts: REACH, lakeName }));
    await waitFor(() => expect(other.result.current.state).toBe("ready"));
    expect(other.result.current.value!.key).not.toBe(m.key);
    expect(m.stem!.spans.map((s) => s.sid)).toEqual([1, 2, 3]);
    expect(m.stem!.off).toEqual([9]);
    expect(m.view.map).toBe(true);
    expect(m.view.reach!.dark).toEqual([1, 2]);
    expect(m.view.marks).toEqual([{ n: 1, at: { sid: 3, f: expect.closeTo(700 / 20000, 9) } }]);
    expect(m.box).toEqual([-124.6, 49.2, -124.26, 49.33]);
  });

  it("nothing to say: ready null; no facts or no ord: ready null and nothing asked", async () => {
    const { result } = renderHook(() => useStreamMap({ store, lines, ord: ORD, facts: facts({}), lakeName }));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toBeNull();
    const asked: number[] = [];
    const counting = { ...store, navRows: async (o: number) => { asked.push(o); return store.navRows(o); } };
    const none = renderHook(() => useStreamMap({ store: counting, lines, ord: ORD, facts: null, lakeName }));
    expect(none.result.current).toEqual({ state: "ready", value: null, error: null });
    const noOrd = renderHook(() => useStreamMap({ store: counting, lines, ord: null, facts: REACH, lakeName }));
    expect(noOrd.result.current).toEqual({ state: "ready", value: null, error: null });
    expect(asked).toEqual([]);
  });
});

describe("the lakes on the stem, named from core (useWaterStreamMap)", () => {
  afterEach(cleanup);
  /** core: the river (ord 2855, item "gnis:1"), a named lake (40), a lake the release leaves blank (41) */
  const ITEMS: Record<number, string> = { 40: "Mud Lake", 41: "  " };
  const askedItems: number[] = [];
  const core = { ...store, itemOrd: async (id: string) => (id === "gnis:1" ? ORD : null),
                 item: async (ord: number) => { askedItems.push(ord); return { name: ITEMS[ord] ?? "" } as never; } };
  const THROUGH = facts({ stream_lakes: [{ km: 2, lake: 41 }, { km: 9, lake: 40 }, { km: 12, lake: 40 }] });

  it("each lake asked once, a blank name none; the lookup is null for a lake it was not given", async () => {
    askedItems.length = 0;
    const names = await stemLakeNames(core, THROUGH);
    expect([...names]).toEqual([[40, "Mud Lake"]]);
    expect(askedItems).toEqual([40, 41]);
    const look = lakeNameLookup(names);
    expect(look(40)).toBe("Mud Lake");
    expect(look(41)).toBeNull();
    expect(look(7)).toBeNull();
  });

  it("the card by item: the lake rows say the named lake by name and the blank one as a lake; the lookup is stable", async () => {
    const { result, rerender } = renderHook(() => useWaterStreamMap({ store: core, lines, item: "gnis:1", facts: THROUGH }));
    expect(result.current.state).toBe("loading");
    await waitFor(() => expect(result.current.state).toBe("ready"));
    const first = result.current.value!;
    expect(first.view.along!.rows.map((r) => r.words)).toEqual(["A lake", "Mud Lake", "Mud Lake"]);
    rerender();
    expect(result.current.value).toBe(first);
  });

  it("an item the release does not hold, or no item / store / facts: ready null", async () => {
    const gone = renderHook(() => useWaterStreamMap({ store: core, lines, item: "nope", facts: THROUGH }));
    await waitFor(() => expect(gone.result.current.state).toBe("ready"));
    expect(gone.result.current.value).toBeNull();
    expect(renderHook(() => useWaterStreamMap({ store: core, lines, item: null, facts: THROUGH })).result.current)
      .toEqual({ state: "ready", value: null, error: null });
    expect(renderHook(() => useWaterStreamMap({ store: null, lines, item: "gnis:1", facts: THROUGH })).result.current)
      .toEqual({ state: "ready", value: null, error: null });
    expect(renderHook(() => useWaterStreamMap({ store: core, lines, item: "gnis:1", facts: null })).result.current)
      .toEqual({ state: "ready", value: null, error: null });
  });

  it("a lake core cannot read: failed, never a nameless card", async () => {
    const broken = { ...core, item: async () => { throw new Error("core: no item 40"); } };
    const { result } = renderHook(() => useWaterStreamMap({ store: broken, lines, item: "gnis:1", facts: THROUGH }));
    await waitFor(() => expect(result.current.state).toBe("failed"));
    expect(result.current.error!.message).toBe("core: no item 40");
  });
});
