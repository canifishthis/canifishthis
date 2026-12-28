/**
 * (T1745) A WATER'S OWN MAP IS IN THE GAME FISH COLOURS after Salmon is chosen on the Rules map. It has no Salmon switch and was handed no
 * salmon, so the salmon mode drew every water, a closed one too, in the "no answer" blue. Through the real Shell on the fixture; the map
 * renderer is a stub that says the look it was handed, with a press that opens a water.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { SalmonFacts, StatusIndex } from "@app/core";
import { parseManifest, type ItemId } from "@app/data";
import { HOME, LayoutWidthContext, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

const TAP = { sid: 0 };
type Stub = { modes?: { stream: string; lake: string }; status?: { index: unknown } | null; salmon?: object | null; lookKey?: string;
              onLookDrawn?: (k: string) => void; onPressFeature?: (l: string, id: number) => void };
vi.mock("./MapScreen", () => ({
  MapScreen: (p: Stub) => {
    useEffect(() => { if (p.lookKey !== undefined) p.onLookDrawn?.(p.lookKey); }, [p.lookKey, p.onLookDrawn]);
    return (
      <View>
        <Text testID="map-look">{`stream ${p.modes?.stream} · lake ${p.modes?.lake} · rules ${p.status ? "in" : "none"} · salmon ${p.salmon ? "in" : "none"}`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="tap water" onPress={() => p.onPressFeature?.("stream", TAP.sid)}><Text>tap</Text></Pressable>
      </View>);
  },
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixture } = await import("@app/data/release/node");
const { openRegsStore } = await import("@app/data/regs");
afterEach(cleanup);

const H = "d768d6e135e62b99";
const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const FACTS = { handles: H, chains: 1, chainOf: () => 0, payload: { chains: [{ m: [0, 3] }] } } as unknown as SalmonFacts;
const STATUS: StatusSource = { key: "t1745-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t1745",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
/** a water opens with several reads: longer than the default wait on a busy machine */
const SLOW = { timeout: 8000 };
const looks = () => screen.getAllByTestId("map-look").map((e) => e.textContent);
const GAME_FISH = "stream profile · lake profile · rules in · salmon in";   // (T1746) the salmon carries DFO's closures
const SALMON = "stream salmon · lake salmon · rules in · salmon in";

describe("(T1745) a water opened after Salmon was chosen on the Rules map", () => {
  // the phone's Map view, and (T1630) the map beside the card on a desktop
  it.each([390, 1280])("%i: the browse map keeps the Salmon colours, the water's own map has the Game fish ones", async (w) => {
    const st = await openRegsStore(openRegsFixture());
    TAP.sid = (await st.navRows((await st.itemOrd("gnis:8634"))!)).sections[0]!.sid;
    const fx = makeFixtureSource();
    const source = { ...fx, salmonFacts: async () => FACTS,
                     itemForSection: async (s: number) => (s === TAP.sid ? "gnis:8634" as ItemId : fx.itemForSection(s as never)) };
    render(
      <LayoutWidthContext.Provider value={w}><GestureHandlerRootView>
        <Shell source={source} loader={openRegsFixture()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
               status={STATUS} pairing={PAIRING} spots={[]} onSaveSpot={async () => {}} />
      </GestureHandlerRootView></LayoutWidthContext.Provider>);
    await settle();
    await waitFor(() => expect(screen.queryByTestId("regs-paint-salmon")).not.toBeNull());
    act(() => { fireEvent.click(screen.getByTestId("regs-paint-salmon")); });
    await waitFor(() => expect(looks()).toEqual([SALMON]));
    act(() => { fireEvent.click(screen.getByRole("button", { name: "tap water" })); });
    if (w === 390) {
      await waitFor(() => expect(screen.queryAllByRole("tab", { name: "Map" }).length).toBeGreaterThan(0), SLOW);
      act(() => { fireEvent.click(screen.getAllByRole("tab", { name: "Map" }).at(-1)!); });
    }
    await waitFor(() => expect(looks()).toEqual([SALMON, GAME_FISH]), SLOW);
  }, 40_000);
});
