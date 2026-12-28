/**
 * (T376) The watershed group a Conditions view is about: the map's (T417: the one most on screen, asked at rest, on
 * Conditions only) and a
 * water's own (its tap, else its own point) — never one for the other, and a failure said, never an empty answer.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { Basin, ItemId, SectionId, WaterSource } from "@app/data";
import { startBounds, uncovered, useViewBasin, useWaterBasin, waterBasin, type ViewCover } from "./basin";

afterEach(cleanup);

const CHWK: Basin = { id: "CHWK", name: "Chilliwack River" };
const LFRA: Basin = { id: "LFRA", name: "Lower Fraser" };
const BARE: ViewCover = { top: 0, bottom: 0, width: 0, height: 0 };
type Box = readonly [number, number, number, number];
/**
 * West of lon 0: Chilliwack; 0 to 10: Lower Fraser; past 10: no group. Every point and box asked is recorded. A box is
 * answered by the larger overlap (`BasinGrid.mostIn` in miniature); a box of one point, by that point.
 */
const source = (asked: { lon: number; lat: number }[] = [], extra: Partial<WaterSource> = {}, boxes: Box[] = []) => ({
  basinAt: async (p: { lon: number; lat: number }) => { asked.push({ lon: p.lon, lat: p.lat });
                                                         return p.lon < 0 ? CHWK : p.lon < 10 ? LFRA : null; },
  basinIn: async (b: Box) => {
    boxes.push(b);
    const [w, , e] = b;
    if (w === e) return w < 0 ? CHWK : w < 10 ? LFRA : null;
    const c = Math.max(0, Math.min(e, 0) - w), l = Math.max(0, Math.min(e, 10) - Math.max(w, 0));
    return c === 0 && l === 0 ? null : c >= l ? CHWK : LFRA;
  },
  waterPoint: async (item: ItemId) => (item === ("gnis:1" as ItemId) ? { lon: 5, lat: 49 } : null),
  ...extra,
} as unknown as WaterSource);

describe("waterBasin: the water's own place, never the map's centre", () => {
  it("a tap on the water: the group the tap is in", async () => {
    expect(await waterBasin(source(), { item: "gnis:1" as ItemId, tapSid: 7 as SectionId, at: { lon: -1, lat: 49 } }))
      .toEqual(CHWK);
  });
  it("opened without a tap: the group of the water's own point", async () => {
    expect(await waterBasin(source(), { item: "gnis:1" as ItemId, tapSid: null, at: null })).toEqual(LFRA);
  });
  it("its place in no group: null (a fact, not a failure)", async () => {
    expect(await waterBasin(source([], { waterPoint: async () => ({ lon: 20, lat: 49 }) } as Partial<WaterSource>),
                            { item: "gnis:1" as ItemId, tapSid: null, at: null })).toBeNull();
  });
  it("THROWS where it has no place: a reach without its tap point, a water without geometry, a source without groups",
     async () => {
    await expect(waterBasin(source(), { item: null, tapSid: 7 as SectionId, at: null })).rejects.toThrow("without the point");
    await expect(waterBasin(source(), { item: "gnis:2" as ItemId, tapSid: null, at: null })).rejects.toThrow("no geometry");
    await expect(waterBasin({} as WaterSource, { item: null, tapSid: 7 as SectionId, at: { lon: 0, lat: 0 } }))
      .rejects.toThrow("carries no watershed groups");
  });
  it("(T1689) useWaterBasin: a failed look-up is asked again when the reader asks", async () => {
    let down = true;
    const flaky = { ...source(), basinAt: async (...a: Parameters<NonNullable<WaterSource["basinAt"]>>) => { if (down) throw new Error("503"); return source().basinAt!(...a); } } as WaterSource;
    const w = { item: null, tapSid: null, at: { lon: 0.5, lat: 0.5 } };
    const h = renderHook(({ n }) => useWaterBasin(flaky, w, true, n), { initialProps: { n: 0 } });
    await waitFor(() => expect(h.result.current.state).toBe("failed"));
    down = false;
    h.rerender({ n: 1 });
    await waitFor(() => expect(h.result.current.state).toBe("ready"));
  });
  it("useWaterBasin: ready with the group, failed with the reason", async () => {
    const ok = renderHook(() => useWaterBasin(source(), { item: "gnis:1" as ItemId, tapSid: null, at: null }));
    await waitFor(() => expect(ok.result.current).toEqual({ state: "ready", value: LFRA, error: null }));
    const bad = renderHook(() => useWaterBasin(source(), { item: "gnis:2" as ItemId, tapSid: null, at: null }));
    await waitFor(() => expect(bad.result.current.state).toBe("failed"));
  });
});

describe("useViewBasin (T417): the group most on the map, asked at rest", () => {
  it("asks the start (a point: the map has not drawn yet), then each rest by its bounds; renders only on a new group",
     async () => {
    const boxes: Box[] = [];
    const s = source([], {}, boxes);
    let renders = 0;
    const h = renderHook(() => { renders++; return useViewBasin(s, true, { lon: 1, lat: 49 }, BARE); });
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(LFRA));
    expect(boxes).toEqual([[1, 49, 1, 49]]);
    const before = renders;
    act(() => h.result.current.noteView({ lon: 2, lat: 49, bounds: [1, 48, 3, 50] }));      // the same group: no render
    await waitFor(() => expect(boxes).toHaveLength(2));
    expect(boxes.at(-1)).toEqual([1, 48, 3, 50]);
    expect(renders).toBe(before);
    act(() => h.result.current.noteView({ lon: -3, lat: 49, bounds: [-4, 48, -2, 50] }));
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(CHWK));
    act(() => h.result.current.noteView({ lon: 30, lat: 49, bounds: [29, 48, 31, 50] }));  // nothing on screen: null
    await waitFor(() => expect(h.result.current.viewBasin).toBeNull());
  });
  it("the owner's case: centred on the sea beside a group, the group on screen answers — never none", async () => {
    const s = source();
    const h = renderHook(() => useViewBasin(s, true, { lon: -3, lat: 49 }, BARE));
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(CHWK));
    // centre lon 11 (the sea), the Lower Fraser reaching in from the west edge
    act(() => h.result.current.noteView({ lon: 11, lat: 49, bounds: [8, 48, 14, 50] }));
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(LFRA));
    // centre in Chilliwack (lon -0.5) is the Chilliwack only when it holds more of the screen
    act(() => h.result.current.noteView({ lon: 1, lat: 49, bounds: [-3, 48, 5, 50] }));     // 3 vs 5 wide: LFRA stays
    act(() => h.result.current.noteView({ lon: -0.5, lat: 49, bounds: [-4, 48, 3, 50] }));  // 4 vs 3: Chilliwack
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(CHWK));
  });
  it("off Conditions nothing is asked and the answer is withdrawn; back on, the last view noted is asked", async () => {
    const boxes: Box[] = [];
    const s = source([], {}, boxes);
    const h = renderHook(({ on }) => useViewBasin(s, on, { lon: 1, lat: 49 }, BARE), { initialProps: { on: false } });
    act(() => h.result.current.noteView({ lon: -3, lat: 49, bounds: [-4, 48, -2, 50] }));
    expect(boxes).toEqual([]);
    expect(h.result.current.viewBasin).toBeUndefined();
    h.rerender({ on: true });
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(CHWK));
    expect(boxes).toEqual([[-4, 48, -2, 50]]);
    h.rerender({ on: false });
    await waitFor(() => expect(h.result.current.viewBasin).toBeUndefined());
  });
  it("a source or release without groups: the error, never null", async () => {
    const h = renderHook(() => useViewBasin({} as WaterSource, true, { lon: 1, lat: 49 }, BARE));
    await waitFor(() => expect(h.result.current.viewBasinError?.message).toMatch("carries no watershed groups"));
    expect(h.result.current.viewBasin).toBeUndefined();
  });
});

describe("(T1934) the part of the map under the search bar and the line of days is not on the screen", () => {
  const y = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));
  it("takes the strips off on the map's own scale; west and east stay", () => {
    const [w, s, e, n] = uncovered([-124, 49, -122, 51], { top: 80, bottom: 200, width: 400, height: 800 });
    expect([w, e]).toEqual([-124, -122]);
    const span = y(51) - y(49);
    expect((y(s) - y(49)) / span).toBeCloseTo(0.25, 9);
    expect((y(51) - y(n)) / span).toBeCloseTo(0.1, 9);
  });
  it("nothing over it, no height known, or no map left between them: the bounds as they are", () => {
    const b = [-124, 49, -122, 51] as const;
    expect(uncovered(b, { top: 0, bottom: 0, width: 400, height: 800 })).toEqual(b);
    expect(uncovered(b, { top: 80, bottom: 200, width: 0, height: 0 })).toBe(b);
    expect(uncovered(b, { top: 400, bottom: 400, width: 400, height: 800 })).toBe(b);
  });
  it("the view is asked by the part on the screen, and once more when a strip is laid out; a small change asks nothing", async () => {
    const boxes: Box[] = [];
    const s = source([], {}, boxes);
    const h = renderHook(({ cover }) => useViewBasin(s, true, { lon: 1, lat: 49 }, cover), { initialProps: { cover: BARE } });
    act(() => h.result.current.noteView({ lon: 2, lat: 50, bounds: [1, 49, 3, 51] }));
    expect(boxes.at(-1)).toEqual([1, 49, 3, 51]);
    const laid = { top: 80, bottom: 200, width: 400, height: 800 };
    h.rerender({ cover: laid });
    expect(boxes).toHaveLength(3);
    expect(boxes.at(-1)).toEqual(uncovered([1, 49, 3, 51], laid));
    h.rerender({ cover: { ...laid, bottom: 220 } });
    expect(boxes).toHaveLength(3);
    h.rerender({ cover: { ...laid, bottom: 60 } });
    expect(boxes).toHaveLength(4);
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(LFRA));
  });
});

describe("(T1936) the first answer is about the whole map on the screen, not about its middle point", () => {
  const start = { lon: 12, lat: 49, zoom: 6 };   // the middle is past lon 10, in no group
  const size = { top: 80, bottom: 200, width: 400, height: 800 };
  it("the bounds of the camera a map starts on: 512 px tiles, as MapLibre and Mapbox draw", () => {
    const [w, s, e, n] = startBounds({ lon: 0, lat: 0, zoom: 0 }, { ...size, width: 512, height: 512 })!;
    expect([w, e]).toEqual([-180, 180]);
    expect(n).toBeCloseTo(85.0511, 4);
    expect(s).toBeCloseTo(-85.0511, 4);
    expect(startBounds({ lon: 0, lat: 0 }, size)).toBeUndefined();
    expect(startBounds(start, BARE)).toBeUndefined();
  });
  it("names the group on the screen as soon as the map has its size, before any move", async () => {
    const boxes: Box[] = [];
    const s = source([], {}, boxes);
    const h = renderHook(({ cover }) => useViewBasin(s, true, start, cover), { initialProps: { cover: BARE } });
    h.rerender({ cover: size });
    expect(boxes.at(-1)).toEqual(uncovered(startBounds(start, size)!, size));
    await waitFor(() => expect(h.result.current.viewBasin).toEqual(LFRA));
  });
});
