/**
 * (T1269) THE LAKE FILE IS READ ONLY WHEN ASKED, AND EVERY STATE OF IT IS SAID, THROUGH THE REAL SHELL (web and phone run
 * this one Shell, so this is both). On a proven pair:
 *   - a fresh start, the Layers sheet closed, asks the release for no `lake-facts` at all;
 *   - opening the sheet asks once, and until it answers the Stocked tile says "Checking" and the note says it is being
 *     read — never the "No data yet" a release with no file earns (T1288: Depth is no Layers tile: it is the Info map's);
 *   - a file the release does not ship: "Coming soon" and the waiting line (the one legitimate no-data);
 *   - a file that is there and cannot be read (malformed, or built for other handles): "Could not load" and a line saying
 *     it is a fault, not missing data — a broken file is never the same as "none shipped";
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
const stockedTile = () => screen.getByRole("radio", { name: "Stocked" });
const note = () => screen.queryByTestId("lake-modes-note")?.textContent ?? null;
const NO_DATA = "Stocked has no data yet. It turns on by itself when a release carries its values.";

describe("the lake file is read only when asked (T1269)", () => {
  it("a fresh start with the sheet closed asks for nothing; opening the sheet asks once", async () => {
    const asked = mount(async () => FILE);
    await waitFor(() => expect(screen.getByLabelText("Choose layers")).toBeTruthy());
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
    openLayers();
    await waitFor(() => expect(asked.n).toBe(1));
    await waitFor(() => expect(screen.getByTestId("map-lakes").textContent).toBe("lakes 2 surveyed"));
    expect([stockedTile().getAttribute("aria-disabled"), screen.queryByRole("radio", { name: "Depth" })]).toEqual(["true", null]);
  });

  it("while it loads the sheet says so: 'Checking', never 'No data yet'", async () => {
    let done: (f: LakeFacts) => void = () => {};
    const asked = mount(() => new Promise<LakeFacts>((r) => { done = r; }));
    await settle();
    openLayers();
    await waitFor(() => expect(asked.n).toBe(1));
    expect([stockedTile().textContent?.toLowerCase().endsWith("checking"), note()]).toEqual(
      [true, "Checking which lakes have data for these colourings…"]);
    expect(document.body.textContent).not.toContain("No data yet");
    await act(async () => { done(FILE); await Promise.resolve(); });
    await waitFor(() => expect(note()).toBe("Stocked has no data yet. It turns on by itself when a release carries its values."));
  });

  it("a release with no lake file: 'Coming soon' and the waiting line (the one legitimate no-data)", async () => {
    const asked = mount(async () => null);
    await settle();
    openLayers();
    await waitFor(() => expect(note()).toBe(NO_DATA));
    expect([asked.n, stockedTile().textContent?.toLowerCase().endsWith("coming soon")]).toEqual([1, true]);
  });

  it("a file that is there and cannot be read: 'Could not load' and a fault line, not the no-data line", async () => {
    const asked = mount(async () => { throw new LakeFactsError(`lake facts: built for handles 0000000000000000, not ${H}`); });
    await settle();
    openLayers();
    await waitFor(() => expect(note()).toBe(
      "Stocked is off: the lake data in this release could not be read. That is a fault, not missing data."));
    expect([asked.n, stockedTile().textContent?.toLowerCase().endsWith("could not load"), note() === NO_DATA]).toEqual([1, true, false]);
  });

  it("a kept Stocked choice reads the file at start, with the sheet closed", async () => {
    const asked = mount(async () => FILE, saveLayers({ ...LAYER_DEFAULTS, water: "water.stocked" }));
    await waitFor(() => expect(asked.n).toBe(1));
    await waitFor(() => expect(screen.getByTestId("map-lakes").textContent).toBe("lakes 2 surveyed"));
  });

  it("(T1288) an old saved Depth choice is Regulations: a fresh start with the sheet closed asks for nothing", async () => {
    const asked = mount(async () => FILE, JSON.stringify({ water: "water.depth", on: { "overlay.contours": true } }));
    await waitFor(() => expect(screen.getByLabelText("Choose layers")).toBeTruthy());
    await settle();
    expect([asked.n, screen.getByTestId("map-lakes").textContent]).toEqual([0, "no lakes"]);
  });
});
