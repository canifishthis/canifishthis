/**
 * (T2105, owner 2026-12-28 "A: One Facts map", "A: From 1100", "A: Nothing") A WATER ON A COMPUTER: one map beside the card. On Facts it is the
 * Facts' own map (fish lines, numbers, Key) and the card draws none; the rules map is kept under it, so a change of tab loads neither again.
 * No button beside the rules that are already open. The real Shell on the fixture; the maps' renderers are stubs that count how often they are made.
 */
import { useEffect } from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce } from "@app/ui";
import { LIGHT } from "./theme";

const made = { rules: 0, facts: 0 }, facts = { map: true };
let back = () => false;
const once = (of: keyof typeof made) => function Stub() { useEffect(() => { made[of] += 1; }, []); return <View testID={`stub-${of}`}><Text>map</Text></View>; };
vi.mock("./MapScreen", () => ({ MapScreen: once("rules") }));
vi.mock("./MiniMap", () => ({ MiniMap: once("facts") }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
// the fixture's river has no facts of its own: another's numbers and fish line stand in
vi.mock("@app/ui", async (orig) => {
  const real = await orig<typeof import("@app/ui")>(), { mainStem, streamMapView } = await import("@app/core");
  const stem = mainStem([{ sid: 56957, blk: 1, from: 0, to: 39231, length: 39231 }]);
  const view = streamMapView({ species: [], reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: true },
    falls: [{ km: 15.7, name: "Test Falls", height_m: null }], dams: [], rapids: [], stream_lakes: [], lake: null, access: null, access_osm: null, falls_osm: [], fishways: [],
    access_points: [], park_near: null, stream: { size_word: "river", order: 5, length: 39.9, drainage: null, mouth_elev: 1, source_rise: 600, aug_temp_mouth: null, aug_temp_warmest: null },
  } as never, { stem, lakeName: () => null, units: "metric" });
  const value = { view, stem, box: [-122, 49, -121.4, 49.2], key: "test:1" };
  return { ...real, useWaterStreamMap: () => ({ state: "ready", value: facts.map ? value : null, error: null }) };
});
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

const size = (w: number, h = 820) => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); made.rules = 0; made.facts = 0; facts.map = true; });
beforeAll(() => size(1180));

const CHILLIWACK = "gnis:8634" as ItemId;
const mount = (width: number, view: "regs" | "info", height?: number) => {
  size(width, height);
  render(
    <LayoutWidthContext.Provider value={width}><GestureHandlerRootView>
      <Shell source={makeFixtureSource()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, openWater({ item: CHILLIWACK, part: 1, view }))}
             systemBack={(b) => { back = b; return { sync: () => {}, dispose: () => {} }; }}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never}
             spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 300)); });
const card = () => within(screen.getByTestId("desk-card")), pane = () => within(screen.getByTestId("desk-map"));
const tab = async (name: string) => { fireEvent.click(card().getByRole("tab", { name })); await settle(); };
/** what the reader can see and reach: not under an inert box */
const live = (id: string) => screen.queryAllByTestId(id).filter((e) => !e.closest("[inert]")).length;
const steps = () => waitFor(() => expect(pane().queryByTestId("water-map-steps")).not.toBeNull(), { timeout: 20_000 });

it("Facts has one map, its own, in the pane; a change of tab shows the other and makes neither again", async () => {
  mount(1440, "regs");
  await steps();
  expect([live("stub-rules"), live("stub-facts")]).toEqual([1, 0]);
  await tab("Facts");
  await waitFor(() => expect(pane().queryByTestId("stub-facts")).not.toBeNull(), { timeout: 20_000 });
  await settle();
  expect([live("stub-rules"), live("stub-facts"), card().queryByTestId("stub-facts")]).toEqual([0, 1, null]);
  expect(pane().queryByTestId("stream-pinned-map-map-key")).not.toBeNull();   // its Key, on the map
  expect(card().queryByText("Along the river")).not.toBeNull();               // what the numbers stand for, in the card
  await tab("Rules");
  expect([live("stub-rules"), live("stub-facts")]).toEqual([1, 0]);
  await tab("Facts");
  expect([live("stub-rules"), live("stub-facts")]).toEqual([0, 1]);
  expect(made).toEqual({ rules: 1, facts: 1 });
}, 60_000);

it("from 1100 wide the rules and the map stand side by side; an iPad held upright (1032) keeps one side", async () => {
  mount(1100, "regs");
  await steps();
  cleanup();
  mount(1032, "regs");
  await waitFor(() => expect(screen.queryByTestId("regs-scroll")).not.toBeNull(), { timeout: 20_000 });
  expect(screen.queryByTestId("desk-map")).toBeNull();
}, 60_000);

it("no big button beside the rules; the card's line lights the list of parts for a moment and gives it the keyboard", async () => {
  mount(1440, "regs");
  await steps();
  expect(screen.queryByTestId("water-map-regs")).toBeNull();
  await waitFor(() => expect(card().queryByTestId("regs-parts-row")).not.toBeNull(), { timeout: 20_000 });
  fireEvent.click(card().getByTestId("regs-parts-row"));
  await settle();
  expect(pane().queryByTestId("parts-lit")).not.toBeNull();
  expect(document.activeElement?.getAttribute("aria-checked")).toBe("true");
  await act(async () => { await new Promise((r) => setTimeout(r, 1600)); });
  expect([pane().queryByTestId("parts-lit"), pane().queryByTestId("water-map-parts-list") !== null]).toEqual([null, true]);
  // the first Escape closes the list, and the water stays; the next one goes back
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await settle();
  expect([screen.queryByTestId("water-map-parts-list"), screen.queryByTestId("desk-card") !== null]).toEqual([null, true]);
  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => expect(screen.queryByTestId("desk-card")).toBeNull());
}, 60_000);

it("a list left open on Rules takes neither the first Back nor the first Escape on Facts; on Rules again it does", async () => {
  const goBack = () => { act(() => { back(); }); }, escape = () => { fireEvent.keyDown(document.body, { key: "Escape" }); };
  for (const leave of [goBack, escape]) {
    mount(1440, "regs");
    await steps();
    fireEvent.click(pane().getByTestId("water-map-parts-toggle"));
    await settle();
    await tab("Facts");
    await waitFor(() => expect(live("stub-facts")).toBe(1), { timeout: 20_000 });
    await tab("Rules");
    leave();
    await settle();
    expect([screen.queryByTestId("water-map-parts-list"), screen.queryByTestId("desk-card") !== null]).toEqual([null, true]);
    fireEvent.click(pane().getByTestId("water-map-parts-toggle"));
    await tab("Facts");
    expect([live("stub-facts"), pane().queryByTestId("water-map-parts-list") !== null]).toEqual([1, true]);
    leave();
    if (leave === goBack) {
      // (T2168) Back on Facts is the tab before, the list there still open: it was not the list that took it. Then the list, then the water
      await settle();
      const at = () => [card().getByRole("tab", { name: "Rules" }).getAttribute("aria-selected"), screen.queryByTestId("water-map-parts-list") !== null];
      expect(at()).toEqual(["true", true]);
      leave();
      await settle();
      expect(at()).toEqual(["true", false]);
      leave();
    }
    await waitFor(() => expect(screen.queryByTestId("desk-card")).toBeNull());
    cleanup();
  }
}, 90_000);

it("in a low window the card's line lights the list too and gives it the keyboard; one Escape closes it", async () => {
  mount(1440, "regs", 470);
  await steps();
  expect(pane().queryByTestId("water-map-more-toggle")).not.toBeNull();   // the short card
  await waitFor(() => expect(card().queryByTestId("regs-parts-row")).not.toBeNull(), { timeout: 20_000 });
  fireEvent.click(card().getByTestId("regs-parts-row"));
  await settle();
  expect([pane().queryByTestId("parts-lit") !== null, document.activeElement?.getAttribute("aria-checked")]).toEqual([true, "true"]);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await settle();
  expect([screen.queryByTestId("water-map-parts-list"), screen.queryByTestId("desk-card") !== null]).toEqual([null, true]);
}, 60_000);

it("a water whose Facts have no map keeps the rules map", async () => {
  facts.map = false;
  mount(1440, "regs");
  await steps();
  await tab("Facts");
  await settle(); await settle();
  expect([card().getByRole("tab", { name: "Facts" }).getAttribute("aria-selected"), live("stub-rules"), live("stub-facts"), made.rules]).toEqual(["true", 1, 0, 1]);
}, 60_000);
