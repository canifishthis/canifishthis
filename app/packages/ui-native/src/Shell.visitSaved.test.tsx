/**
 * (T2098) A VISIT ADDED TO A SAVED SPOT: the spot's page says "Visit saved" when the reader is back on it, and says it once: not after
 * the next visit is begun and left, nor after the spot is left and opened again.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { Spot } from "@app/data/spots";
import { HOME, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text>map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./spotParts", async () => ({
  SpotHost: (await import("./shell/SpotHost")).SpotHost, SpotsScreen: () => null, SpotLinkSheet: () => null, SPOTS_HERE: true,
  AddSpot: (p: { onVisitSaved: (id: string, change: (s: Spot) => Spot) => Promise<void>; onCancel: () => void }) => (<>
    <Pressable testID="save" onPress={() => void p.onVisitSaved("spot_a", (s) => s)}><Text>save</Text></Pressable>
    <Pressable testID="leave" onPress={p.onCancel}><Text>leave</Text></Pressable></>),
}));
const { Shell } = await import("./Shell");
afterEach(cleanup);

const SPOT = { id: "spot_a", createdAt: 1, updatedAt: 1, lat: 49.2, lon: -122, item: null, waterName: null, title: "Mine", about: "", folder: null, visits: [],
               gauge: { members: null, station: null, trace: null } } as unknown as Spot;

it("said on the page after the save, and gone once another visit is begun", async () => {
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SPOT]} onSaveSpot={async () => {}} onPatchSpot={async () => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, { type: "savedSpot", id: SPOT.id } as never)} />
    </GestureHandlerRootView>);
  const press = (id: string) => act(async () => { fireEvent.click(screen.getByTestId(id)); });
  const said = () => screen.queryByTestId("visit-saved")?.textContent ?? null;
  await act(async () => {});
  expect(said()).toBeNull();
  await press("visit-add"); await press("save");
  expect(said()).toBe("Visit saved");
  await press("visit-add"); await press("leave");
  expect([screen.getByTestId("spot-title").textContent, said()]).toEqual(["Mine", null]);
});
