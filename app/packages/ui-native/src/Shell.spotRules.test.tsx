/**
 * (T2098) A SPOT'S RULES BUTTON waits on a look-up, and the page stays in use meanwhile: an edit or a visit's page opened in that time ends
 * the look-up, so the water never opens over words being typed. And "Add a visit" works on a spot opened over a water too.
 * MUTATION: no `stopOpening` on Edit, or on a visit's card -> the water opens and the typed words are gone.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { openRegsFixture } from "@app/data/release/node";
import { spotOf, type Spot } from "@app/data/spots";
import { HOME, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text>map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./spotParts", async () => ({
  SpotHost: (await import("./shell/SpotHost")).SpotHost, SpotsScreen: () => null, SpotLinkSheet: () => null, SPOTS_HERE: true,
  AddSpot: (p: { visitOf: string | null; onCancel: () => void }) => <Pressable testID="add-page" onPress={p.onCancel}><Text>{p.visitOf}</Text></Pressable>,
}));
const { Shell } = await import("./Shell");
afterEach(cleanup);

const SPOT: Spot = spotOf({ id: "spot_a", visitId: "v1", createdAt: 1, visitedAt: 1, updatedAt: 1, lat: 49.0985, lon: -121.9585, item: "gnis:3062" as never, waterName: "Vedder River",
  title: "Mine", about: "", folder: null, rating: null, clarity: null, notes: "one coho", photos: [], reading: null, weather: null, trace: null, panel: null });
/** the shell on `route`; `held`: the release's files answer only once `answer` is called */
const mount = async (route: Route, held = false) => {
  let answer = () => {};
  const gate = new Promise<void>((ok) => { answer = ok; }), real = openRegsFixture();
  const loader = new Proxy(real, { get: (t, k) => (k === "db" ? async (n: never) => { await gate; return t.db(n); } : Reflect.get(t, k, t) as unknown) });
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SPOT]} onSaveSpot={async () => {}} onPatchSpot={async () => {}}
             {...(held ? { loader: loader as never } : {})} tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={route} />
    </GestureHandlerRootView>);
  await act(async () => {});
  // a second is far more than the look-up takes once its files are here (the first test sees the water open in it)
  return () => act(async () => { answer(); await new Promise((r) => setTimeout(r, 1000)); });
};
const press = (e: HTMLElement) => act(async () => { fireEvent.click(e); });
const LIST = reduce(HOME, { type: "savedSpot", id: SPOT.id });
const water = () => screen.queryByTestId("water-back") !== null;

it("Rules pressed and the page left alone: the water opens once it is found", async () => {
  const answer = await mount(LIST, true);
  await press(screen.getByTestId("spot-rules"));
  await answer();
  expect(water()).toBe(true);
}, 30_000);

it("Rules, then Edit and typing before the water is found: it opens nothing, the words stay, and Rules can be pressed again after", async () => {
  const answer = await mount(LIST, true);
  await press(screen.getByTestId("spot-rules"));
  await press(screen.getByLabelText("Edit spot"));
  await act(async () => { fireEvent.change(screen.getByLabelText("Name this spot"), { target: { value: "Typed" } }); });
  await answer();
  expect([water(), (screen.getByLabelText("Name this spot") as HTMLInputElement).value]).toEqual([false, "Typed"]);
}, 30_000);

it("Rules, then a visit opened before the water is found: its page stays; back on the spot, Rules is not still waiting", async () => {
  const answer = await mount(LIST, true);
  await press(screen.getByTestId("spot-rules"));
  await press(screen.getByTestId(`visit-card-${SPOT.visits[0]!.id}`));
  await press(screen.getByLabelText(/^Back/));
  expect(screen.getByTestId("spot-rules").getAttribute("aria-busy")).toBeNull();
  await answer();
  expect([water(), screen.getByTestId("spot-title").textContent]).toEqual([false, "Mine"]);
}, 30_000);

it("Add a visit on a spot opened from its pin on a water's map: the add page for it, and back is the spot", async () => {
  await mount(reduce(reduce(HOME, { type: "openWater", item: "gnis:8634" as never, view: "map" }), { type: "openSpot", id: SPOT.id }));
  await press(screen.getByTestId("visit-add"));
  expect(screen.getByTestId("add-page").textContent).toBe("spot_a");
  await press(screen.getByTestId("add-page"));
  expect(screen.getByTestId("spot-title").textContent).toBe("Mine");
}, 30_000);
