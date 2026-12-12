/**
 * (T1540, #854 review 2) WHILE THE MAP WAITS FOR A WATER TO SAVE, ONLY A TAP THAT WOULD OPEN A WATER IS TAKEN: on the
 * Conditions map below the handover a tap lands on a watershed group, never a section, and is not handed to the wait; in to
 * a stream's zoom the same tap is. The map renderer is a stand-in with two buttons (zoom in, click), as TapCue.shell.test.tsx;
 * the wait is the phone's (`pickWait.native`), the tests running as the web.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, type Route } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./corridors/pickWait", () => import("./corridors/pickWait.native"));
vi.mock("./MapScreen", () => ({
  MapScreen: (p: { onPressFeature?: (l: string, id: number) => void; onMoved?: (c: { lon: number; lat: number; zoom: number }) => void }) =>
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel="zoom out"
                 onPress={() => { p.onMoved?.({ lon: -121.9, lat: 49.2, zoom: 6 }); }}><Text>zoom out</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="zoom in"
                 onPress={() => { p.onMoved?.({ lon: -121.9, lat: 49.2, zoom: 13 }); }}><Text>zoom in</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="click"
                 onPress={() => { void p.onPressFeature?.("basin", 7); }}><Text>click</Text></Pressable>
    </View>,
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { Shell } = await import("./Shell");
const { PICK_SAVE } = await import("./corridors/pickWait.native");

afterEach(() => { PICK_SAVE.set(null); cleanup(); });
const press = (name: string) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });

describe("(T1540) the wait takes only a tap that opens a water", () => {
  it("Conditions below the handover: not taken; in to a stream's zoom: taken", async () => {
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab: "conditions" } as Route} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByRole("button", { name: "click" })).toBeTruthy());
    const taken: number[] = [];
    PICK_SAVE.set((sid) => { taken.push(sid); });
    press("zoom out");
    press("click");
    const below = [...taken];
    press("zoom in");
    press("click");
    expect([below, taken]).toEqual([[], [7]]);
  });
});
