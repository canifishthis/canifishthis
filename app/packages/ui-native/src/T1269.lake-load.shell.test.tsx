/**
 * (T1269) THE LAKE FILE IS READ ONLY WHEN ASKED, AND EVERY STATE OF IT IS SAID, THROUGH THE REAL SHELL (web and phone run
 * this one Shell, so this is both). On a proven pair:
 *   - a fresh start, the Layers sheet closed, asks the release for no `lake-facts` at all;
 *   - (T1401) opening the Layers sheet asks for nothing either: it lists no lake colouring (Stocked left it, T1302; Depth is the
 *     Info map's, T1288), so there is nothing in it the file could change;
 *   - the sheet says nothing of the lake file in any state of it (loading, none shipped, unreadable);
 *   - a kept lake colouring (Stocked) reads it at start (someone could be looking at the colouring); an old saved Depth is Regulations
 *     and asks for nothing at start.
 * The map renderer is replaced by a line saying what it was handed (no WebGL in jsdom).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { decodeLakeFacts, LakeFactsError, LAYER_DEFAULTS, saveLayers, type LakeFacts, type StatusIndex } from "@app/core";
import { parseManifest } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const H = "d768d6e135e62b99";
/** lakes/2 as the pipeline's writer makes it: two digitised lakes, no stocking. */
const FILE = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0]), H);

type Stub = { onLayers?: () => void; lakes?: { facts: LakeFacts } | null };
vi.mock("./MapScreen", () => ({
  MapScreen: (p: Stub) =>
    <View>
      {p.onLayers && <Pressable accessibilityRole="button" accessibilityLabel="Choose layers"
                                onPress={p.onLayers}><Text>layers</Text></Pressable>}
      <Text testID="map-lakes">{p.lakes ? `lakes ${p.lakes.facts.surveyed} surveyed` : "no lakes"}</Text>
    </View>,
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");

const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t1269-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t1269",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
afterEach(cleanup);
afterAll(() => vi.restoreAllMocks());

/** A source whose lake file is `answer` (a promise the test settles, or a function), counting how often it is asked. */
function mount(answer: () => Promise<LakeFacts | null>, kept?: string) {
  const asked = { n: 0 };
  const source = { ...makeFixtureSource(), lakeFacts: () => { asked.n += 1; return answer(); } };
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} status={STATUS} pairing={PAIRING}
             layerStore={kept === undefined ? undefined : { read: () => kept, write: () => {} }} />
    </GestureHandlerRootView>);
  return asked;
}
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const openLayers = () => act(() => { fireEvent.click(screen.getByLabelText("Choose layers")); });
/** (T1302) the sheet lists no colouring, so it carries no lake wording in any state of the file */
const lakeWords = () => /Stocked|Checking|No data yet|could not be read/.test(screen.getByRole("dialog").textContent ?? "");

describe("the lake file is read only when asked (T1269)", () => {
  it("a fresh start with the sheet closed asks for nothing, and opening the sheet still asks for nothing (T1401)", async () => {
    const asked = mount(async () => FILE);
    await waitFor(() => expect(screen.getByLabelText("Choose layers")).toBeTruthy());
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
    openLayers();
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
    expect([screen.queryByRole("radio", { name: "Stocked" }), screen.queryByRole("radio", { name: "Depth" })]).toEqual([null, null]);
  });

  it("(T1302) the sheet says nothing about the lake file while it loads, when there is none, or when it cannot be read", async () => {
    let done: (f: LakeFacts) => void = () => {};
    const loading = mount(() => new Promise<LakeFacts>((r) => { done = r; }));
    await settle();
    openLayers();
    await settle();
    expect([loading.n, lakeWords()]).toEqual([0, false]);
    await act(async () => { done(FILE); await Promise.resolve(); });
    expect(lakeWords()).toBe(false);
    cleanup();
    const none = mount(async () => null);
    await settle();
    openLayers();
    await settle();
    expect([none.n, lakeWords()]).toEqual([0, false]);
    cleanup();
    const bad = mount(async () => { throw new LakeFactsError(`lake facts: built for handles 0000000000000000, not ${H}`); });
    await settle();
    openLayers();
    await settle();
    expect([bad.n, lakeWords()]).toEqual([0, false]);
  });

  it("(T1302) an old saved Stocked choice is the default: a fresh start with the sheet closed asks for nothing", async () => {
    const asked = mount(async () => FILE, saveLayers({ ...LAYER_DEFAULTS, water: "water.stocked" }));
    await waitFor(() => expect(screen.getByLabelText("Choose layers")).toBeTruthy());
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
  });

  it("(T1288) an old saved Depth choice is Regulations: a fresh start with the sheet closed asks for nothing", async () => {
    const asked = mount(async () => FILE, JSON.stringify({ water: "water.depth", on: { "overlay.contours": true } }));
    await waitFor(() => expect(screen.getByLabelText("Choose layers")).toBeTruthy());
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
  });
});
