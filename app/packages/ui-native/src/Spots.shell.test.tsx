/**
 * YOUR SPOTS, SWITCHED FROM THE LAYERS SHEET, THROUGH THE REAL SHELL (owner 2026-10-22: "toggle our spots on and off in
 * the layer menu").
 *
 *   - every saved spot is a pin on the Map tab and on the Conditions map, by default;
 *   - the Layers sheet on either map has a Spots switch; off, NO map is handed a spot pin (a searched town's pin is
 *     not a spot and stays);
 *   - the choice is kept: a reload over the same store opens with Spots off and no pins.
 *
 * The map renderer is replaced by a line listing the pins the Shell handed it (no WebGL in jsdom) — the props the real
 * `MapScreen` passes to `@app/map`'s `<Map pins>`. Everything else is the app's, on the fixture.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { spotOf, type Spot, type VisitSpot } from "@app/data/spots";
import type { ItemId } from "@app/data";
import { HOME, type BrowseTab, type LayerStore, type Route } from "@app/ui";
import type { MapSpots } from "@app/map";
import { LIGHT } from "./theme";

type Stub = { lookKey?: string; onLookDrawn?: (k: string) => void; onLayers?: () => void; spots?: MapSpots;
              marker?: { lat: number; lon: number } | null; onMapPoint?: (lat: number, lon: number) => void };
/**
 * (T131) The map draws what the real renderers draw for `spots`: the marks `spotMarkers` gives (at z14 here, every spot
 * its own), each a named button, its press the map's `pressSpot` — so a tap here is the tap a reader makes.
 */
vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };

  const { spotMarkers } = await import("@app/core");
  const { pressSpot } = await import("@app/map");
  return {
    MapScreen: (p: Stub) => (
      <View>
      <Drawn k={p.lookKey} on={p.onLookDrawn} />
        {p.onLayers && <Pressable accessibilityRole="button" accessibilityLabel="Choose layers"
                                  onPress={p.onLayers}><Text>layers</Text></Pressable>}
        <Text testID="map-pins">
          {(p.spots?.points ?? []).map((x) => `${x.title} @${x.lat},${x.lon}`).join(" | ") || "none"}
        </Text>
        <Text testID="map-own">{p.spots?.ownMap ? "own map" : "browse map"}</Text>
        <Text testID="map-selected">{`selected ${p.spots?.selected ?? "-"} marker ${p.marker ? "yes" : "no"}`}</Text>
        {p.spots && spotMarkers(p.spots.points, 14, p.spots.selected).map((m) => (
          // (T316) the renderers draw the marks as map layers and keep one named button per mark (a screen reader's)
          <Pressable key={m.key} accessibilityRole="button" aria-label={m.a11y}
                     onPress={() => pressSpot(m, p.spots!, () => {})}><Text>{m.label ?? ""}</Text></Pressable>))}
        {/* (T145) a tap on the map itself, off every spot: what the renderers hand `onMapPoint` */}
        <Pressable accessibilityRole="button" accessibilityLabel="Tap the map off the spots"
                   onPress={() => p.onMapPoint?.(49.3, -121.5)}><Text>tap map</Text></Pressable>
      </View>),
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixture } = await import("@app/data/release/node");

afterEach(cleanup);
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (over: Partial<VisitSpot>): Spot => spotOf({
  id: "s1", visitId: over.id ?? "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.0974, lon: -121.9675,
  item: null, waterName: null, title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "",
  photos: [], reading: null, weather: null, trace: null, panel: null,
  ...over,
});
const SPOTS = [spot({}), spot({ id: "s2", title: "", waterName: "Vedder River", lat: 49.1, lon: -122.0 })];

function memory(): LayerStore & { text: string | null } {
  const m = { text: null as string | null, read: () => m.text, write: (t: string) => { m.text = t; } };
  return m;
}

function mount(tab: BrowseTab, store: LayerStore) {
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab }} spots={SPOTS}
             layerStore={store} />
    </GestureHandlerRootView>);
}
const pins = () => screen.getByTestId("map-pins").textContent;
const spotsSwitch = () => {
  const s = screen.getByRole("switch", { name: "Spots" });
  return `Spots ${s.getAttribute("aria-checked") === "true" ? "on" : "off"}`;
};
const ON = "Tamihi run @49.0974,-121.9675 | Vedder River @49.1,-122";

describe("Spots on and off, from the Layers sheet", () => {
  it.each(["map", "conditions"] as const)("on the %s map: every spot pinned by default; off, none; on again, back",
    (tab) => {
      mount(tab, memory());
      const before = pins();
      act(() => { fireEvent.click(screen.getByLabelText("Choose layers")); });
      const row = spotsSwitch();
      act(() => { fireEvent.click(screen.getByRole("switch", { name: "Spots" })); });
      const off = [spotsSwitch(), pins()];
      act(() => { fireEvent.click(screen.getByRole("switch", { name: "Spots" })); });
      expect([before, row, off, pins()]).toEqual([ON, "Spots on", ["Spots off", "none"], ON]);
    });

  it("KEPT ACROSS A RELOAD: off on the Map tab, then a fresh Shell over the same store opens with no spots, on "
     + "either map", () => {
    const store = memory();
    mount("map", store);
    act(() => { fireEvent.click(screen.getByLabelText("Choose layers")); });
    act(() => { fireEvent.click(screen.getByRole("switch", { name: "Spots" })); });
    cleanup();
    mount("map", store);
    const mapAfter = pins();
    act(() => { fireEvent.click(screen.getByLabelText("Choose layers")); });
    const rowAfter = spotsSwitch();
    cleanup();
    mount("conditions", store);
    expect([mapAfter, rowAfter, pins(), JSON.parse(store.text!).on["overlay.spots"]])
      .toEqual(["none", "Spots off", "none", false]);
  });

  it("A WATER'S MAP VIEW is handed the same pins: every spot with Spots on; none with it kept off", async () => {
    const onWaterMap = async (store: LayerStore) => {
      const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                             stack: [{ item: "gnis:8634" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
      render(
        <GestureHandlerRootView>
          <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
                 tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()}
                 spots={SPOTS} layerStore={store} />
        </GestureHandlerRootView>);
      await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
      const seen = pins();
      cleanup();
      return seen;
    };
    const off = memory();
    off.text = JSON.stringify({ on: { "overlay.spots": false } });
    expect([await onWaterMap(memory()), await onWaterMap(off)]).toEqual([ON, "none"]);
  }, 60_000);
});

/** What is on screen: the spot screen (its title and its ‹'s words), or the map (the selected spot, the map's marker). */
function where(): string {
  // (T1317) the spot page's title
  if (screen.queryByTestId("spot-title")) {
    return `spot ${screen.getByTestId("spot-title").textContent} | ‹ ${screen.getByRole("button", { name: "Back" }).textContent}`;
  }
  if (screen.queryByTestId("water-map-where")) return `water map | ${screen.getByTestId("map-selected").textContent}`;
  return `map | ${screen.getByTestId("map-selected").textContent}`;
}
const pinButtons = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))
  .filter((l) => l?.startsWith("Open spot"));

describe("(T131) a spot's pin opens the spot", () => {
  it.each(["map", "conditions"] as const)("on the %s map: one button per spot, by name; tap → that spot (‹ names the " +
    "map); back → the map, the spot's pin now selected; through the real Shell", (tab) => {
    mount(tab, memory());
    const buttons = pinButtons();
    const before = where();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Open spot Vedder River" })); });
    const open = where();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
    const name = tab === "map" ? "Rules" : "Conditions";   // T1189: the Map tab's word is Rules
    expect([buttons, before, open, where()]).toEqual([
      ["Open spot Tamihi run", "Open spot Vedder River"],
      "map | selected - marker no",
      `spot Vedder River | ‹ ${name}`,
      "map | selected s2 marker no"]);
  });

  it("on a WATER'S map: the spot opens over the water (‹ Back); back is the water's map, that pin selected", async () => {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: "gnis:8634" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()}
               spots={SPOTS} layerStore={memory()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Open spot Tamihi run" })); });
    const open = where();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
    await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
    expect([open, where()]).toEqual(["spot Tamihi run | ‹ Back", "water map | selected s1 marker no"]);
  }, 60_000);
});

describe("(T1424) only a water's own map shows its spots at any zoom (pins from zoom 9 elsewhere)", () => {
  it("the browse maps are handed no own-map flag; the water page's map is", async () => {
    mount("map", memory());
    const browse = screen.getByTestId("map-own").textContent;
    cleanup();
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: "gnis:8634" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()}
               spots={SPOTS} layerStore={memory()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
    expect([browse, screen.getByTestId("map-own").textContent]).toEqual(["browse map", "own map"]);
  }, 60_000);
});

describe("(T145) a tap on the map off every spot clears the selected pin", () => {
  const tapOff = () => act(() => { fireEvent.click(screen.getByRole("button", { name: "Tap the map off the spots" })); });
  it.each(["map", "conditions"] as const)("on the %s map: the pin opened and come back to is selected; a tap off it " +
    "clears it and opens nothing; a pin tap selects again; through the real Shell", (tab) => {
    mount(tab, memory());
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Open spot Vedder River" })); });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
    const selected = where();
    tapOff();
    const cleared = where();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Open spot Tamihi run" })); });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
    expect([selected, cleared, where()]).toEqual([
      "map | selected s2 marker no", "map | selected - marker no", "map | selected s1 marker no"]);
  });

  it("Show's spot: selected on the Map tab; a tap off clears it (the framing stays, no marker comes back)", () => {
    mount("spots", memory());
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Show Tamihi run on the map" })); });
    const shown = where();
    tapOff();
    expect([shown, where()]).toEqual(["map | selected s1 marker no", "map | selected - marker no"]);
  });

  it("on a WATER'S map the same: back on the water, its pin selected; a tap off clears it", async () => {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: "gnis:8634" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()}
               spots={SPOTS} layerStore={memory()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Open spot Tamihi run" })); });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
    await waitFor(() => expect(screen.getByTestId("water-map-where")).toBeTruthy(), { timeout: 20_000 });
    const selected = where();
    tapOff();
    expect([selected, where()]).toEqual(["water map | selected s1 marker no", "water map | selected - marker no"]);
  }, 60_000);
});

describe("(T1334) the Spots tab's folders, through the real Shell", () => {
  it("the folders in the file sit over the spots in none; a spot in a folder is under it; a tap opens the folder's page and Back the list", async () => {
    const kept = new Map<string, string>([["canifishthis.folders.v1", JSON.stringify([{ id: "f1", name: "Steelhead" }, { id: "f2", name: "Lakes" }])]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
    try {
      const spots = [spot({ id: "in", title: "Hope bar", folder: "f1" }), spot({ id: "out", title: "Unnamed pond" })];
      render(
        <GestureHandlerRootView>
          <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
                 tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab: "spots" }} spots={spots}
                 onSaveSpot={async () => {}} onPatchSpot={async () => {}} layerStore={memory()} />
        </GestureHandlerRootView>);
      await waitFor(() => expect(screen.getByTestId("spots-screen")).toBeTruthy());
      expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Spots", "Folders", "Not in a folder \u00b7 1"]);
      expect(screen.getByTestId("folder-row-f1").textContent).toBe("Steelhead1 spot");
      expect(screen.getByTestId("folder-row-f2").textContent).toBe("Lakes0 spots");
      expect(screen.queryByText("Hope bar")).toBeNull();
      act(() => { fireEvent.click(screen.getByTestId("folder-row-f1")); });
      expect([screen.getByTestId("folder-title").textContent, screen.getByTestId("folder-count").textContent]).toEqual(["Steelhead", "1 spot"]);
      expect(screen.getByRole("button", { name: "Hope bar" })).toBeTruthy();
      act(() => { fireEvent.click(screen.getByRole("button", { name: "Back" })); });
      expect(screen.getByTestId("folder-row-f1")).toBeTruthy();
    } finally { vi.unstubAllGlobals(); }
  });
});
