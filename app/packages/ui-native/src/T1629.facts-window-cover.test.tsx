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
import { FactsWindowContext, factsWindowStore, type FactsWindowSpec } from "./shell/factsWindow";
import { useFactsWindow } from "./shell/useFactsWindow";
import { FACTS_WINDOW_WAIT_MS } from "./shell/useFactsWindowSlot";

vi.mock("./MiniMap", () => ({ MiniMap: () => <View><Text testID="mini-map">map</Text></View> }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: null, error: null }) }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); vi.useRealTimers(); });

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
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true }));
    act(() => result.current.store!.set(spec("lake:a")));
    expect(result.current.store!.revealed()).toBe(false);
    act(() => result.current.win!.drawn!());
    expect(result.current.store!.revealed()).toBe(true);
    void store;
  });
  it("each opening of the window is a new fit key: a quick Facts -> Rules -> Facts never takes the last opening's draw", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true }));
    act(() => result.current.store!.set(spec("lake:a")));
    const first = result.current.win!.fit.key;
    act(() => result.current.store!.set(null));
    act(() => result.current.store!.set(spec("lake:a")));
    expect(result.current.win!.open).toBe(true);
    expect(result.current.win!.fit.key).not.toBe(first);
  });
});
