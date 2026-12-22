/**
 * (T1516) A PHONE LINK'S GAUGE: a water's Conditions link (`/water/<slug>?view=conditions&gauge=<station>`, the gauge page's
 * "Open ... in the web app") reaches the water's frame as `gauge`, the one place the Conditions card reads it from; a link with no
 * gauge leaves none. The water host is a stub that says the frame it was given (the card itself: `WaterConditions.levelOnly.test`).
 */
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { HOME } from "@app/ui";
import { LIGHT } from "./theme";

const seen: { view: string; gauge: string | null }[] = [];
vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./shell/WaterModeHost", () => ({
  WaterModeHost: (p: { frame: { view: string; gauge?: string } }) => {
    seen.push({ view: p.frame.view, gauge: p.frame.gauge ?? null });
    return <Text testID="host">{p.frame.view}</Text>;
  },
}));
/** the gauge page: each mount says its station, as the real one asks its question once per mount */
const mounted: string[] = [];
vi.mock("./GaugeScreen", () => ({ GaugeScreen: (p: { station: string }) => { useState(() => mounted.push(p.station)); return <Text testID="gauge">{p.station}</Text>; } }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");
afterEach(() => { cleanup(); seen.length = 0; });

const CHIL = "gnis:8634" as ItemId;

describe("(T1516) a link's gauge reaches the water's frame", () => {
  it("the request's gauge is on the Conditions frame it opens; none named, none on it", async () => {
    const loader = openRegsFixtureWithLines();
    const tree = (openRequest: { item: string; n: number; view: "conditions"; pick?: string } | null) => (
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={loader}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} openRequest={openRequest} />
      </GestureHandlerRootView>);
    const { rerender } = render(tree(null));
    await act(async () => {});
    rerender(tree({ item: CHIL, n: 1, view: "conditions", pick: "08MH024" }));
    await waitFor(() => expect(seen.at(-1)).toEqual({ view: "conditions", gauge: "08MH024" }), { timeout: 20_000 });
    rerender(tree({ item: CHIL, n: 2, view: "conditions" }));
    await waitFor(() => expect(seen.at(-1)).toEqual({ view: "conditions", gauge: null }), { timeout: 20_000 });
  });
  it("(T1683) a second gauge's link over an open gauge page is a page of its own: it asks for ITS stretch", async () => {
    const tree = (openRequest: { item: null; gauge: string; n: number } | null) => (
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={null}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} openRequest={openRequest} />
      </GestureHandlerRootView>);
    const { rerender } = render(tree(null));
    await act(async () => {});
    rerender(tree({ item: null, gauge: "08MH032", n: 11 }));
    await waitFor(() => expect(mounted).toEqual(["08MH032"]));
    rerender(tree({ item: null, gauge: "08MH024", n: 12 }));
    await waitFor(() => expect(mounted).toEqual(["08MH032", "08MH024"]));
  });
});
