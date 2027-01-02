/**
 * SPOTS AND THE RAIL THROUGH THE REAL SHELL (T48, owner 2026-10-22): Spots is a bottom-bar TAB again (its list, open,
 * Show on the map, add) and the side rail is Layers alone; a long press on either map still drops a provisional pin
 * and asks before anything is made; (T1315) Add opens the add page — its own page of three steps: where (at my location,
 * pick on the map, enter coordinates), the spot, the visit — and every way of adding goes into that ONE page; Android's
 * back closes each sheet before it does anything else, walks the add page's steps, goes from a tab to the Map tab, and
 * leaves the app at the root.
 *
 * The map renderer is replaced by buttons that press and hold it, tap a water on it (the place AND the feature, as both
 * renderers report a tap), open the Layers sheet, and a line saying what pin and what framing the Shell handed it (no
 * WebGL in jsdom). Everything else is the app's, on the fixture.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { spotOf, type Spot } from "@app/data/spots";
import { HOME, type Locate, type Route, type SystemBack } from "@app/ui";
import type { MapSpots } from "@app/map";
import { LIGHT } from "./theme";

/** What the map marks: its own marker, else (T131) the selected spot's own pin, said as that spot. */
function pinOf(p: { marker?: { lat: number; lon: number } | null; spots?: MapSpots }): string {
  if (p.marker) return `${p.marker.lat},${p.marker.lon}`;
  const s = p.spots?.points.find((x) => x.id === p.spots?.selected);
  return s ? `${s.lat},${s.lon} (spot ${s.id})` : "none";
}

/** The section the stub's "tap a water" lands on: a reach of the Chilliwack (set in `beforeAll`). */
const TAP = { sid: 0 };
type Stub = { lookKey?: string; onLookDrawn?: (k: string) => void; onLongPress?: (lat: number, lon: number) => void; onLayers?: () => void;
              onMapPoint?: (lat: number, lon: number) => void;
              onPressFeature?: (layer: string, id: number, lat?: number, lon?: number) => void;
              marker?: { lat: number; lon: number } | null; fit?: { key: string } | null; spots?: MapSpots;
              camera: { lat: number; lon: number; zoom: number };
              onMoved?: (at: { lat: number; lon: number; zoom: number }) => void };
vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return {
  MapScreen: (p: Stub) =>
    <View>
      <Drawn k={p.lookKey} on={p.onLookDrawn} />
      <Pressable accessibilityRole="button" accessibilityLabel="hold the map"
                 onPress={() => p.onLongPress?.(49.0974, -121.9675)}><Text>hold</Text></Pressable>
      {/* both renderers report a tap as the place, then the feature under it (Map.native onPress; Map.web clicks) */}
      <Pressable accessibilityRole="button" accessibilityLabel="tap a water"
                 onPress={() => { p.onMapPoint?.(49.2, -122.1); void p.onPressFeature?.("streams", TAP.sid, 49.2, -122.1); }}>
        <Text>tap</Text></Pressable>
      {p.onLayers && <Pressable accessibilityRole="button" accessibilityLabel="Choose layers"
                                onPress={p.onLayers}><Text>layers</Text></Pressable>}
      {/* the reader pans and zooms: what both renderers report at rest (`onMoved`) */}
      <Pressable accessibilityRole="button" accessibilityLabel="move the map"
                 onPress={() => p.onMoved?.({ lat: 50.25, lon: -122.5, zoom: 8.5 })}><Text>move</Text></Pressable>
      <Text testID="map-state">{`pin ${pinOf(p)} · fit ${p.fit?.key ?? "none"}` +
                                ` · camera ${p.camera.lat},${p.camera.lon},${p.camera.zoom}`}</Text>
    </View>,
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./MiniMap", () => ({ MiniMap: () => null }));
const { Shell } = await import("./Shell");

afterEach(cleanup);
beforeAll(async () => {
  TAP.sid = (await makeFixtureSource().water("gnis:8634" as ItemId))!.sections[1]!;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const TAMIHI: Spot = spotOf({
  id: "s1", visitId: "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.0974, lon: -121.9675, item: null,
  waterName: null, title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "", photos: [],
  reading: null, weather: null, trace: null, panel: null,
});

/** Android's back, as `BackHandler` reaches the one back: what it returns is whether the app handled it. */
let androidBack: () => boolean = () => false;
const android: SystemBack = (back) => { androidBack = back; return { sync: () => {}, dispose: () => {} }; };

function mount(o: { start?: Route; locate?: Locate | null; spots?: Spot[] } = {}) {
  const saved: Spot[] = [];
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={o.start ?? HOME}
             spots={o.spots ?? [TAMIHI]} onSaveSpot={(s) => { saved.push(s); }} systemBack={android}
             locate={o.locate ?? null} />
    </GestureHandlerRootView>);
  return saved;
}
const press = (name: string) => act(() => { fireEvent.click(screen.getByLabelText(name)); });
/** A closed sheet slides out on react-native-web and is gone at the end of its animation, which jsdom never plays. */
const slidOut = () => act(() => {
  for (const el of document.querySelectorAll("div"))
    for (const type of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(type, { bubbles: true }));
});
/** What a reader sees: the bottom bar, the map's pin and framing, and which sheet or screen is up. */
const look = () => {
  slidOut();
  const bar = screen.queryAllByRole("tab").map((t) => t.getAttribute("aria-label")).join(" ") || "no bar";
  const on = screen.queryAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")?.getAttribute("aria-label");
  const map = screen.queryByTestId("map-state")?.textContent ?? "no map";
  const up = screen.queryByText("New spot") ? "drop sheet"
    : screen.queryByTestId("add-coords-field") ? "add: coordinates"
    : screen.queryByTestId("add-pick-use") ? "add: map"
    : screen.queryByTestId("add-notes") ? "add: 3 This visit"
    : screen.queryByTestId("add-name") ? "add: 2 The spot"
    : screen.queryByTestId("add-mine") || screen.queryByTestId("add-pick") ? "add: 1 Where"
    : screen.queryByTestId("spots-screen") ? "spots tab"
    : screen.queryByText("Tamihi run") ? "spot screen" : "nothing";
  return `${bar}${on ? ` (${on})` : ""} | ${map} | ${up}`;
};
const BAR = "Rules Conditions Facts Spots More";
const ROOT = `${BAR} (Rules) | pin none · fit none · camera 49.15,-121.85,10 | nothing`;
const tab = (name: string) => act(() => { fireEvent.click(screen.getByRole("tab", { name })); });

describe("spots and the rail, through the Shell (T48)", () => {
  it("five tabs (T261: Runs), Spots among them; the rail is Layers alone on both maps — no Spots button anywhere on a map", () => {
    mount();
    const map = [look(), screen.queryByLabelText("Choose layers") !== null, screen.queryByLabelText("Your spots")];
    cleanup();
    mount({ start: { ...HOME, tab: "conditions" } });
    expect([map, screen.queryByLabelText("Choose layers") !== null, screen.queryByLabelText("Your spots")])
      .toEqual([[ROOT, true, null], true, null]);
  });

  it("a long press drops a provisional pin and asks; Cancel removes it and nothing is saved", () => {
    const saved = mount();
    press("hold the map");
    const asked = look();
    press("Cancel");
    expect([asked, look(), saved]).toEqual([
      `${BAR} (Rules) | pin 49.0974,-121.9675 · fit none · camera 49.15,-121.85,10 | drop sheet`, ROOT, []]);
  });

  it("Android's back closes the drop sheet (and its pin) first, then at the root leaves the app", () => {
    mount();
    press("hold the map");
    let handled = false;
    act(() => { handled = androidBack(); });
    const after = look();
    let atRoot = true;
    act(() => { atRoot = androidBack(); });
    expect([handled, after, atRoot]).toEqual([true, ROOT, false]);
  });

  it("Continue goes into the one add page, the map open on the pin to tap the water near it (Next waits for one); back is step 1, then leaves it, nothing saved", async () => {
    const saved = mount();
    press("hold the map");
    press("Continue");
    const added = look();
    const disabled = screen.getByTestId("add-pick-use").getAttribute("aria-disabled");
    const back = () => { let h = false; act(() => { h = androidBack(); }); return h; };
    const first = [back(), look()];
    const second = [back(), look()];
    expect([added, disabled, first, second, saved]).toEqual([
      "no bar | pin 49.0974,-121.9675 · fit none · camera 49.0974,-121.9675,14 | add: map", "true",
      [true, "no bar | no map | add: 1 Where"], [true, ROOT], []]);
  });

  it("the Spots tab: a spot opens over it and back returns to it; Show goes to the Map tab framed on it; back from the " +
     "tab is the Map tab, then Android leaves", () => {
    mount();
    tab("Spots");
    const list = look();
    press("Tamihi run");
    const opened = look();
    act(() => { androidBack(); });
    const back = look();
    press("Show Tamihi run on the map");
    const shown = look();
    tab("Spots");
    let handled = false, left = true;
    act(() => { handled = androidBack(); });
    const toMap = look();
    act(() => { left = androidBack(); });
    expect([list, opened, back, shown, handled, toMap, left]).toEqual([
      `${BAR} (Spots) | no map | spots tab`,
      `${BAR} (Spots) | no map | spot screen`,
      `${BAR} (Spots) | no map | spots tab`,
      `${BAR} (Rules) | pin 49.0974,-121.9675 (spot s1) · fit spot:s1:1 · camera 49.15,-121.85,10 | nothing`,
      true, ROOT, false,
    ]);
  });

  it("a spot's own Show is the same Show: the Map tab, framed on it with its pin", () => {
    mount({ start: { ...HOME, tab: "conditions", spot: "s1" } });
    press("Show on map");
    expect(look()).toBe(`${BAR} (Rules) | pin 49.0974,-121.9675 (spot s1) · fit spot:s1:1 · camera 49.0974,-121.9675,14 | nothing`);
  });

  it("Show's pin and framing belong to that map: a spot opened, or another tab, forgets them (no re-framing on return)", () => {
    mount();
    tab("Spots");
    press("Show Tamihi run on the map");
    const shown = look();
    tab("Spots");
    press("Tamihi run");
    act(() => { androidBack(); });
    tab("Rules");
    const returned = look();
    tab("Spots");
    press("Show Tamihi run on the map");
    tab("Conditions");
    expect([shown, returned, look()]).toEqual([
      `${BAR} (Rules) | pin 49.0974,-121.9675 (spot s1) · fit spot:s1:1 · camera 49.15,-121.85,10 | nothing`, ROOT,
      `${BAR} (Conditions) | pin none · fit none · camera 49.15,-121.85,10 | nothing`,
    ]);
  });

  it("Add on the Spots tab opens the add page, step 1: three ways to say where, then the saved spots for another visit", async () => {
    const locate: Locate = { permission: async () => "granted", here: async () => ({ lat: 50.1, lon: -120.2 }) };
    mount({ locate });
    tab("Spots");
    const list = look();
    press("Add a spot");
    await waitFor(() => expect(screen.queryByTestId("add-mine")).not.toBeNull());
    const ways = ["add-mine", "add-pick", "add-coords"].map((id) => screen.getByTestId(id).textContent);
    expect([list, look(), ways, screen.queryByTestId("add-visit-s1") !== null]).toEqual([
      `${BAR} (Spots) | no map | spots tab`, "no bar | no map | add: 1 Where",
      ["At my locationUses the phone's location once, only while the app is open",
       "Pick on the mapTap the water, then the exact place", "Enter coordinatesDecimal degrees, or degrees and minutes"],
      true]);
  });

  it("At my location (granted) puts the pin where the device is, then the water near it is tapped, then step 2", async () => {
    const locate: Locate = { permission: async () => "granted", here: async () => ({ lat: 50.1, lon: -120.2 }) };
    mount({ locate, spots: [] });
    tab("Spots");
    press("Add a spot");
    await waitFor(() => expect(screen.queryByTestId("add-mine")).not.toBeNull());
    await act(async () => { fireEvent.click(screen.getByTestId("add-mine")); });
    const waiting = look();
    press("tap a water");        // the stub reports a place too; the water pick takes the water, the pin stays on the fix
    await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
    press("Next");
    expect([waiting, look(), screen.getByTestId("add-where").textContent]).toEqual([
      "no bar | pin 50.1,-120.2 · fit none · camera 50.1,-120.2,14 | add: map", "no bar | no map | add: 2 The spot",
      "Chilliwack River · 50.1000, -120.2000Move the pinChange the water"]);
  });

  it("(T864) At my location from Toronto: nothing starts, the far line is said, and no Open Settings under it", async () => {
    const { MY_LOCATION } = await import("@app/core");
    const locate: Locate = { permission: async () => "granted", here: async () => ({ lat: 43.65, lon: -79.38 }) };
    const saved = mount({ locate, spots: [] });
    tab("Spots");
    press("Add a spot");
    await waitFor(() => expect(screen.queryByTestId("add-mine")).not.toBeNull());
    await act(async () => { fireEvent.click(screen.getByTestId("add-mine")); });
    expect([look(), screen.getByRole("alert").textContent, screen.queryByText("Open Settings"), saved]).toEqual([
      "no bar | no map | add: 1 Where", MY_LOCATION.far, null, []]);
  });

  it("At my location: refused on the tap it says so (location only while the app is open) and nothing starts; with no " +
     "location module it is not offered and the page says so", async () => {
    const locate: Locate = { permission: async () => "prompt", here: async () => { throw new Error("denied"); } };
    const saved = mount({ locate, spots: [] });
    tab("Spots");
    press("Add a spot");
    await waitFor(() => expect(screen.queryByTestId("add-mine")).not.toBeNull());
    await act(async () => { fireEvent.click(screen.getByTestId("add-mine")); });
    const refused = [look(), screen.getByRole("alert").textContent, saved];
    cleanup();
    mount({ locate: null, spots: [] });
    tab("Spots");
    press("Add a spot");
    await waitFor(() => expect(screen.queryByText(/cannot get your location here/)).not.toBeNull());
    expect([refused, screen.queryByTestId("add-mine"), screen.getByRole("alert").textContent]).toEqual([
      ["no bar | no map | add: 1 Where",
       "Location is off for this app. Turn it on in your device settings, then tap again. The app uses your location only while it is open.", []],
      null, "The app cannot get your location here. You cannot use At my location. The app uses your location only while it is open."]);
  });

  it("Pick on the map: the add page's own map; a tap on a water names it and places the pin, and does NOT open the water; " +
     "Next is step 2; back leaves, nothing saved", async () => {
    const saved = mount();
    tab("Spots");
    press("Add a spot");
    press("Pick on the map");
    const picking = look();
    press("tap a water");
    await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
    const chose = screen.getByTestId("add-pick-chose").textContent;
    press("Next");
    const step2 = [look(), screen.getByTestId("add-where").textContent];
    act(() => { androidBack(); });
    act(() => { androidBack(); });
    expect([picking, chose, step2, look(), saved]).toEqual([
      "no bar | pin none · fit none · camera 49.15,-121.85,10 | add: map", "Water picked: Chilliwack River",
      ["no bar | no map | add: 2 The spot", "Chilliwack River · 49.2000, -122.1000Move the pinChange the water"],
      `${BAR} (Spots) | no map | spots tab`, []]);
  });

  it("on the Map tab the same tap opens the water (the one water screen) — so the check above is a real one", async () => {
    mount();
    press("tap a water");
    await waitFor(() => expect(screen.queryByText("Chilliwack River")).not.toBeNull());
    // the water's own views strip, not the bottom bar: the water screen is up; (T717) the map it was opened over is kept
    // under it, hidden (TapCue.shell.test.tsx), as it was left: no pin, no fit
    expect(look()).toBe("Rules Conditions Facts Map (Rules) | pin none · fit none · camera 49.15,-121.85,10 | nothing");
  });

  it("the add page is a back layer: back walks its steps and leaves to the Spots tab it was opened from; Cancel on step 1 " +
     "and a tab-bar-less page leave nothing", () => {
    const saved = mount();
    const enter = () => { tab("Spots"); press("Add a spot"); };
    enter();
    const onStep1 = look();
    let handled = false;
    act(() => { handled = androidBack(); });
    const backed = look();
    enter();
    press("Cancel");
    expect([onStep1, handled, backed, look(), saved]).toEqual([
      "no bar | no map | add: 1 Where", true, `${BAR} (Spots) | no map | spots tab`,
      `${BAR} (Spots) | no map | spots tab`, []]);
  });
});

describe("the three maps are one map (T1288, owner 2026-11-28: switching Rules, Info and Conditions keeps the same location)", () => {
  it("a pan and zoom made on one tab is the camera every other map tab is handed, and it is still there after a round trip", () => {
    mount();
    press("move the map");
    const seen: string[] = [];
    for (const name of ["Conditions", "Facts", "Rules", "Facts", "Conditions"]) { tab(name); seen.push(look()); }
    expect(seen).toEqual(["Conditions", "Facts", "Rules", "Facts", "Conditions"].map((name) =>
      `${BAR} (${name}) | pin none · fit none · camera 50.25,-122.5,8.5 | nothing`));
  });
});

describe("the rail's Layers button (T1290: no badge)", () => {
  it("is named \"Choose layers\" and draws no badge, whatever the reader has changed", async () => {
    const { MapRail } = await import("./MapRail");
    render(<MapRail palette={LIGHT} onLayers={() => {}} />);
    expect([screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")), screen.queryByTestId("rail-badge-layers")])
      .toEqual([["Choose layers"], null]);
  });
});

describe("the rail's My location button (T303)", () => {
  it("(T910) is a toggle button: aria-pressed says it follows, never aria-selected (Lighthouse: not allowed on role=button)", async () => {
    const { MapRail } = await import("./MapRail");
    const me = { on: true, following: true, busy: false, notice: null as string | null, press: vi.fn(), dismiss: vi.fn() };
    render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} />);
    const b = screen.getAllByRole("button")[0]!;   // My location sits above Layers; its name follows its state
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.hasAttribute("aria-selected")).toBe(false);
    cleanup();
  });
  it("sits above Layers, is named for its state and presses; why it failed is not in its column, whose height the key's room follows (T2197)", async () => {
    const { MapRail } = await import("./MapRail");
    const { MY_LOCATION } = await import("@app/core");
    const press = vi.fn(), dismiss = vi.fn();
    const base = { on: false, following: false, busy: false, notice: null as string | null, press, dismiss };
    const names = (me: typeof base) => {
      render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} />);
      const out = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
      cleanup();
      return out;
    };
    expect(names(base)).toEqual([MY_LOCATION.label, "Choose layers"]);
    expect(names({ ...base, on: true })[0]).toBe(MY_LOCATION.labelOn);
    expect(names({ ...base, on: true, following: true })[0]).toBe(MY_LOCATION.labelFollowing);
    render(<MapRail palette={LIGHT} onLayers={() => {}} me={{ ...base, notice: MY_LOCATION.denied }} />);
    expect(screen.queryByTestId("my-location-notice")).toBeNull();   // the shell draws it: `LocationNotice`
    fireEvent.click(screen.getByLabelText(MY_LOCATION.label));
    expect(press).toHaveBeenCalledTimes(1);
    cleanup();
  });
  it("(T2109) on the phone \"Open Settings\" stands in the notice's box, under the words, and is a control of its own", async () => {
    vi.resetModules();
    vi.doMock("./OpenSettings", async () => await import("./OpenSettings.native"));
    const { Linking } = await import("react-native");
    const open = vi.fn().mockResolvedValue(undefined);
    (Linking as unknown as { openSettings: () => Promise<void> }).openSettings = open;
    const { LocationNotice } = await import("./shell/LocationNotice");
    const { MY_LOCATION } = await import("@app/core");
    const dismiss = vi.fn();
    const base = { dismiss, railFoot: 170, area: { w: 390, h: 600 }, palette: LIGHT };
    render(<LocationNotice {...base} notice={MY_LOCATION.denied} />);
    expect(screen.getByTestId("my-location-box").style.maxHeight).toBe("345px");   // it ends above the Key button (56 and the edges): longer words scroll over its own
    const box = screen.getByTestId("my-location-box"), words = screen.getByTestId("my-location-notice"), button = screen.getByTestId("open-settings");
    expect(box.textContent).toBe(`${MY_LOCATION.denied}Open Settings`);
    expect(words.contains(button)).toBe(false);   // inside the alert a screen reader could not reach it
    fireEvent.click(button);
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.click(words);
    expect(dismiss).toHaveBeenCalledTimes(1);
    cleanup();
    render(<LocationNotice {...base} notice={MY_LOCATION.noFix} />);
    expect(screen.getByTestId("my-location-box").textContent).toBe(MY_LOCATION.noFix);
    cleanup();
    vi.doUnmock("./OpenSettings");
    vi.resetModules();
  });
});
