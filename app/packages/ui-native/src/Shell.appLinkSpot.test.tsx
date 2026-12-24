/**
 * (T1572 review) A SHARED SPOT'S LINK OPENED WHILE A SPOT'S PAGE IS OPEN: the question "Add this spot to your spots?" is drawn over
 * the spot page too (the shell returns early for a spot, so the sheet is drawn by `layered`, not only over the maps). Seen on the phone:
 * a link fired at the app on a spot's page showed nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { Spot } from "@app/data/spots";
import { SPOT_LINK_WORDS as W, type SharedSpot } from "@app/core";
import { HOME, reduce, type Route } from "@app/ui";
import type { ItemId } from "@app/data";
import { LIGHT } from "./theme";

/** the gate the Shell hands the add page */
const adding = vi.hoisted(() => ({ gate: undefined as { current: ((go: () => void) => boolean) | null } | undefined }));
vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
// the phone's spot parts (the vitest alias would pick the web's notice); the spot page itself is a stub
vi.mock("./spotParts", async () => ({
  // the spot page stub opens an edit when asked (the Shell holds the draft, `spotEdit`)
  SpotHost: (p: { spotEdit: { edit: unknown; setEdit: (d: unknown) => void } }) => (
    <Pressable testID="spot-page" onPress={() => p.spotEdit.setEdit({ title: "half typed" })}><Text>{p.spotEdit.edit ? "editing" : "spot page"}</Text></Pressable>),
  AddSpot: (p: { leaveGate?: typeof adding.gate }) => { adding.gate = p.leaveGate; return <Text testID="add-page">adding</Text>; }, SpotsScreen: () => null, SPOTS_HERE: true,
  SpotLinkSheet: (await import("./spot/SpotLinkSheet")).SpotLinkSheet,
}));
const { Shell } = await import("./Shell");
afterEach(cleanup);

const SAVED = { id: "spot_a", createdAt: 1, updatedAt: 1, lat: 49.2, lon: -122, item: null, waterName: null, title: "Mine", about: "", folder: null, visits: [],
                gauge: { members: null, station: null, trace: null } } as unknown as Spot;
const LINK: SharedSpot = { lat: 49.0962, lon: -121.9651, name: "Bar below the bridge", note: "", date: "2026-12-14", visits: [] };

describe("(T1572) a spot's link over the spot page", () => {
  it("shows the question, with the spot page still behind it", async () => {
    const tree = (openRequest: { item: null; spot: SharedSpot; n: number } | null) => (
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SAVED]} onSaveSpot={async () => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, { type: "savedSpot", id: SAVED.id } as never)} openRequest={openRequest as never} />
      </GestureHandlerRootView>);
    const { rerender, getByTestId, getByText } = render(tree(null));
    await act(async () => {});
    getByTestId("spot-page");
    rerender(tree({ item: null, spot: LINK, n: 1 }));
    await waitFor(() => getByTestId("spot-link-add"), { timeout: 20_000 });
    getByText(W.ask);
    getByTestId("spot-page");
  });

  const shell = (route: ReturnType<typeof reduce>, openRequest: { item: null; spot: SharedSpot; n: number } | null, onSaveSpot = vi.fn(async () => {})) => (
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SAVED]} onSaveSpot={onSaveSpot}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={route} openRequest={openRequest as never} />
    </GestureHandlerRootView>);

  it("(P01) over a new spot being added: Add saves the shared spot, the add screen stays, and the sheet says it is added", async () => {
    const onSave = vi.fn(async () => {});
    const route = reduce(HOME, { type: "addSpot" } as never);
    const { rerender, getByTestId, getByText, queryByTestId, queryByText } = render(shell(route, null, onSave));
    await act(async () => {});
    getByTestId("add-page");
    rerender(shell(route, { item: null, spot: LINK, n: 2 }, onSave));
    await waitFor(() => getByTestId("spot-link-add"), { timeout: 20_000 });
    await act(async () => { fireEvent.click(getByTestId("spot-link-add")); });
    expect(onSave).toHaveBeenCalledTimes(1);
    getByText(W.added);
    getByTestId("add-page");
    // (T1700) a second link opened before OK is a fresh question, never "Spot added" of a spot that was not. MUTATION: drop the `key`
    rerender(shell(route, { item: null, spot: { ...LINK, name: "Second" }, n: 3 }, onSave));
    await waitFor(() => getByTestId("spot-link-add"));
    expect(queryByText(W.added)).toBeNull();
    await act(async () => { fireEvent.click(getByTestId("spot-link-add")); });
    expect(onSave).toHaveBeenCalledTimes(2);
    fireEvent.click(getByTestId("spot-link-done"));
    expect(queryByTestId("spot-link-add")).toBeNull();
    getByTestId("add-page");
  });

  it("(P01) over a spot page with an unsaved edit: the edit stays open after Add", async () => {
    const onSave = vi.fn(async () => {});
    const route = reduce(HOME, { type: "savedSpot", id: SAVED.id } as never);
    const { rerender, getByTestId, getByText } = render(shell(route, null, onSave));
    await act(async () => {});
    await act(async () => { fireEvent.click(getByTestId("spot-page")); });
    getByText("editing");
    rerender(shell(route, { item: null, spot: LINK, n: 4 }, onSave));
    await waitFor(() => getByTestId("spot-link-add"), { timeout: 20_000 });
    await act(async () => { fireEvent.click(getByTestId("spot-link-add")); });
    expect(onSave).toHaveBeenCalledTimes(1);
    getByText(W.added);
    getByText("editing");
  });

  it("(T1709) a gauge alert tapped with the spot open over a water: the spot closes and the alert's water opens, over the first", async () => {
    const [vedder, chilliwack] = ["gnis:3062", "gnis:8634"] as ItemId[], routes: Route[] = [];
    const under = reduce(HOME, { type: "openWater", item: vedder!, view: "map" });
    const tree = (openRequest: unknown) => (
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SAVED]} onSaveSpot={async () => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(under, { type: "openSpot", id: SAVED.id } as never)}
               onRoute={(r: Route) => routes.push(r)} openRequest={openRequest as never} />
      </GestureHandlerRootView>);
    const { rerender, getByTestId, queryByTestId } = render(tree(null));
    await act(async () => {});
    getByTestId("spot-page");
    rerender(tree({ item: chilliwack, n: 5 }));
    await act(async () => { await Promise.resolve(); });
    expect([routes.at(-1), queryByTestId("spot-page")]).toEqual([reduce(under, { type: "openWater", item: chilliwack!, view: "conditions" }), null]);
  });

  // the page asks its own question (`addSpot.render.test.tsx`); here: the tap goes to it first, and on only when it lets go
  it("(T1731) a gauge alert tapped while a spot is being added waits for the page's answer, then opens its water", async () => {
    const water = "gnis:8634" as ItemId, routes: Route[] = [];
    const tree = (openRequest: unknown) => (
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SAVED]} onSaveSpot={async () => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, { type: "addSpot" })}
               onRoute={(r: Route) => routes.push(r)} openRequest={openRequest as never} />
      </GestureHandlerRootView>);
    const { rerender, getByTestId } = render(tree(null));
    await act(async () => {});
    let go: (() => void) | null = null;
    adding.gate!.current = (g) => { go = g; return true; };
    rerender(tree({ item: water, n: 6 }));
    await act(async () => { await Promise.resolve(); });
    getByTestId("add-page");
    await act(async () => { go!(); await Promise.resolve(); });
    expect(routes.at(-1)).toEqual(reduce(HOME, { type: "openWater", item: water, view: "conditions" }));
  });
});
