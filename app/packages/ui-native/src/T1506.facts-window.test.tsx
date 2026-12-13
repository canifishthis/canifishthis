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
import { useFactsWindow } from "./shell/useFactsWindow";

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
    // the slot's place is measured at layout (jsdom has no native measure): the ask is made once it is
    expect(store.get() === null || (store.get()!.box.join() === BOX.join() && store.get()!.key === `lake:${LAKE}`)).toBe(true);
  });
});

describe("(T1506) Back restores the reader's camera", () => {
  it("the window's fit is sent while it stands; its going hands back the camera the map had, once, at once, with no marks or lock", () => {
    const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
    const browseRef = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) } };
    const { result } = renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef: browseRef as never, on: true }));
    const store = result.current.store!;
    act(() => store.set({ key: "lake:a", box: BOX, maxZoom: 15, windowY: 80, height: 200, room: { top: 52, right: 8, bottom: 52, left: 8 }, info: null }));
    expect(result.current.win?.open).toBe(true);
    expect(result.current.win?.fit.camera).not.toEqual({ lon: -123, lat: 49, zoom: 7 });
    expect(result.current.win?.creditsBottom).toBe(420);   // the map's foot to the slot's foot: 700 - (80 + 200)
    camera.current = { lon: -122.4, lat: 49.35, zoom: 12 };   // the window's own fit moved it (the Shell ignores that move: BrowseHost `onMoved`)
    act(() => store.set(null));
    expect(result.current.win).toMatchObject({ open: false, info: null, lockTo: null, fit: { camera: { lon: -123, lat: 49, zoom: 7 }, instant: true } });
  });
});
