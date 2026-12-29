/**
 * (T2096) A LINK TO A WATER THE APP DOES NOT HAVE, through the real Shell: one page in place of every view of it, with Search and Map, and
 * no Try again. A water that could not be READ is another thing and keeps its own words and its Try again.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Platform, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { WATER_GONE_WORDS, WATER_VIEWS, setFailureSink } from "@app/core";
import type { ItemId, UpdateService, WaterSource } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce, type View } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map-stub">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");

const GONE = "gnis:99999999" as ItemId, HELD = "gnis:8634" as ItemId;
const size = (w: number) => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
  window.dispatchEvent(new Event("resize"));
};
beforeAll(() => size(390));
afterEach(() => { cleanup(); vi.restoreAllMocks(); size(390); });

/** an update service that only says where the new data is */
const updates = (phase: string) => {
  const snap = { checking: false, manual: null, feeds: [], allowMetered: false, mobileData: "ask", mobileDataAnswered: false,
                 release: { id: "release", checkedAt: null, updatedAt: null, error: null, failedAt: null, offline: false, failures: 0,
                            phase, target: "r-b", targetDate: null, refused: null, progress: null } };
  return { snapshot: () => snap, subscribe: () => () => {}, onFeedChange: () => () => {}, check: async () => {}, start: () => {}, stop: () => {} } as unknown as UpdateService;
};
async function open(o: { item?: ItemId; view?: View; width?: number; source?: WaterSource; phase?: string } = {}) {
  const width = o.width ?? 390;
  size(width);
  render(
    <LayoutWidthContext.Provider value={width}><GestureHandlerRootView>
      <Shell source={o.source ?? makeFixtureSource()} loader={null} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} updates={o.phase ? updates(o.phase) : null}
             initialRoute={reduce(HOME, openWater({ item: o.item ?? GONE, view: o.view ?? "regs" }))} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
}
const onPage = () => waitFor(() => expect(screen.getByTestId("water-gone")).toBeTruthy(), { timeout: 5000 });

describe("(T2096) a link to a water the app does not have", () => {
  it.each(WATER_VIEWS)("the link's view %s: the one page, with no tabs, no Try again, no Share and no Close", async (view) => {
    await open({ view });
    await onPage();
    expect(screen.getByText(WATER_GONE_WORDS.title)).toBeTruthy();
    expect(screen.getByText(WATER_GONE_WORDS.body)).toBeTruthy();
    expect([screen.queryByText("Try again"), screen.queryAllByRole("tab").filter((t) => t.closest("[data-testid=water-frame]")).length,
            screen.queryByTestId("water-share"), screen.queryByTestId("water-close"), screen.queryByText(WATER_GONE_WORDS.waiting)]).toEqual([null, 0, null, null, null]);
    expect(screen.getByTestId("water-back")).toBeTruthy();
  });

  it("a computer's window: the same page alone, with no map beside it", async () => {
    await open({ width: 1280 });
    await onPage();
    expect([screen.queryByTestId("desk-map"), screen.queryByTestId("desk-card")]).toEqual([null, null]);
  });

  it("Map goes to the map; Search goes to the map with search open", async () => {
    await open();
    await onPage();
    fireEvent.click(screen.getByTestId("water-gone-map"));
    await waitFor(() => expect(screen.getByTestId("map-stub")).toBeTruthy());
    expect([screen.queryByTestId("water-gone"), screen.queryByTestId("search-results")]).toEqual([null, null]);
    cleanup();
    await open();
    await onPage();
    fireEvent.click(screen.getByTestId("water-gone-search"));
    await waitFor(() => expect(screen.getByRole("button", { name: /close search/i })).toBeTruthy());
    expect(screen.queryByTestId("water-gone")).toBeNull();
  });

  it("on a phone with newer data waiting, one more line says so; with none waiting, and on the website, it does not", async () => {
    const line = async (phase: string) => { await open({ phase }); await onPage(); const on = screen.queryByText(WATER_GONE_WORDS.waiting) !== null; cleanup(); return on; };
    expect([await line("ready"), await line("waiting-wifi")]).toEqual([false, false]);   // the website
    const select = Platform.select;
    vi.spyOn(Platform, "select").mockImplementation(((o: Record<string, unknown>) =>
      (o.web === false && o.default === true ? true : select(o as never))) as typeof Platform.select);
    expect([await line("ready"), await line("waiting-wifi"), await line("downloading"), await line("current"), await line("app-too-old")])
      .toEqual([true, true, false, false, false]);
  });

  it("a water that could not be read keeps its own words and Try again", async () => {
    await open({ source: { ...makeFixtureSource(), water: async () => { throw new Error("the file is broken"); } } });
    await waitFor(() => expect(screen.getByText("Try again")).toBeTruthy());
    expect([screen.queryByTestId("water-gone"), screen.queryByText(WATER_GONE_WORDS.title)]).toEqual([null, null]);
  });

  it.each(WATER_VIEWS)("the view %s itself reports the water it could not read (`useWaterGone` reads quietly beside it)", async (view) => {
    const broken = new Error("the file is broken"), told: unknown[] = [];
    setFailureSink((e) => { told.push(e); });
    try { await open({ view, source: { ...makeFixtureSource(), water: async () => { throw broken; } } }); }
    finally { setFailureSink(null); }
    expect(told).toContain(broken);
  });

  it("a water the app has opens as before", async () => {
    await open({ item: HELD });
    await waitFor(() => expect(screen.getAllByText("Chilliwack River").length).toBeGreaterThan(0));
    expect(screen.queryByTestId("water-gone")).toBeNull();
  });
});
