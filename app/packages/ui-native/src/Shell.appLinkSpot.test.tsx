/**
 * (T1572 review) A SHARED SPOT'S LINK OPENED WHILE A SPOT'S PAGE IS OPEN: the question "Add this spot to your spots?" is drawn over
 * the spot page too (the shell returns early for a spot, so the sheet is drawn by `layered`, not only over the maps). Seen on the phone:
 * a link fired at the app on a spot's page showed nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { Spot } from "@app/data/spots";
import { SPOT_LINK_WORDS as W, type SharedSpot } from "@app/core";
import { HOME, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
// the phone's spot parts (the vitest alias would pick the web's notice); the spot page itself is a stub
vi.mock("./spotParts", async () => ({
  SpotHost: () => <Text testID="spot-page">spot page</Text>,
  AddSpot: () => null, SpotsScreen: () => null, SPOTS_HERE: true,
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
});
