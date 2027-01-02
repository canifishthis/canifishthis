/**
 * (T1910) THE DEPTH CHARTS OVER A WINDOW ONTO THE BROWSE MAP (a phone: `shell/factsWindow.ts`). The menu's opening gives the window up for the
 * card's own map; the page must not be mounted again for it, or the menu would shut as it opens. Every phone card has `bodySwipe`.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { decodeLakeFacts, depthChartFile } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { FactsWindowContext, factsWindowStore } from "../shell/factsWindow";
import { LIGHT } from "../theme";

vi.mock("../MiniMap", () => ({ MiniMap: () => <Text testID="mini-map">map</Text> }));
let factsValue: unknown = null;
vi.mock("@app/ui", async (o) => ({ ...(await o<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: factsValue, error: null }) }));
const { WaterInfo } = await import("../WaterViews");
const { WaterViewsContext } = await import("../ViewSwipe");
afterEach(() => { cleanup(); factsValue = null; });

// the smallest lake file: one section (12) with a drawn chart
const H = "d768d6e135e62b99", HA = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HA, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake", Q = [[-122.5, 49.4], [-122.3, 49.4], [-122.3, 49.3], [-122.5, 49.3]];
const source = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12], areaHa: 1234 }), waterBox: async () => [-122.5, 49.3, -122.3, 49.4] };
const depthCharts = { loading: false, url: (f: string) => `https://x/${f}`, index: { lakes: new Map([[LAKE, [{ sheet: "00000001", year: 1974, unit: "feet", regions: ["3"], corners: Q }]]]) } };
const views = { views: ["regs", "conditions", "info", "map"], on: "info", onView() {}, onBack() {}, backLabel: "Map", close() {}, closeLabel: "Map", swipe: null, bodySwipe: { enabled: true, onSwipe() {} } };

it("\"Depth chart\" opens the menu on the card's own map, and Done gives the window back, covered until it is drawn", async () => {
  const store = factsWindowStore();
  render(<LayoutWidthContext.Provider value={390}><WaterViewsContext.Provider value={views as never}><FactsWindowContext.Provider value={store}>
    <WaterInfo source={source as never} item={LAKE as never} tapSid={12 as never} palette={LIGHT} runs={{ facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never} offered
               lakes={{ file: "ready", facts: FACTS }} depthCharts={depthCharts as never} tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </FactsWindowContext.Provider></WaterViewsContext.Provider></LayoutWidthContext.Provider>);
  await screen.findByTestId("facts-map-chart");
  expect([store.claimed(), screen.queryByTestId("mini-map")]).toEqual([true, null]);
  const ask = { key: "x", box: [0, 0, 1, 1], maxZoom: 15, windowY: 0, height: 1, room: { top: 0, right: 0, bottom: 0, left: 0 }, info: null } as const;
  act(() => { store.set(ask); store.reveal("x"); });
  // (T2211) the one chart is laid at once, on the card's own map; the menu is a second press
  await act(async () => { fireEvent.click(screen.getByTestId("facts-map-chart")); });
  expect([screen.queryByTestId("depth-charts-menu"), store.claimed()]).toEqual([null, false]);
  await act(async () => { fireEvent.click(screen.getByTestId("facts-map-chart")); });
  expect(screen.queryByTestId("depth-charts-menu")).not.toBeNull();
  expect([store.claimed(), store.get(), store.revealed(), !!screen.queryByTestId("mini-map")]).toEqual([false, null, false, true]);
  await act(async () => { fireEvent.click(screen.getByTestId("depth-charts-none")); });
  await act(async () => { fireEvent.click(screen.getByTestId("depth-charts-done")); });
  expect([store.claimed(), store.revealed(), screen.queryByTestId("mini-map"), !!screen.queryByTestId("info-depth-map-window-cover")]).toEqual([true, false, null, true]);
});

// MUTATION: look the chart up by the open water's own id -> Babine Lake and Shannon Lake, cut into parts, never show theirs
it("a part of a lake shows the whole lake's chart, its pictures asked by the lake's own id", async () => {
  factsValue = { species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
    access_osm: null, falls_osm: [], fishways: [], access_points: [], whole: { item: LAKE, name: "Test Lake" } };
  const url = vi.fn((f: string) => `https://x/${f}`);
  render(<LayoutWidthContext.Provider value={390}><WaterViewsContext.Provider value={views as never}><FactsWindowContext.Provider value={factsWindowStore()}>
    <WaterInfo source={source as never} item={"wbk:-23" as never} tapSid={12 as never} palette={LIGHT} runs={{ facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never} offered
               lakes={{ file: "ready", facts: FACTS }} depthCharts={{ ...depthCharts, url } as never} tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </FactsWindowContext.Provider></WaterViewsContext.Provider></LayoutWidthContext.Provider>);
  await screen.findByTestId("facts-map-chart");
  for (let i = 0; i < 2; i++) await act(async () => { fireEvent.click(screen.getByTestId("facts-map-chart")); });
  const files = url.mock.calls.map(([f]) => f);
  expect(files).toContain(depthChartFile.thumb("00000001", LAKE));
  expect(files.filter((f) => f.includes("-23"))).toEqual([]);
});
