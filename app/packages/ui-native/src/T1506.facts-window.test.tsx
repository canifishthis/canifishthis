/**
 * (T1506: `shell/factsWindow.ts`) THE FACTS MAP SLOT AS A WINDOW ONTO THE KEPT BROWSE MAP.
 *   - a card standing over the kept browse map (the Shell offers the store): its lake map slot mounts NO MiniMap, it asks the store for
 *     the lake's box; with no store (no browse map kept behind the card, or the web) the MiniMap is drawn as before;
 *   - Back (the slot going): the camera the reader's map had when the window opened is handed back once, at once (`instant`),
 *     with the marks and the lock dropped.
 * The map renderer is replaced by a line (no WebGL in jsdom).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, type LakeFacts } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";
import { FactsWindowContext, factsWindowStore } from "./shell/factsWindow";
import { nextRestoreHold, useFactsWindow, type FactsWindowState } from "./shell/useFactsWindow";
import { FACTS_WINDOW_ON } from "./shell/factsWindowOn";

vi.mock("./MiniMap", () => ({ MiniMap: () => <View><Text testID="mini-map">map</Text></View> }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: null, error: null }) }));
const { WaterInfo } = await import("./WaterViews");
afterEach(cleanup);

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
const src = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12] as unknown as SectionId[], areaHa: 1234 }), waterBox: async () => BOX };
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const mount = (store: ReturnType<typeof factsWindowStore> | null) =>
  render(<LayoutWidthContext.Provider value={390}><FactsWindowContext.Provider value={store}>
    <WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered lakes={{ file: "ready", facts: FACTS }}
               tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </FactsWindowContext.Provider></LayoutWidthContext.Provider>);

describe("(T1506) the Facts slot over the kept browse map", () => {
  it("no store: the card's own MiniMap is drawn", async () => {
    mount(null);
    expect(await screen.findByTestId("mini-map")).toBeTruthy();
  });
  it("a store (the card stands over the kept browse map): no MiniMap mounts, the slot asks for the lake's box", async () => {
    const store = factsWindowStore();
    mount(store);
    await screen.findByTestId("info-depth-map");
    expect(screen.queryByTestId("mini-map")).toBeNull();
    // the slot says it IS a window from its first layout (the page turns see-through with it); its place is measured later (jsdom has no native measure)
    expect(store.claimed()).toBe(true);
  });
  it("(T2172) no layer over the window takes the map's touches: each one from the slot up to the page's frame passes them on", async () => {
    const store = factsWindowStore();
    mount(store);
    const slot = await screen.findByTestId("info-depth-map");
    act(() => store.set({ key: "facts:lake:a", box: BOX, maxZoom: 14, windowY: 100, height: 240, room: {} as never, info: null as never }));   // measured: the frame is see-through too
    const takes: string[] = [], frame = screen.getByTestId("water-frame");
    for (let e = slot.parentElement!; e !== frame; e = e.parentElement!)
      if (getComputedStyle(e).pointerEvents !== "none") takes.push(e.outerHTML.slice(0, 120));
    expect(takes).toEqual([]);
  });
});

describe("(T1506) Back restores the reader's camera", () => {
  it("the window's fit is sent while it stands; its going hands back the camera the map had, once, at once, with no marks or lock", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    const store = result.current.store!;
    act(() => { store.claim(); });   // the slot claims at its first layout, before it asks
    act(() => store.set({ key: "lake:a", box: BOX, maxZoom: 15, windowY: 80, height: 200, room: { top: 52, right: 8, bottom: 52, left: 8 }, info: null }));
    expect(result.current.win?.open).toBe(true);
    expect(result.current.win?.box).toEqual(BOX);   // (T1742) where the browse map reads the water's line
    expect(result.current.win?.fit.camera).not.toEqual({ lon: -123, lat: 49, zoom: 7 });
    expect(result.current.win?.creditsBottom).toBe(420);   // the map's foot to the slot's foot: 700 - (80 + 200)
    camera.current = { lon: -122.4, lat: 49.35, zoom: 12 };   // the window's own fit moved it (the Shell ignores that move: BrowseHost `onMoved`)
    act(() => store.set(null));
    expect(result.current.win).toMatchObject({ open: false, info: null, lockTo: null, fit: { camera: { lon: -123, lat: 49, zoom: 7 }, instant: true } });
  });
});

describe("(T1506) Back's restore is held, and wins", () => {
  const back = (n: number): FactsWindowState => ({ open: false, creditsBottom: 0, info: null, look: null, box: null, lockTo: null, closedLand: null, drawn: null, fit: { key: `facts-back:${n}`, bbox: null, camera: { lon: -123, lat: 49, zoom: 7 }, instant: true } });
  const open: FactsWindowState = { ...back(0), open: true, fit: { key: "facts:lake:a", bbox: null, camera: { lon: -122.4, lat: 49.35, zoom: 12 }, instant: true } };
  it("after a search or a fly (a shell subject whose key stays the same), the restore stays the fit, also after the 3 s clear: no re-fit to the old box", () => {
    let hold = nextRestoreHold(null, { winOpen: true, win: open, shellKey: "search:cultus" });
    expect(hold).toBeNull();
    hold = nextRestoreHold(hold, { winOpen: false, win: back(1), shellKey: "search:cultus" });
    expect(hold?.fit.key).toBe("facts-back:1");
    hold = nextRestoreHold(hold, { winOpen: false, win: null, shellKey: "search:cultus" });   // the 3 s clear: the Shell's state goes null
    expect(hold?.fit.key).toBe("facts-back:1");
    expect(nextRestoreHold(hold, { winOpen: false, win: null, shellKey: "search:cultus" })).toBe(hold);
  });
  it("a new fly, search pick or arrival ends the hold; the window opening again ends it too", () => {
    const hold = nextRestoreHold(null, { winOpen: false, win: back(1), shellKey: "fly:1" });
    expect(nextRestoreHold(hold, { winOpen: false, win: null, shellKey: "fly:2" })).toBeNull();
    expect(nextRestoreHold(hold, { winOpen: true, win: open, shellKey: "fly:1" })).toBeNull();
  });
  it("a second Back is a new restore", () => {
    let hold = nextRestoreHold(null, { winOpen: false, win: back(1), shellKey: "fly:1" });
    hold = nextRestoreHold(hold, { winOpen: false, win: back(2), shellKey: "fly:1" });
    expect(hold?.fit.key).toBe("facts-back:2");
  });
});

describe("(T1506) the window is a phone's, and the camera is saved at once", () => {
  it("FACTS_WINDOW_ON is false on the web", () => { expect(FACTS_WINDOW_ON).toBe(false); });
  it("the reader's camera is taken when the slot asks, not in the async measure: a quick Back restores the reader's, never the lake's", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: () => undefined } };   // the measure never answers before Back
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true, front: false }));
    const store = result.current.store!;
    act(() => { store.claim(); });   // the slot claims at its first layout, before it asks
    act(() => store.set({ key: "lake:a", box: BOX, maxZoom: 15, windowY: 80, height: 200, room: { top: 52, right: 8, bottom: 52, left: 8 }, info: null }));
    camera.current = { lon: -122.4, lat: 49.35, zoom: 12 };   // the lake's camera, arriving after the ask
    act(() => store.set(null));
    expect(result.current.win).toMatchObject({ open: false, fit: { camera: { lon: -123, lat: 49, zoom: 7 } } });
  });
});
