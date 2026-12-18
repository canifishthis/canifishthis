/**
 * (T1629: `shell/FactsWindowCover.tsx`, `shell/factsWindow.ts`) THE FACTS SLOT STAYS COVERED UNTIL THE BROWSE MAP HAS DRAWN WHAT IT ASKED.
 * Owner 2026-12-17: switching a card's tab to Facts showed the map in the wrong place, then it jumped and recoloured.
 *   - a slot that claims the window draws its own cover from the claim, before its place is measured or any fit is sent;
 *   - the cover stays through the ask and the fit (`win.open` with the fit sent): only the map saying it DREW that fit takes it off;
 *   - a new fit covers it again; the last release resets it; a fit that never draws is let go after `FIT_LATE_MS`, reported (W46);
 *   - leaving Facts (the slot going) is the frame's ground in the same commit (`useFactsWindowOpen` needs the slot standing).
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
import { FactsWindowContext, factsWindowStore, useFactsWindowOpen } from "./shell/factsWindow";
import { FIT_LATE_MS, useFactsWindow } from "./shell/useFactsWindow";

vi.mock("./MiniMap", () => ({ MiniMap: () => <View><Text testID="mini-map">map</Text></View> }));
const mapError = vi.fn();
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: null, error: null }), mapError: (e: unknown) => mapError(e) }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); vi.useRealTimers(); mapError.mockClear(); });

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
const src = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12] as unknown as SectionId[], areaHa: 1234 }), waterBox: async () => BOX };
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const mount = (store: ReturnType<typeof factsWindowStore>) =>
  render(<LayoutWidthContext.Provider value={390}><FactsWindowContext.Provider value={store}>
    <WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered lakes={{ file: "ready", facts: FACTS }}
               tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </FactsWindowContext.Provider></LayoutWidthContext.Provider>);
const ASK = { key: "lake:a", box: BOX, maxZoom: 15, windowY: 80, height: 200, room: { top: 52, right: 8, bottom: 52, left: 8 }, info: null } as const;
const browse = { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(0, 0, 390, 700) };

describe("(T1629) the slot's cover", () => {
  it("is drawn from the claim, before any fit; only the map's draw takes it off", async () => {
    const store = factsWindowStore();
    mount(store);
    const cover = await screen.findByTestId("info-depth-map-cover");
    expect(cover).toBeTruthy();
    expect(store.claimed()).toBe(true);
    expect(store.drawn()).toBe(false);
    act(() => store.setDrawn(true));
    expect(screen.queryByTestId("info-depth-map-cover")).toBeNull();
  });
  it("a slot that goes and comes back is covered again (the last release resets it)", async () => {
    const store = factsWindowStore();
    const first = mount(store);
    await screen.findByTestId("info-depth-map-cover");
    act(() => store.setDrawn(true));
    first.unmount();
    expect(store.claimed()).toBe(false);
    expect(store.drawn()).toBe(false);
    mount(store);
    expect(await screen.findByTestId("info-depth-map-cover")).toBeTruthy();
  });
});

describe("(T1629) the shell's half", () => {
  const camera = { current: { lon: -123, lat: 49, zoom: 7 } };
  const browseRef = { current: browse } as never;   // one object: a new ref each render is a new effect each render
  const hook = () => renderHook(() => useFactsWindow({ browseKept: true, camera, browseRef, on: true }));
  it("the fit being SENT does not uncover the slot: the map saying it drew that fit does", () => {
    const { result } = hook();
    const store = result.current.store!;
    let release = () => {};
    act(() => { release = store.claim(); });
    act(() => store.set({ ...ASK }));
    expect(result.current.win?.open).toBe(true);
    expect(store.drawn()).toBe(false);
    act(() => result.current.drawn("a fit that is not this one"));
    expect(store.drawn()).toBe(false);
    act(() => result.current.drawn(result.current.win!.fit.key));
    expect(store.drawn()).toBe(true);
    act(() => release());
  });
  it("a new fit (another place for the slot) covers it again", () => {
    const { result } = hook();
    const store = result.current.store!;
    act(() => { store.claim(); });
    act(() => store.set({ ...ASK }));
    act(() => result.current.drawn(result.current.win!.fit.key));
    expect(store.drawn()).toBe(true);
    act(() => store.set({ ...ASK, windowY: 120 }));
    expect(store.drawn()).toBe(false);
  });
  it("a fit that never draws is let go after FIT_LATE_MS and reported, never a bare cover (W46)", () => {
    vi.useFakeTimers();
    const { result } = hook();
    const store = result.current.store!;
    act(() => { store.claim(); });
    act(() => store.set({ ...ASK }));
    act(() => { vi.advanceTimersByTime(FIT_LATE_MS - 1); });
    expect(store.drawn()).toBe(false);
    expect(mapError).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2); });
    expect(store.drawn()).toBe(true);
    expect(mapError).toHaveBeenCalledTimes(1);
  });
});

describe("(T1629) leaving Facts", () => {
  it("the frame's ground is back in the commit the slot goes (the ask is taken away a step later)", () => {
    const store = factsWindowStore();
    const wrap = ({ children }: { children: React.ReactNode }) => <FactsWindowContext.Provider value={store}>{children}</FactsWindowContext.Provider>;
    const { result } = renderHook(() => useFactsWindowOpen(), { wrapper: wrap });
    let release = () => {};
    act(() => { release = store.claim(); store.set({ ...ASK, windowY: 80 }); });
    expect(result.current).toBe(true);
    act(() => release());   // the slot unmounted: its ask is still in the store
    expect(store.get()).not.toBeNull();
    expect(result.current).toBe(false);
  });
});
