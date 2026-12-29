/**
 * (T1630) A COMPUTER WINDOW RESIZED ACROSS THE SPLIT'S WIDTH KEEPS THE CARD: a page zoomed to 125 %, or a big tablet turned in its browser, crosses
 * the desk split's width. The card was made again on each crossing, so Level went back to Flow, the chosen gauge changed and an open sheet
 * closed. It is one tree now: only the map pane comes and goes. The real Shell on the fixture; the map's renderer is a stub.
 */
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const size = (w: number) => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 900 });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); });
beforeAll(() => size(1440));

const source = makeFixtureSource(), loader = openRegsFixtureWithLines();
const props = { source, loader, palette: LIGHT, theme: "light", themeName: "light", onTheme: () => {}, tiles: { atlas: "a", basemap: "b" } as never,
                systemBack: () => ({ sync: () => {}, dispose: () => {} }), spots: [], onSaveSpot: async () => {},
                feed: { index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never } as const;
const app = (width: number, start: Route) => (
  <LayoutWidthContext.Provider value={width}><GestureHandlerRootView><Shell {...props} initialRoute={start} /></GestureHandlerRootView></LayoutWidthContext.Provider>);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });

const checked = (name: RegExp) => screen.getByRole("radio", { name }).getAttribute("aria-checked");
const start = reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: 1, view: "conditions" }));

it("Level stays chosen when a computer's window becomes narrower than the split, and wider again", async () => {
  const r = render(app(1440, start));
  await waitFor(() => expect(screen.queryByTestId("desk-map")).not.toBeNull(), { timeout: 20_000 });
  await waitFor(() => expect(screen.queryByRole("radio", { name: /^Level:/ })).not.toBeNull(), { timeout: 20_000 });
  fireEvent.click(screen.getByRole("radio", { name: /^Level:/ }));
  await settle();
  expect(checked(/^Level:/)).toBe("true");
  for (const [width, split] of [[1024, false], [1440, true]] as const) {
    act(() => size(width));
    r.rerender(app(width, start));
    await settle();
    expect({ split: screen.queryByTestId("desk-map") !== null, level: checked(/^Level:/), flow: checked(/^Flow:/) }, String(width))
      .toEqual({ split, level: "true", flow: "false" });
  }
}, 60_000);

it("what is opened or folded on Facts stays so, and the Rules page is the same page", async () => {
  const at = (view: "regs" | "info") => reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: 1, view }));
  act(() => size(1440));
  const facts = render(app(1440, at("info")));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Fish runs here" })).not.toBeNull(), { timeout: 20_000 });
  const runs = () => screen.getByRole("button", { name: "Fish runs here" }).getAttribute("aria-expanded");
  fireEvent.click(screen.getByRole("button", { name: "Fish runs here" }));
  await settle();
  expect(runs()).toBe("false");
  act(() => size(1024));
  facts.rerender(app(1024, at("info")));
  await settle();
  expect([screen.queryByTestId("desk-map"), runs()]).toEqual([null, "false"]);
  cleanup();

  act(() => size(1440));
  const rules = render(app(1440, at("regs")));
  const words = () => screen.getByTestId("regs-scroll").querySelector("[dir=auto]");
  await waitFor(() => expect(words()).not.toBeNull(), { timeout: 20_000 });
  await settle();
  const first = words();
  act(() => size(1024));
  rules.rerender(app(1024, at("regs")));
  await settle();
  expect([screen.queryByTestId("desk-map"), words() === first]).toEqual([null, true]);
}, 60_000);
