/**
 * (T1629) THE FACTS WINDOW STAYS COVERED UNTIL THE BROWSE MAP HAS DRAWN ITS FIT: switching a card's tabs to Facts showed the browse map at the
 * reader's old camera and in its old look for a moment, then it jumped to the water and recoloured. Now the slot draws its cover from the
 * claim until the map says the fit is drawn (`MapProps.onDrawn` -> `store.reveal(key)`); a fit never drawn gives the window up for the card's
 * own map (W46). The map renderer is replaced by a line (no WebGL in jsdom).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, type LakeFacts } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";
import { FactsWindowContext, factsWindowStore, useFactsWindowOpen, type FactsWindowSpec } from "./shell/factsWindow";
import { WaterFrame } from "./WaterFrame";
import { FACTS_RESTORE_WAIT_MS, useFactsWindow } from "./shell/useFactsWindow";
import { DRAWN_COVER_WAIT_MS, useDrawnCover } from "./shell/drawnCover";
import { WATER_MAP_COVER_ON } from "./water/waterMapCoverOn";
import { FACTS_WINDOW_WAIT_MS } from "./shell/useFactsWindowSlot";

vi.mock("./MiniMap", () => ({ MiniMap: () => <View><Text testID="mini-map">map</Text></View> }));
const mapError = vi.fn();
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: null, error: null }),
                                      mapError: (e: unknown) => mapError(e) }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); vi.useRealTimers(); mapError.mockClear(); });

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), "d768d6e135e62b99");
const LAKE = "gnis:lake" as ItemId;
const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
const src = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12] as unknown as SectionId[], areaHa: 1234 }), waterBox: async () => BOX };
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const mount = (store: ReturnType<typeof factsWindowStore>) =>
  render(<LayoutWidthContext.Provider value={390}><FactsWindowContext.Provider value={store}>
    <WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered lakes={{ file: "ready", facts: FACTS }}
               tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </FactsWindowContext.Provider></LayoutWidthContext.Provider>);
const spec = (key: string, windowY = 80): FactsWindowSpec =>
  ({ key, box: BOX, maxZoom: 15, windowY, height: 200, room: { top: 52, right: 8, bottom: 52, left: 8 }, info: null });
const COVER = "info-depth-map-window-cover";

describe("(T1629) the window's slot is covered until the fit is drawn", () => {
  it("covered from the claim; the browse map's drawn fit lifts the cover; no MiniMap meanwhile", async () => {
    const store = factsWindowStore();
    mount(store);
    expect(await screen.findByTestId(COVER)).toBeTruthy();
    expect(screen.queryByTestId("mini-map")).toBeNull();
    act(() => store.set(spec("lake:gnis:lake")));
    expect(screen.queryByTestId(COVER)).toBeTruthy();   // asked and fitted, not yet drawn
    act(() => store.reveal("lake:gnis:lake"));
    expect(screen.queryByTestId(COVER)).toBeNull();
    expect(screen.queryByTestId("mini-map")).toBeNull();
  });
  it("a fit never drawn: the window is given up after the wait and the card draws its own map, never a cover that stays", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const store = factsWindowStore();
    mount(store);
    await screen.findByTestId(COVER);
    act(() => { vi.advanceTimersByTime(FACTS_WINDOW_WAIT_MS); });
    expect(screen.queryByTestId(COVER)).toBeNull();
    expect(await screen.findByTestId("mini-map")).toBeTruthy();
    expect(store.claimed()).toBe(false);
    expect(mapError).toHaveBeenCalledTimes(1);   // W46: reported, never silent
  });
});

describe("(T1629) the store's reveal", () => {
  it("is cleared by another water or none, kept by a re-measure of the same water, and needs an ask", () => {
    const store = factsWindowStore();
    store.reveal("lake:a");
    expect(store.revealed()).toBe(false);   // nothing asked: nothing to show
    store.set(spec("lake:b"));
    store.reveal("lake:a");
    expect(store.revealed()).toBe(false);   // a draw said for another water reveals nothing
    store.set(spec("lake:a"));
    store.reveal("lake:a");
    expect(store.revealed()).toBe(true);
    store.set(spec("lake:a", 96));
    expect(store.revealed()).toBe(true);
    store.set(spec("lake:b"));
    expect(store.revealed()).toBe(false);
    store.reveal("lake:b");
    store.set(null);
    expect(store.revealed()).toBe(false);
  });
  it("the window state's `drawn` (handed to the browse map's onDrawn) reveals it", () => {
    const store = factsWindowStore();
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    act(() => { result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    expect(result.current.store!.revealed()).toBe(false);
    act(() => result.current.win!.drawn!());
    expect(result.current.store!.revealed()).toBe(true);
    void store;
  });
  it("(T2217) a slot that got its height late (the marks' key came in under the map) is fitted again, and covered until that is drawn", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 360, 640) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    const store = result.current.store!, tall = { ...spec("lake:a"), height: 250 };
    act(() => { store.claim(); });
    act(() => store.set(tall));
    const first = result.current.win!;
    act(() => first.drawn!());
    expect(store.revealed()).toBe(true);
    act(() => store.set({ ...tall, height: 174 }));
    const second = result.current.win!;
    expect(second.fit.key).not.toBe(first.fit.key);   // MUTATION: the key without the slot -> the map keeps the camera for 250 and the lake's south is cut off
    expect(second.fit.camera).not.toEqual(first.fit.camera);
    expect(store.revealed()).toBe(false);
    act(() => first.drawn!());                          // the old camera's draw, said late
    expect(store.revealed()).toBe(false);
    act(() => second.drawn!());
    expect(store.revealed()).toBe(true);
    act(() => store.set({ ...tall, height: 174, info: {} as never }));   // new marks on the same slot: no new fit, no cover
    expect([result.current.win!.fit.key, store.revealed()]).toEqual([second.fit.key, true]);
  });
  it("each opening of the window is a new fit key: a quick Facts -> Rules -> Facts never takes the last opening's draw", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    act(() => { result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    const first = result.current.win!.fit.key;
    act(() => result.current.store!.set(null));
    act(() => result.current.store!.set(spec("lake:a")));
    expect(result.current.win!.open).toBe(true);
    expect(result.current.win!.fit.key).not.toBe(first);
  });
});

describe("(T1629) leaving Facts shows the reader's camera and look in the very commit the slot goes", () => {
  it("a window still holding its ask (the slot unmounted, its cleanup a step later) already hands the browse map the restore: closed, the reader's camera, no marks, no lock", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result, rerender } = renderHook(({ front }) => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front }), { initialProps: { front: false } });
    const store = result.current.store!;
    let release = () => {};
    act(() => { release = store.claim(); });
    act(() => store.set(spec("lake:a")));
    expect(result.current.win?.open).toBe(true);
    const openKey = result.current.win!.fit.key;
    camera.current = { lon: -122.4, lat: 49.35, zoom: 12 };
    rerender({ front: true });   // the card closes: the browse map is in front in the commit the slot goes
    act(() => release());   // the slot's claim goes; store.set(null) has not run yet
    expect(store.get()).not.toBeNull();
    expect(result.current.win).toMatchObject({ open: false, info: null, look: null, lockTo: null, fit: { camera: { lon: -123, lat: 49, zoom: 7 }, instant: true } });
    const restoreKey = result.current.win!.fit.key;
    expect(restoreKey).not.toBe(openKey);
    act(() => store.set(null));   // the effect's own hand-back: the same key, so the map is not sent the restore twice
    expect(result.current.win?.fit.key).toBe(restoreKey);
  });
});

describe("(T1629) leaving Facts (ported from the Mac lane's reference)", () => {
  it("the window is closed in the commit the slot goes, though its ask is taken away a step later", () => {
    const store = factsWindowStore();
    const wrap = ({ children }: { children: React.ReactNode }) => <FactsWindowContext.Provider value={store}>{children}</FactsWindowContext.Provider>;
    const { result } = renderHook(() => useFactsWindowOpen(), { wrapper: wrap });
    let release = () => {};
    act(() => { release = store.claim(); store.set(spec("lake:a")); });
    expect(result.current).toBe(true);
    act(() => release());   // the slot unmounted: its ask is still in the store
    expect(store.get()).not.toBeNull();
    expect(result.current).toBe(false);
  });
  it("only the Facts view's frame is see-through while the window stands: another view's frame keeps its ground", () => {
    const store = factsWindowStore();
    store.claim(); store.set(spec("lake:a"));
    const ground = (face: "info" | "regulations") => {
      render(<FactsWindowContext.Provider value={store}><WaterFrame palette={LIGHT} face={face}><Text>body</Text></WaterFrame></FactsWindowContext.Provider>);
      const bg = getComputedStyle(screen.getByTestId("water-frame")).backgroundColor;
      cleanup();
      return bg;
    };
    const dom = (hex: string) => { const e = document.createElement("div"); e.style.backgroundColor = hex; return e.style.backgroundColor; };
    expect([ground("info") === dom(LIGHT.card), ground("regulations")]).toEqual([false, dom(LIGHT.card)]);
  });
});

describe("(T1629, device run 7) a tab switch releases the slot under the card still in front: the Facts map never moves in it", () => {
  const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
  const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
  const open = () => {
    const h = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    let release = () => {};
    act(() => { release = h.result.current.store!.claim(); });
    act(() => h.result.current.store!.set(spec("lake:a")));
    return { ...h, release: () => release() };
  };
  it("the window stays at the Facts camera and look until two frames after the release, then the restore goes (covered under the next view)", async () => {
    const { result, release } = open();
    const factsKey = result.current.win!.fit.key;
    act(() => release());
    act(() => result.current.store!.set(null));   // the slot unmounted: claim and ask both gone
    expect(result.current.win).toMatchObject({ open: true, fit: { key: factsKey } });
    expect(result.current.restoring).toBe(false);
    await act(async () => { await new Promise((r) => setTimeout(r, 80)); });   // two frames later
    expect(result.current.win).toMatchObject({ open: false, look: null, fit: { key: "facts-back:1", camera: { lon: -123, lat: 49, zoom: 7 } } });
  });
  it("the Facts slot back within the two frames (Facts > Rules > Facts) keeps the window and sends no restore", async () => {
    const { result, release } = open();
    act(() => release());
    act(() => { result.current.store!.claim(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
    expect(result.current.win?.open).toBe(true);
  });
});

describe("(T1629, owner 2026-12-18 \"A: hold the card\") a close asked while the window stands is held until the browse map has drawn the reader's view", () => {
  const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
  const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
  let release = () => {};
  const open = () => {
    const h = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    act(() => { release = h.result.current.store!.claim(); });
    act(() => h.result.current.store!.set(spec("lake:a")));
    return h;
  };
  it("× is held: the cover first, then the restore while the slot still stands; the close fires only after the map's draw", async () => {
    const { result } = open();
    const fire = vi.fn();
    let held = false;
    act(() => { held = result.current.leave(fire); });
    expect(held).toBe(true);
    // (device run 5) the commit that shows the cover sends no restore: the window is still the Facts window in it
    expect([result.current.leaving, result.current.win!.open, result.current.restoring]).toEqual([true, true, false]);
    await act(async () => { await new Promise((r) => setTimeout(r, 80)); });   // two frames later
    expect([result.current.leaving, result.current.win!.open, result.current.win!.fit.key, result.current.store!.claimed(), fire.mock.calls.length]).toEqual([true, false, "facts-back:1", true, 0]);
    act(() => result.current.restoreDrawn());
    expect(fire).toHaveBeenCalledTimes(1);
    // the close fired but the route has not moved yet: the browse map is never handed the Facts window again (device run 4: it flipped back to the Facts look)
    expect([result.current.win!.open, result.current.leaving, result.current.restoring]).toEqual([false, true, false]);
    act(() => { release(); });
    act(() => result.current.store!.set(null));   // the card went: the slot's ask is taken away
    expect([result.current.win!.open, result.current.leaving]).toEqual([false, false]);
  });
  it("a restore never drawn: the close fires after the wait and it is reported", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result } = open();
    const fire = vi.fn();
    act(() => { result.current.leave(fire); });
    act(() => { vi.advanceTimersByTime(100); });   // the restore goes out after the cover's frames
    act(() => { vi.advanceTimersByTime(FACTS_RESTORE_WAIT_MS); });
    expect([fire.mock.calls.length, mapError.mock.calls.length]).toEqual([1, 1]);
  });
  it("nothing is held when no window stands: the close goes at once", () => {
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    expect(result.current.leave(() => undefined)).toBe(false);
  });
});

describe("(T1629, Mac device run 2026-12-18) leaving Facts is covered until the reader's camera is drawn", () => {
  const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
  const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
  it("the window's going sends the restore and holds `restoring` until the browse map's onDrawn says it is drawn", () => {
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: true }));
    let release = () => {};
    act(() => { release = result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    expect([result.current.win!.open, result.current.restoring]).toEqual([true, false]);
    act(() => release());   // x: the slot's claim goes, its ask a step later: the derived close is covered already
    expect([result.current.win!.open, result.current.win!.fit.key, result.current.restoring]).toEqual([false, "facts-back:1", true]);
    act(() => result.current.store!.set(null));
    expect([result.current.win!.fit.key, result.current.restoring]).toEqual(["facts-back:1", true]);
    act(() => result.current.restoreDrawn());
    expect(result.current.restoring).toBe(false);
    expect(mapError).not.toHaveBeenCalled();
  });
  it("a draw said in the derived close's commit, before the effect's own hand-back, is kept (by key): no cover left waiting", () => {
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: true }));
    let release = () => {};
    act(() => { release = result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    act(() => release());
    act(() => result.current.restoreDrawn());
    act(() => result.current.store!.set(null));
    expect(result.current.restoring).toBe(false);
  });
  it("the window opening again ends the restore's wait (its own cover holds the slot)", () => {
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    act(() => { result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    act(() => result.current.store!.set(null));
    expect(result.current.restoring).toBe(true);
    act(() => result.current.store!.set(spec("lake:a")));
    expect(result.current.restoring).toBe(false);
  });
  it("a restore never drawn: the map is shown after the wait and it is reported; behind a page it waits without counting", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, rerender } = renderHook(({ front }) => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front }),
                                            { initialProps: { front: false } });
    act(() => { result.current.store!.claim(); });
    act(() => result.current.store!.set(spec("lake:a")));
    act(() => result.current.store!.set(null));   // Facts > Rules: the page stays over the map
    act(() => { vi.advanceTimersByTime(FACTS_RESTORE_WAIT_MS * 2); });
    expect([result.current.restoring, mapError.mock.calls.length]).toEqual([true, 0]);
    rerender({ front: true });   // then x: the map comes to the front, still not drawn
    act(() => { vi.advanceTimersByTime(FACTS_RESTORE_WAIT_MS); });
    expect([result.current.restoring, mapError.mock.calls.length]).toEqual([false, 1]);   // W46: reported, never a cover that stays
  });
});

describe("(T1629) a map covered until its first whole draw (the water's Map view on a phone)", () => {
  it("covered from the mount; onDrawn is handed only once armed; the first draw lifts it for good", () => {
    const { result, rerender } = renderHook(({ armed }) => useDrawnCover(true, armed, "test map"), { initialProps: { armed: false } });
    expect([result.current.covered, result.current.drawn]).toEqual([true, undefined]);
    rerender({ armed: true });
    act(() => result.current.drawn!());
    expect([result.current.covered, result.current.drawn]).toEqual([false, undefined]);
    rerender({ armed: false });
    rerender({ armed: true });
    expect(result.current.covered).toBe(false);
  });
  it("off (the web): never covered, hands no onDrawn", () => {
    const { result } = renderHook(() => useDrawnCover(false, true, "test map"));
    expect([result.current.covered, result.current.drawn]).toEqual([false, undefined]);
  });
  it("a first draw that never comes: shown after the wait, counted from armed, and reported", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, rerender } = renderHook(({ armed }) => useDrawnCover(true, armed, "test map"), { initialProps: { armed: false } });
    act(() => { vi.advanceTimersByTime(DRAWN_COVER_WAIT_MS * 2); });
    expect([result.current.covered, mapError.mock.calls.length]).toEqual([true, 0]);
    rerender({ armed: true });
    act(() => { vi.advanceTimersByTime(DRAWN_COVER_WAIT_MS); });
    expect([result.current.covered, mapError.mock.calls.length]).toEqual([false, 1]);
    expect(String(mapError.mock.calls[0]![0])).toBe("Error: T1629: the test map did not draw in 4000 ms; shown uncovered");
  });
  it("WATER_MAP_COVER_ON is false on the web (the tests' platform): nothing shows through a canvas", () => {
    expect(WATER_MAP_COVER_ON).toBe(false);
  });
});
