/**
 * (T1687) ON A COMPUTER, "Other parts of this water have different rules" opens the list of parts on the map beside the card: at every
 * press, with the card left on its tab. It opened once only, and moved the card from Conditions to Rules. The ask is spent when the
 * reader steps to another part: that part starts with its list shut. The real Shell on the fixture; the map's renderer is a stub.
 */
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <View><Text>map</Text></View> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

const CHILLIWACK = "gnis:8634" as ItemId;
let width = 1440;
const size = (w: number, h: number) => {
  width = w;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); });
beforeAll(() => size(1440, 900));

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
const card = () => within(screen.getByTestId("desk-card")), map = () => within(screen.getByTestId("desk-map"));
const state = () => ({ list: map().queryByText("Hide the list of parts") !== null,
                       tab: card().getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")!.textContent });
const press = async (e: HTMLElement) => { fireEvent.click(e); await settle(); };

it("each press opens the list and leaves the card on its tab; a step to the next part starts with the list shut", async () => {
  mount(reduce(HOME, openWater({ item: CHILLIWACK, part: 1, view: "conditions" })));
  await waitFor(() => expect(map().queryByTestId("water-map-steps")).not.toBeNull(), { timeout: 20_000 });
  await waitFor(() => expect(card().queryByText(/^Other parts of this water have/)).not.toBeNull(), { timeout: 20_000 });
  const line = () => card().getByText(/^Other parts of this water have/);
  expect(state()).toEqual({ list: false, tab: "Conditions" });
  for (let k = 0; k < 2; k++) {
    await press(line());
    expect(state(), `press ${k + 1}`).toEqual({ list: true, tab: "Conditions" });
    await press(map().getByText("Hide the list of parts"));
    expect(state(), `closed ${k + 1}`).toEqual({ list: false, tab: "Conditions" });
  }
  await press(map().getByText(/^Upstream/));
  await settle();
  expect(state()).toEqual({ list: false, tab: "Conditions" });
}, 60_000);
