/**
 * (T2024) ONE RULE FOR TWO COLUMNS: a water's Map and Facts stand beside their map from 900 px wide, and from 640 px wide where the window is
 * wider than it is tall; else one above the other. In a window 820 x 500 the open list of parts took the whole map. The real Shell on the
 * fixture; the map's renderer is a stub, and jsdom has no layout: what is pinned is which arrangement is drawn.
 */
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <View testID="map-stub"><Text>map</Text></View> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

const CHILLIWACK = "gnis:8634" as ItemId;
let width = 390;
const size = (w: number, h: number) => {
  width = w;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); size(390, 844); });
beforeAll(() => size(390, 844));

function mount(start: Route) {
  render(
    <LayoutWidthContext.Provider value={width}><GestureHandlerRootView>
      <Shell source={makeFixtureSource()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never}
             spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
async function open(w: number, h: number, part = 1) {
  size(w, h);
  mount(reduce(HOME, openWater({ item: CHILLIWACK, part, view: "map" })));
  await waitFor(() => expect(screen.queryByTestId("water-map-bar")).not.toBeNull(), { timeout: 20_000 });
  await settle();
}
const map = () => screen.getByTestId("water-map"), pane = () => screen.queryByTestId("water-map-pane");
const sides = () => getComputedStyle(map()).flexDirection;

it("a low window: the list of parts, as long as it is, stands beside the map; the same window made upright puts the map on top, never made anew", async () => {
  await open(820, 500);
  expect([sides(), screen.queryByTestId("water-map-text"), screen.queryByTestId("water-map-more-toggle")]).toEqual(["row-reverse", null, null]);
  fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
  await settle();
  expect(screen.getByTestId("water-map-scroll").contains(screen.getByTestId("water-map-parts-list"))).toBe(true);
  expect(pane()!.contains(screen.getByTestId("map-stub"))).toBe(true);
  expect(getComputedStyle(screen.getByTestId("water-map-parts-list")).maxHeight).toBe("none");
  const canvas = screen.getByTestId("map-stub");
  act(() => size(820, 900));
  await settle();
  expect([sides(), pane()]).toEqual(["column", null]);
  expect(screen.getByTestId("map-stub")).toBe(canvas);
}, 60_000);

it("upright phones and narrow windows stay at one column", async () => {
  await open(390, 844);
  expect(sides()).toBe("column");
  cleanup();
  await open(639, 500);
  expect(sides()).toBe("column");
}, 60_000);

it("a computer's page has its two sides already: the map's pane stays one column, and in a low window its open list is shorter", async () => {
  const list = async (h: number) => {
    await open(1366, h);
    await waitFor(() => expect(screen.queryByTestId("water-map-parts-toggle")).not.toBeNull(), { timeout: 20_000 });
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    await settle();
    const said = [sides(), getComputedStyle(screen.getByTestId("water-map-parts-list")).maxHeight];
    cleanup();
    return said;
  };
  expect([await list(900), await list(625), await list(500)]).toEqual([["column", "232px"], ["column", "135px"], ["column", "132px"]]);
}, 90_000);
