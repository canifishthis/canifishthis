/**
 * (T1545, coordinator 2026-12-13) A SATELLITE SAVE WINDOW ON THE BROWSE MAP COVERS THE MAP'S FOOT. An unnamed stream's window opens
 * over the browse map (not on a water's page, where there is no foot): the Key / Game fish / Salmon row must not be drawn over the
 * window's pictures. Through the real Shell; `usePickSave` is stubbed to say whether a window is open.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { SalmonFacts, StatusIndex } from "@app/core";
import { parseManifest } from "@app/data";
import { HOME, LayoutWidthContext, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

const OPEN = { window: false };
vi.mock("./corridors/usePickSave", () => ({
  usePickSave: () => ({ onPick: null, card: null, panel: OPEN.window ? <Text>WINDOW</Text> : null,
                        map: OPEN.window ? { stretch: null, lit: null, frame: null, key: "place:1:2" } : null }),
}));
vi.mock("./MapScreen", () => ({ MapScreen: () => <View testID="map-stub"><Text>map</Text></View> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");
afterEach(() => { cleanup(); OPEN.window = false; });

const SOURCE = () => ({ ...makeFixtureSource(), salmonFacts: async () => FACTS });
const H = "d768d6e135e62b99";
const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const FACTS = { handles: H, chains: 1, chainOf: () => 0, payload: { chains: [{ m: [0, 3] }] } } as unknown as SalmonFacts;
const STATUS: StatusSource = { key: "t1545-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t1545",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
function mount() {
  return render(
    <LayoutWidthContext.Provider value={390}><GestureHandlerRootView>
      <Shell source={SOURCE()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never}
             status={STATUS} pairing={PAIRING} spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
}

describe("(T1545) the map's foot and a save window on the browse map", () => {
  it("no window: the foot (the key chip row) is drawn; a window is open: it is not, and the window is", async () => {
    mount(); await settle();
    await waitFor(() => expect(screen.queryByTestId("map-key-chip")).not.toBeNull());
    expect(screen.queryByText("WINDOW")).toBeNull();
    cleanup(); OPEN.window = true;
    mount(); await settle();
    await waitFor(() => expect(screen.queryByText("WINDOW")).not.toBeNull());
    expect([screen.queryByTestId("map-key-chip"), screen.queryByTestId("foot-line")]).toEqual([null, null]);
  });
});
