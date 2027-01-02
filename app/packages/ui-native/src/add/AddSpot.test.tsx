/**
 * (T1315, owner 2026-11-30: design B) THE ADD PAGE, drawn: three steps with a step bar (1 Where · 2 The spot · 3 This
 * visit), Cancel on step 1 and Back on 2 and 3, and back keeps what was typed. Each step in light and dark. The map is a
 * stub (no WebGL in jsdom): a button that taps a water (the place and the feature) and a line saying what it was handed.
 *
 * MUTATION PINS: (1) `highlight={[water.section]}` instead of the whole water fails "the pick lights every section";
 * (2) `setNav(addStart(...))` on back (state reset) fails "back keeps what was typed"; (3) a made-up distance when the
 * phone has not said where fails "no distance is said".
 */
import { createElement, forwardRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Platform, Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource, FIXTURE_SECTIONS } from "@app/data/fixture";
import { spotOf, type Spot } from "@app/data/spots";
import { draftOpen, readDrafts, type DraftStore, type Locate, type SpotDraft, type StartWater } from "@app/ui";
import { DARK, LIGHT, type Palette } from "../theme";

vi.mock("../KeyboardBar", async () => await import("../KeyboardBar.native"));
/** every text field drawn, with the props it was handed (T723: which keyboard bar it names) */
const fields: Record<string, unknown>[] = [];
vi.mock("react-native", async (importOriginal) => {
  const rn = await importOriginal<typeof import("react-native")>();
  const Field = forwardRef<unknown, Record<string, unknown>>(function TextInput(p, ref) {
    fields.push(p);
    return createElement(rn.TextInput as never, { ...p, ref });
  });
  const KeyboardAvoidingView = (p: Record<string, unknown>) => { lifts.push(p.behavior); return createElement(rn.View as never, p); };
  const InputAccessoryView = (p: Record<string, unknown>) => { bars.push(p.nativeID); return createElement(rn.View as never, p); };
  return { ...rn, TextInput: Field, KeyboardAvoidingView, InputAccessoryView };
});
/** the id of each bar iOS was handed, at each draw */
const bars: unknown[] = [];
/** how the page moves for the keyboard, at each draw */
const lifts: unknown[] = [];
/** each time a small map OPENED, and where (the real one's camera is where it opens) */
const opened: string[] = [];
vi.mock("../MiniMap", async () => {
  const { useState } = await import("react");
  return { MiniMap: (p: { camera: { lat: number; lon: number }; marker?: { lat: number; lon: number } | null }) => {
    useState(() => { opened.push(`${p.camera.lat},${p.camera.lon}`); return null; });
    return <Text testID="mini-map">{p.marker ? `pin ${p.marker.lat},${p.marker.lon}` : "no pin"}</Text>;
  } };
});
vi.mock("../MapScreen", () => ({
  MapScreen: (p: { camera?: { zoom: number }; highlight?: readonly (string | number)[]; marker?: { lat: number; lon: number } | null;
                   onPressFeature?: (l: string, id: number, lat?: number, lon?: number) => void;
                   onMapPoint?: (lat: number, lon: number) => void }) => (
    <View>
      <Text testID="map-lit">{`lit [${(p.highlight ?? []).join(",")}]`}</Text>
      <Text testID="map-zoom">{(p.camera?.zoom ?? 0).toFixed(1)}</Text>
      <Text testID="map-pin">{p.marker ? `${p.marker.lat},${p.marker.lon}` : "none"}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="tap lower"
                 onPress={() => { void p.onPressFeature?.("stream", FIXTURE_SECTIONS.lowerChilliwack, 49.2, -122.1); }}>
        <Text>tap</Text></Pressable>
      {p.onMapPoint && <Pressable accessibilityRole="button" accessibilityLabel="tap a point"
                                  onPress={() => p.onMapPoint?.(49.3, -122.3)}><Text>point</Text></Pressable>}
    </View>),
}));
const { AddSpot } = await import("./AddSpot");

const OS = Platform.OS;
const as = (os: string) => { (Platform as { OS: string }).OS = os; };
afterEach(() => { cleanup(); as(OS); fields.length = 0; });

const NOW = new Date(2026, 7, 30, 14, 20).getTime();
const VISIT = new Date(2026, 7, 20, 9).getTime();
const SAVED = (id: string, title: string, lat: number, lon: number, waterName: string | null): Spot => spotOf({
  id, visitId: id, createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat, lon, item: null, waterName, title, about: "",
  folder: null, rating: null, clarity: null, notes: "", photos: [], reading: null, weather: null, trace: null, panel: null,
});
const NEAR = SAVED("near", "Crossing tailout", 49.0975, -121.9671, "Vedder River");
const FAR = SAVED("far", "Railway pool", 49.5, -121.5, "Vedder River");

const granted = (at: { lat: number; lon: number; accuracy?: number } = { lat: 49.0975, lon: -121.9671 }): Locate =>
  ({ permission: async () => "granted", here: async () => at });

interface Opts { source?: ReturnType<typeof makeFixtureSource>; palette?: Palette; spots?: Spot[]; locate?: Locate | null; at?: { lat: number; lon: number } | null;
                 visitOf?: string | null; leaveGate?: { current: ((go: () => void) => boolean) | null };
                 draftStore?: DraftStore; resume?: SpotDraft; startWater?: StartWater; /** what the store holds of a spot when its visit is saved */ stored?: (s: Spot) => Spot; folders?: { id: string; name: string }[] }
function mount(o: Opts = {}) {
  const saved: Spot[] = [];
  const calls: string[] = [];
  render(
    <GestureHandlerRootView>
      <AddSpot source={o.source ?? makeFixtureSource()} tiles={{} as never} palette={o.palette ?? LIGHT} theme="light"
               camera={{ lon: -121.9, lat: 49.1, zoom: 10 }} at={o.at ?? null} visitOf={o.visitOf ?? null}
               spots={o.spots ?? [FAR, NEAR]} locate={o.locate ?? null}
               {...(o.leaveGate ? { leaveGate: o.leaveGate } : {})}
               resume={o.resume ?? null} startWater={o.startWater ?? null} draftStore={o.draftStore ?? null}
               {...(o.folders ? { loadFolders: () => o.folders! } : {})}
               onCancel={() => calls.push("cancel")} onAllSpots={() => calls.push("all spots")}
               onSaved={async (s) => { saved.push(s); }}
               onVisitSaved={async (id, change) => { saved.push(change((o.stored ?? ((x) => x))((o.spots ?? [FAR, NEAR]).find((s) => s.id === id)!))); }} />
    </GestureHandlerRootView>);
  return { saved, calls };
}
/** open with a point given (a long press): its water is tapped on the map, then Next is step 2 */
async function mountAt(o: Opts) {
  const r = mount(o);
  await settle();
  press("tap lower");
  await settle();
  press("Next");
  return r;
}
const press = (name: string) => act(() => { fireEvent.click(screen.getByLabelText(name)); });
const id = (testID: string) => screen.getByTestId(testID);
const type = (testID: string, value: string) => act(() => { fireEvent.change(id(testID), { target: { value } }); });
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
/** which of the three steps is current, read off the step bar; a visit to a saved spot has none (T2097) */
const step = () => screen.queryByTestId("add-step-1") === null ? (screen.queryByTestId("add-notes") ? "visit" : "map") : [1, 2, 3].find((n) => id(`add-step-${n}`).getAttribute("aria-label")?.includes("current"));

describe("(T1698) an update waits while a spot is being made", () => {
  it("not on an empty first step; from the first thing given until the screen is left", async () => {
    mount();
    await settle();
    expect(draftOpen()).toBe(false);
    cleanup();
    await mountAt({ at: { lat: 49.0975, lon: -121.9671 } });
    expect(draftOpen()).toBe(true);
    cleanup();
    expect(draftOpen()).toBe(false);
  });
});

describe("step 1, Where", () => {
  it.each([["light", LIGHT], ["dark", DARK]] as const)("(%s) three ways to say where, then the saved spots for another visit, nearest first once the phone has said where it is", async (_n, palette) => {
    mount({ palette, locate: granted() });
    await settle();
    // permission already granted: one read on entering step 1 orders the spots; the reader is not moved and nothing is pre-filled
    expect([step(), screen.queryByTestId("map-pin")]).toEqual([1, null]);
    expect([step(), id("add-steps").textContent, screen.getByRole("heading", { name: "Where is the new spot?" }).textContent,
            ["add-mine", "add-pick", "add-coords"].map((t) => id(t).textContent),
            [...document.querySelectorAll("[data-testid^='add-saved-']")].map((e) => e.textContent),
            screen.getByText("Or another visit to a saved spot").textContent,
            screen.getByLabelText("All saved spots").textContent]).toEqual([
      1, "1 Where2 The spot3 This visit", "Where is the new spot?",
      ["At my locationUses the phone's location once, only while the app is open",
       "Pick on the mapTap the water, then the exact place", "Enter coordinatesDecimal degrees, or degrees and minutes"],
      ["Crossing tailoutVedder River · 10 m away+ Visit", "Railway poolVedder River · 56 km away+ Visit"],
      "Or another visit to a saved spot", "All saved spots"]);
  });

  it("not granted (asked-not-yet or refused): no read at all, no distance said (never made up), the spots stay in the order given", async () => {
    for (const permission of ["prompt", "denied"] as const) {
      let reads = 0;
      mount({ locate: { permission: async () => permission, here: async () => { reads++; return { lat: 49.0975, lon: -121.9671 }; } } });
      await settle();
      expect([permission, reads, [...document.querySelectorAll("[data-testid^='add-saved-']")].map((e) => e.textContent)]).toEqual([
        permission, 0, ["Railway poolVedder River+ Visit", "Crossing tailoutVedder River+ Visit"]]);
      cleanup();
    }
    mount({ locate: { permission: async () => "prompt", here: async () => ({ lat: 0, lon: 0 }) } });
    await settle();
    expect([...document.querySelectorAll("[data-testid^='add-saved-']")].map((e) => e.textContent)).toEqual([
      "Railway poolVedder River+ Visit", "Crossing tailoutVedder River+ Visit"]);
  });

  it("Cancel is top-left and leaves; All saved spots goes to the list", async () => {
    const { calls } = mount();
    await settle();
    press("All saved spots");
    press("Cancel");
    expect(calls).toEqual(["all spots", "cancel"]);
  });

  it("no saved spots: no 'another visit' block", async () => {
    mount({ spots: [] });
    await settle();
    expect([screen.queryByText(/another visit/i), screen.queryByLabelText("All saved spots")]).toEqual([null, null]);
  });
});

describe("(T1700) Cancel on a map puts back what was there before it opened", () => {
  // MUTATION: `cancelPick` without the restore -> 49.3000, -122.3000 stays
  it("Move the pin: a place tapped and cancelled is not kept", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    const was = id("add-where").textContent;
    press("Move the pin");
    press("tap a point");
    expect(id("map-pin").textContent).toBe("49.3,-122.3");
    press("Cancel");
    expect([step(), id("add-where").textContent, was]).toEqual([2, was, "Chilliwack River · 49.1000, -121.9000Move the pinChange the water"]);
    // Use this point keeps it
    press("Move the pin");
    press("tap a point");
    press("Use this point");
    expect(id("add-where").textContent).toBe("Chilliwack River · 49.3000, -122.3000Move the pinChange the water");
  });

  it("the parking's map: a place tapped and cancelled is not saved as the parking", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    const none = id("add-parking").textContent;
    press("Pick on the map");
    press("tap a point");
    press("Cancel");
    expect(id("add-parking").textContent).toBe(none);
  });
});

describe("Enter coordinates", () => {
  it("decimal degrees or degrees and minutes: the point is shown on the map before step 2; bad input and out-of-B.C. are refused in words", async () => {
    mount();
    await settle();
    press("Enter coordinates");
    // the small map moves once the typing rests (T1700)
    const shown = async (text: string) => { type("add-coords-field", text); await act(async () => { await new Promise((done) => setTimeout(done, 450)); }); return [screen.queryByRole("alert")?.textContent ?? null, screen.queryByTestId("add-coords-found")?.textContent ?? null, screen.queryByTestId("mini-map")?.textContent ?? null]; };
    expect([await shown("49.0975, -121.9671"), await shown(`49°5.85'N 121°58.03'W`), await shown("49.0975, 121.9671"), await shown("40.7128, -74.0060"), await shown("Vedder")]).toEqual([
      [null, "Found 49.0975, -121.9671", "pin 49.0975,-121.9671"],
      [null, "Found 49.0975, -121.9672", "pin 49.0975,-121.967167"],
      ["Longitude in British Columbia is west. Write it with a minus (-121.9671) or with W (121.9671 W).", null, null],
      ["That point is outside British Columbia. This app only covers B.C. waters.", null, null],
      [`The app cannot read "V" in the coordinates. Use digits, N, S, E or W, a minus sign, a point, and the ° ' " marks.`, null, null]]);
    // Use this point: on to step 2 with the point set
    type("add-coords-field", "49.0975, -121.9671");
    press("Use this point");
    // the point alone does not go on: the map opens on it and the water near it is tapped; Next waits for one
    const waiting = [step(), screen.queryByTestId("add-pick-need")?.textContent, id("add-pick-use").getAttribute("aria-disabled")];
    press("tap lower");
    await settle();
    press("Next");
    expect(waiting).toEqual(["map", "Pick the water for this spot. The gauge and readings come from that water.", "true"]);
    expect([step(), id("add-where").textContent]).toEqual([2, "Chilliwack River · 49.0975, -121.9671Move the pinChange the water"]);
  });

  // MUTATION: drop the map's `key` -> it stays opened on the first digits' point
  it("(T1700) typed digit by digit, the small map opens on the finished point, not on the first digits'", async () => {
    mount();
    await settle();
    press("Enter coordinates");
    opened.length = 0;
    const rest = () => act(async () => { await new Promise((done) => setTimeout(done, 450)); });
    type("add-coords-field", "49.0975, -121.9");
    await rest();
    for (const t of ["49.0975, -121.96", "49.0975, -121.967", "49.0975, -121.9671"]) type("add-coords-field", t);
    await rest();
    expect([opened, id("mini-map").textContent]).toEqual([["49.0975,-121.9", "49.0975,-121.9671"], "pin 49.0975,-121.9671"]);
  });

  it("back from the coordinates is step 1 again, the text kept for the next time", async () => {
    mount();
    await settle();
    press("Enter coordinates");
    type("add-coords-field", "49.1, -122.2");
    press("Back");
    expect([step(), screen.queryByTestId("add-coords-field")]).toEqual([1, null]);
    press("Enter coordinates");
    expect((id("add-coords-field") as HTMLInputElement).value).toBe("49.1, -122.2");
  });
});

describe("Pick on the map", () => {
  it("the pick lights every section of the water tapped, not the one section, and a tap on it places the pin", async () => {
    const source = makeFixtureSource();
    const water = await source.water((await source.waterFor(FIXTURE_SECTIONS.lowerChilliwack))!.item);
    expect(water!.sections.length).toBeGreaterThan(1);
    mount();
    await settle();
    press("Pick on the map");
    expect(id("map-lit").textContent).toBe("lit []");
    press("tap lower");
    await waitFor(() => expect(id("map-lit").textContent).toBe(`lit [${water!.sections.join(",")}]`));
    expect(id("map-pin").textContent).toBe("49.2,-122.1");
    press("tap a point");
    expect(id("map-pin").textContent).toBe("49.3,-122.3");
  });
});

describe("a point is not a spot yet: the water near it is tapped first (the rule of the old flow, restored)", () => {
  it("a long press opens the map on the pin; Next waits for a water and says why; a tap on the water lights all of it and Next goes to step 2", async () => {
    const source = makeFixtureSource();
    const water = await source.water((await source.waterFor(FIXTURE_SECTIONS.lowerChilliwack))!.item);
    mount({ at: { lat: 49.1, lon: -121.9 } });
    await settle();
    const waiting = [step(), id("map-pin").textContent, id("add-pick-need").textContent, id("add-pick-use").getAttribute("aria-disabled")];
    press("Next");                                  // refused: no water yet
    const stillWaiting = [step(), screen.queryByTestId("add-name")];
    press("tap lower");
    await waitFor(() => expect(id("map-lit").textContent).toBe(`lit [${water!.sections.join(",")}]`));
    expect([waiting, stillWaiting, screen.queryByTestId("add-pick-need")]).toEqual([
      ["map", "49.1,-121.9", "Pick the water for this spot. The gauge and readings come from that water.", "true"], ["map", null], null]);
    // the pick that lets Next on can land a moment after the lit line (seen in a loaded merge-queue run): wait for it, not the lit line
    await waitFor(() => expect(id("add-pick-use").getAttribute("aria-disabled")).not.toBe("true"));
    press("Next");
    expect([step(), id("add-where").textContent]).toEqual([2, "Chilliwack River · 49.1000, -121.9000Move the pinChange the water"]);
  });

  it("my location, the same: the pin is down, and Next to step 2 waits for the water", async () => {
    mount({ locate: granted({ lat: 49.2, lon: -122.0 }) });
    await settle();
    await act(async () => { fireEvent.click(id("add-mine")); });
    await settle();
    expect([step(), id("map-pin").textContent, id("add-pick-use").getAttribute("aria-disabled"), screen.queryByTestId("add-name")])
      .toEqual(["map", "49.2,-122", "true", null]);
  });

  it("the save carries the picked water (its name and place), so the spot has its gauge to read", async () => {
    const { saved } = mount({ at: { lat: 49.1, lon: -121.9 } });
    await settle();
    press("tap lower");
    await settle();
    press("Next");
    press("Next");
    press("Save spot and visit");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect([saved[0]!.waterName, saved[0]!.lat, saved[0]!.lon]).toEqual(["Chilliwack River", 49.1, -121.9]);
  });

  it("Cancel on the water pick (nothing picked) is step 1 again, the point forgotten by nothing: Where is shown", async () => {
    mount({ at: { lat: 49.1, lon: -121.9 } });
    await settle();
    press("Cancel");
    expect(step()).toBe(1);
    expect(screen.queryByTestId("add-mine") ?? screen.queryByTestId("add-pick")).not.toBeNull();
  });
});

describe("step 2, The spot", () => {
  it.each([["light", LIGHT], ["dark", DARK]] as const)("(%s) the pin and its water, name, about, where you park, folder; Next", async (_n, palette) => {
    await mountAt({ palette, at: { lat: 49.0975, lon: -121.9671 }, folders: [{ id: "f1", name: "Steelhead" }] });
    expect([step(), id("add-where").textContent, id("mini-map").textContent,
            screen.getByText("Name").textContent, screen.getByText("About this spot").textContent,
            screen.getByText("Where you park (optional)").textContent, screen.getByText("Folder").textContent,
            id("add-folder").textContent, screen.getByTestId("add-next").textContent]).toEqual([
      2, "Chilliwack River · 49.0975, -121.9671Move the pinChange the water", "pin 49.0975,-121.9671",
      "Name", "About this spot", "Where you park (optional)", "Folder", "Not in a folder", "Next"]);
    press("Choose the folder: Not in a folder");
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual(["Not in a folder", "Steelhead"]);
  });

  it("a rough phone fix is said under the pin (never blocked)", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9, accuracy: 3000 } as never });
    expect(screen.getByText("Your phone placed you only to about 3 km, so this pin may not be where you are.")).toBeTruthy();
  });

  it("an unreadable folders file is said, never read as 'no folders'", async () => {
    render(
      <GestureHandlerRootView>
        <AddSpot source={makeFixtureSource()} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }}
                 at={{ lat: 49.1, lon: -121.9 }} spots={[]} loadFolders={() => { throw new Error("corrupt"); }}
                 onCancel={() => {}} onAllSpots={() => {}} onSaved={() => {}} onVisitSaved={() => {}} />
      </GestureHandlerRootView>);
    await settle();
    press("tap lower");
    await settle();
    press("Next");
    expect(screen.getByText("Your folders could not be read, so this spot will not be put in one.")).toBeTruthy();
  });
});

describe("step 3, This visit", () => {
  it.each([["light", LIGHT], ["dark", DARK]] as const)("(%s) the day chips, arrival, two ratings, notes; 'Save spot only' beside Save spot and visit (T1317 E)", async (_n, palette) => {
    await mountAt({ palette, at: { lat: 49.1, lon: -121.9 } });
    press("Next");
    expect([step(), screen.getByText("When were you there?").textContent,
            within(screen.getByRole("radiogroup", { name: "When were you there?" })).getAllByRole("radio").map((b) => [b.getAttribute("aria-label"), b.getAttribute("aria-checked")]),
            screen.getByText(/Arrived about/).textContent, screen.getByText("How good was the day?").textContent,
            screen.getByText("Water clarity").textContent, screen.getByText("What happened this day").textContent,
            screen.getByTestId("add-save").textContent, screen.getByTestId("add-skip").textContent,
            screen.getByLabelText("Skip this visit and save the spot only").textContent]).toEqual([
      3, "When were you there?", [["Today", "true"], ["Yesterday", "false"], ["2 days ago", "false"], ["Pick a day…", "false"]], expect.stringMatching(/^Arrived about \d/),
      "How good was the day?", "Water clarity", "What happened this day", "Save spot and visit", "Save spot only", "Save spot only"]);
  });

  it("five stars and five drops, with the core words; pressing the lit one again clears it", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    press("Next");
    press("4 of 5, Good");
    press("Dirty");
    const drop = () => id("add-drop-2").getAttribute("aria-checked"), set = [id("add-rating-word").textContent, drop()];
    press("4 stars, press again to clear");
    press("Clarity 2 of 5, Dirty. Press to clear it");
    expect([set, id("add-rating-word").textContent, drop()]).toEqual([["Good", "true"], "", "false"]);
  });

  it("the day chips never run ahead of now: the arrows' later day is disabled on today", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    press("Next");
    press("Pick a day…");
    expect(screen.getByLabelText("Later day").getAttribute("aria-disabled")).toBe("true");
    press("Earlier day");
    expect(screen.getByLabelText("Later day").getAttribute("aria-disabled")).not.toBe("true");
  });
});

describe("(T2121) each step opens at its top", () => {
  it("a step scrolled down does not hand its place to the next one, nor to the one before", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    const place = () => screen.getByTestId("add-scroll").scrollTop;
    const scrolled = [place()];
    for (const go of ["Next", "Back"]) {
      screen.getByTestId("add-scroll").scrollTop = 300;
      scrolled.push(place());
      press(go);
      scrolled.push(place());
    }
    expect([step(), scrolled]).toEqual([2, [0, 300, 0, 300, 0]]);
  });
});

describe("back keeps what was typed", () => {
  it("name, about and notes survive going back to step 1 and forward to step 3 again; Back says Back on 2 and 3", async () => {
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    type("add-name", "Crossing tailout");
    type("add-about", "park at the pull-out");
    press("Next");
    type("add-notes", "two on a pink jig");
    press("4 of 5, Good");
    const words = [screen.getByLabelText("Back").textContent];
    press("Back");
    press("Back");
    expect([step(), screen.queryByLabelText("Cancel")?.textContent]).toEqual([1, "Cancel"]);
    // step 1 holds typing: leaving asks; the typed values are still in the page, so forward again finds them
    press("Pick on the map");
    press("tap lower");
    await settle();
    press("Next");
    expect([words, step(), (id("add-name") as HTMLInputElement).value, (id("add-about") as HTMLInputElement).value]).toEqual([
      ["Back"], 2, "Crossing tailout", "park at the pull-out"]);
    press("Next");
    expect([(id("add-notes") as HTMLInputElement).value, id("add-rating-word").textContent]).toEqual(["two on a pink jig", "Good"]);
  });

  it("with typing held, Cancel on step 1 asks before it throws anything away; Keep adding stays", async () => {
    const { calls } = await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    type("add-about", "park at the pull-out");
    press("Back");
    press("Cancel");
    expect([calls, screen.getByLabelText("Discard this spot?").textContent]).toEqual([
      [], "Discard this spot?The name, notes and photographs you added to it will be thrown away.Keep addingDiscard"]);
    press("Keep adding");
    expect(screen.queryByLabelText("Discard this spot?")).toBeNull();
    press("Cancel");
    press("Discard");
    expect(calls).toEqual(["cancel"]);
  });
});

describe("a visit to a saved spot", () => {
  it("from step 1's '+ Visit': the visit page for that spot; back is step 1, not a leave", async () => {
    const { calls } = mount({ locate: granted() });
    await settle();
    press("Add a visit to Crossing tailout");
    expect([step(), id("add-save").textContent]).toEqual(["visit", "Save visit"]);
    press("Back");
    expect([step(), calls]).toEqual([1, []]);
  });

  it("from a spot's page (route visitOf): it opens on the visit, and back LEAVES (the route returns to the page)", async () => {
    const { calls } = mount({ visitOf: "near" });
    await settle();
    expect([step(), id("add-save").textContent, screen.getByLabelText("Back").textContent]).toEqual(["visit", "Save visit", "Back"]);
    expect(screen.queryByTestId("add-skip")).toBeNull();      // (T1317 E) a visit to a saved spot has nothing to skip to
    press("Back");
    expect(calls).toEqual(["cancel"]);
  });

  it("(T2097) the page says it adds a visit, names the spot and its water with no steps, and its question is about the visit", async () => {
    mount({ visitOf: "near" });
    await settle();
    const scrolls = (e: Element) => { for (let p: Element | null = e; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return true; return false; };
    expect([screen.getAllByRole("heading")[0]!.textContent, id("add-visit-spot").textContent, screen.queryByTestId("add-steps"), scrolls(id("add-visit-spot")), scrolls(id("add-notes"))])
      .toEqual(["Add a visit", "Crossing tailoutVedder River", null, false, true]);
    type("add-notes", "one coho");
    press("Back");
    expect(screen.getByLabelText("Discard this visit?").textContent).toBe(
      "Discard this visit?The day, stars, notes and photos you added will be deleted. The spot stays.Keep addingDiscard");
  });

  const VISIT_ASK = "Discard this visit?The day, stars, notes and photos you added will be deleted. The spot stays.Keep addingDiscard";
  const SPOT_ASK = "Discard this spot?The name, notes and photographs you added to it will be thrown away.Keep addingDiscard";
  const drafts = () => { const kept = { text: "" }; return { kept, draftStore: { read: () => kept.text, write: (t: string) => { kept.text = t; } } }; };
  it("(T2121) '+ Visit' on step 1, notes typed, Back, Cancel: nothing is asked, for the note waits with its spot", async () => {
    const { kept, draftStore } = drafts(), { calls } = mount({ locate: granted(), draftStore });
    await settle();
    press("Add a visit to Crossing tailout");
    type("add-notes", "one coho");
    press("Back");
    press("Cancel");
    expect([screen.queryByText("Keep adding"), calls, (readDrafts(kept.text) as SpotDraft[]).map((d) => [d.visitOf, d.notes])]).toEqual([null, ["cancel"], [["near", "one coho"]]]);
  });

  it("(T2121) a visit begun over a half-written new spot: a tapped alert asks about the visit alone, and Discard leaves the new spot kept", async () => {
    const { kept, draftStore } = drafts(), leaveGate: NonNullable<Opts["leaveGate"]> = { current: null }, went: string[] = [];
    await mountAt({ at: { lat: 49.1, lon: -121.9 }, leaveGate, draftStore });
    type("add-about", "park at the pull-out");
    press("Back");
    press("Add a visit to Crossing tailout");
    expect(leaveGate.current).toBe(null);                       // nothing put in the visit, the new spot is written down: nothing to ask
    type("add-notes", "one coho");
    act(() => { expect(leaveGate.current!(() => { went.push("alert"); })).toBe(true); });
    expect([screen.getByText("Keep adding").closest("[aria-label^='Discard this']")!.textContent, id("add-visit-spot").textContent]).toEqual([VISIT_ASK, "Crossing tailoutVedder River"]);
    press("Keep adding");
    expect([step(), (id("add-notes") as HTMLInputElement).value]).toEqual(["visit", "one coho"]);
    act(() => { leaveGate.current!(() => { went.push("alert"); }); });
    press("Discard");
    await settle();
    expect([went, (readDrafts(kept.text) as SpotDraft[]).map((d) => [d.visitOf, d.about, d.notes])]).toEqual([["alert"], [[null, "park at the pull-out", ""]]]);
  });

  it("(T2097) a draft of an earlier version with a visit and a new spot in one: asked about as the new spot, on its page; Keep adding is the visit again", async () => {
    const leaveGate: NonNullable<Opts["leaveGate"]> = { current: null };
    mount({ leaveGate, resume: { id: "spot_a", step: 3, visitOf: "near", picked: true, point: { lat: 49.1, lon: -121.9 }, water: null, title: "", about: "park at the pull-out",
                                 parking: null, folder: null, notes: "one coho", rating: null, clarity: null, visitedAt: Date.now(), moved: false, photos: [], coords: "", handles: null } });
    await settle();
    act(() => { expect(leaveGate.current!(() => {})).toBe(true); });
    const asked = screen.getByText("Keep adding").closest("[aria-label^='Discard this']")!.textContent;
    expect([asked, screen.queryByTestId("add-visit-spot"), step()]).toEqual([SPOT_ASK, null, 1]);
    press("Keep adding");
    expect([step(), id("add-visit-spot").textContent, (id("add-notes") as HTMLInputElement).value]).toEqual(["visit", "Crossing tailoutVedder River", "one coho"]);
  });

  it("(T2099) from a water's own page: that water is picked, so only its place is asked for, and Cancel leaves for the page", async () => {
    const source = makeFixtureSource(), item = (await source.itemForSection(FIXTURE_SECTIONS.lowerChilliwack))!, w = (await source.water(item))!;
    const { calls } = mount({ source, startWater: { water: { section: FIXTURE_SECTIONS.lowerChilliwack, item, name: w.name, lit: w.sections }, box: null, at: null, near: [], on: -1 } });
    await settle();
    expect([screen.getByText("Tap the exact place") !== null, id("add-pick-chose").textContent, id("map-lit").textContent, screen.queryByTestId("add-pick-need"),
            id("add-pick-use").getAttribute("aria-disabled")]).toEqual([true, `Water picked: ${w.name}`, `lit [${w.sections.join(",")}]`, null, "true"]);
    press("tap a point");
    expect([id("map-pin").textContent, id("add-pick-chose").textContent]).toEqual(["49.3,-122.3", `Water picked: ${w.name}`]);
    press("Cancel");
    expect(calls).toEqual(["cancel"]);
  });

  it("(T2097) a spot with no name of its own is named by its water once", async () => {
    mount({ visitOf: "bare", spots: [SAVED("bare", "", 49.1, -121.9, "Vedder River")] });
    await settle();
    expect(id("add-visit-spot").textContent).toBe("Vedder River");
  });

  // MUTATION: add the visit to the spot as the page opened on it -> the notes saved meanwhile are gone
  it("(T1658) Save visit adds it to the spot as the store holds it then: another visit's notes saved meanwhile stay", async () => {
    const { saved } = mount({ visitOf: "near", stored: (s) => ({ ...s, about: "New gate", visits: s.visits.map((v) => ({ ...v, notes: "NEW NOTES" })) }) });
    await settle();
    press("Save visit");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect([saved[0]!.about, saved[0]!.visits.map((v) => v.notes)]).toEqual(["New gate", ["NEW NOTES", ""]]);
  });
  it("Save visit appends one visit with its stars, clarity and notes, and changes none of the spot's facts", async () => {
    const { saved } = mount({ visitOf: "near" });
    await settle();
    press("4 of 5, Good");
    press("Stained");
    type("add-notes", "second day, same hole");
    press("Save visit");
    await waitFor(() => expect(saved).toHaveLength(1));
    const s = saved[0]!;
    expect([s.id, s.title, s.lat, s.lon, s.visits.length, s.visits.at(-1)!.notes, s.visits.at(-1)!.rating, s.visits.at(-1)!.clarity])
      .toEqual(["near", "Crossing tailout", 49.0975, -121.9671, 2, "second day, same hole", 4, 3]);
  });

  it("a visit to a spot that is gone says so and offers no save", async () => {
    mount({ visitOf: "deleted" });
    await settle();
    expect([screen.getByRole("alert").textContent, screen.queryByTestId("add-save")]).toEqual([
      "That spot is no longer saved, so the visit could not be added.", null]);
  });
});

describe("(T1317 E) 'Save spot only': a new spot saved with no visit", () => {
  /** steps 1 and 2 of a new spot, to step 3 */
  const toStep3 = async (o: Opts = {}) => {
    const r = mount({ folders: [{ id: "f1", name: "Steelhead" }], ...o });
    await settle();
    press("Pick on the map");
    press("tap lower");
    await settle();
    press("Next");
    type("add-name", "Crossing tailout");
    type("add-about", "park at the pull-out");
    press("Choose the folder: Not in a folder");
    press("Steelhead");
    press("Next");
    return r;
  };

  it("nothing put in for the visit: saved at once, the spot of steps 1-2 with NO visit (no day, no reading, no weather)", async () => {
    const { saved } = await toStep3();
    press("Skip this visit and save the spot only");
    await waitFor(() => expect(saved).toHaveLength(1));
    const s = saved[0]!;
    expect([s.title, s.about, s.folder, s.lat, s.lon, s.waterName, s.visits]).toEqual(
      ["Crossing tailout", "park at the pull-out", "f1", 49.2, -122.1, "Chilliwack River", []]);
    // what a later visit reads the water through, and nothing of a day
    expect(Object.keys(s).sort()).toEqual(["about", "createdAt", "folder", "gauge", "id", "item", "lat", "lon", "title", "updatedAt",
                                           "visits", "waterName"]);
    expect(Object.keys(s.gauge!).sort()).toEqual(expect.arrayContaining(["members", "station", "trace"]));
    expect(screen.queryByLabelText("Save the spot without this visit?")).toBeNull();
  });

  it("stars, notes put in: it ASKS first; Keep the visit stays on step 3 with them; Save spot only saves the spot without them", async () => {
    const { saved } = await toStep3();
    press("4 of 5, Good");
    type("add-notes", "two on a pink jig");
    press("Skip this visit and save the spot only");
    await settle();
    const ask = screen.getByLabelText("Save the spot without this visit?");
    expect(ask.textContent).toContain("The day, stars, clarity, notes and photos you added for this visit are not saved. The spot is saved.");
    expect(saved).toEqual([]);
    press("Keep the visit");
    expect([step(), (id("add-notes") as HTMLTextAreaElement).value, screen.queryByLabelText("Save the spot without this visit?"), saved])
      .toEqual([3, "two on a pink jig", null, []]);
    press("Skip this visit and save the spot only");
    await settle();
    press("Save spot only");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect([saved[0]!.title, saved[0]!.visits, JSON.stringify(saved[0]).includes("pink jig")]).toEqual(["Crossing tailout", [], false]);
  });

  it("(T1426 items 1+2) the picked day chip is lit; after Pick a day, the other days still answer and light", async () => {
    await toStep3();
    const lit = () => ["Today", "Yesterday", "2 days ago", "Pick a day…"].filter((n) => {
      const c = getComputedStyle(screen.getByLabelText(n)).backgroundColor;
      return c !== "" && c !== "transparent" && !(c.startsWith("rgba") && c.endsWith(", 0)")); // an alpha-0 fill is not lit
    });
    expect(lit()).toEqual(["Today"]);
    press("Yesterday");
    expect(lit()).toEqual(["Yesterday"]);
    press("Pick a day…");
    expect(lit()).toEqual(["Pick a day…"]);
    press("Earlier day");
    expect(id("add-day").textContent).toBeTruthy();
    press("2 days ago");
    expect(lit()).toEqual(["2 days ago"]);
    press("Pick a day…");
    press("Today");
    expect(lit()).toEqual(["Today"]);
  });

  it("(T1426 item 2) '+ Add a visit' on a saved spot: after Pick a day, the quick days still answer and light", async () => {
    const bare: Spot = { ...NEAR, visits: [], gauge: { members: null, station: null, trace: null } };
    mount({ visitOf: "near", spots: [FAR, bare] });
    await settle();
    const lit = () => ["Today", "Yesterday", "2 days ago", "Pick a day…"].filter((n) => {
      const b = getComputedStyle(screen.getByLabelText(n)).backgroundColor;
      return b !== "" && b !== "transparent" && !(b.startsWith("rgba") && b.endsWith(", 0)")); // an alpha-0 fill is not lit
    });
    expect(lit()).toEqual(["Today"]);
    press("Pick a day…");
    press("Earlier day");
    press("Yesterday");
    expect(lit()).toEqual(["Yesterday"]);
  });

  it("the day moved from its default counts as put in: Skip asks first (the day would not be saved)", async () => {
    const { saved } = await toStep3();
    press("Yesterday");
    press("Skip this visit and save the spot only");
    await settle();
    expect([screen.getByLabelText("Save the spot without this visit?"), saved]).toEqual([expect.anything(), []]);
    press("Keep the visit");
    press("Today");                                            // back on the default: nothing put in
    press("Skip this visit and save the spot only");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(screen.queryByLabelText("Save the spot without this visit?")).toBeNull();
  });

  it("a saved spot with no visit takes its first visit through '+ Visit' (Save visit)", async () => {
    const bare: Spot = { ...NEAR, visits: [], gauge: { members: null, station: null, trace: null } };
    const { saved } = mount({ visitOf: "near", spots: [FAR, bare] });
    await settle();
    expect(screen.queryByTestId("add-skip")).toBeNull();
    type("add-notes", "first day here");
    press("Save visit");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect([saved[0]!.id, saved[0]!.visits.map((v) => v.notes), saved[0]!.about]).toEqual(["near", ["first day here"], ""]);
  });
});

describe("saving a new spot", () => {
  it("makes the whole spot: its name, about, the picked water, and one visit with the stars, clarity and notes", async () => {
    const { saved } = mount({ folders: [{ id: "f1", name: "Steelhead" }] });
    await settle();
    press("Pick on the map");
    press("tap lower");
    await settle();
    press("Next");
    type("add-name", "Crossing tailout");
    type("add-about", "park at the pull-out");
    press("Choose the folder: Not in a folder");
    press("Steelhead");
    press("Next");
    press("5 of 5, Great");
    type("add-notes", "two on a pink jig");
    press("Save spot and visit");
    await waitFor(() => expect(saved).toHaveLength(1));
    const s = saved[0]!;
    expect([s.title, s.about, s.folder, s.lat, s.lon, s.waterName, s.visits.length, s.visits[0]!.notes, s.visits[0]!.rating, s.visits[0]!.clarity])
      .toEqual(["Crossing tailout", "park at the pull-out", "f1", 49.2, -122.1, "Chilliwack River", 1, "two on a pink jig", 5, null]);
    expect(NOW).toBeGreaterThan(0);
  });
});

describe("(T723) the Save bar above the iOS keyboard carries into every text field of the form", () => {
  it("(T2121) an iPhone's page is not lifted under it: the page's own row would stand over the line being typed; Android's makes room", async () => {
    const lift = async (os: "ios" | "android") => {
      as(os);
      const select = vi.spyOn(Platform, "select").mockImplementation(((o: Record<string, unknown>) => (os in o ? o[os] : o.default)) as never);
      lifts.length = 0;
      mount({ visitOf: "near" });
      await settle();
      cleanup();
      select.mockRestore();
      return [...new Set(lifts)];
    };
    expect([await lift("ios"), await lift("android")]).toEqual([[undefined], ["height"]]);
  });

  /** the bar a field names, by the field's test id (the last render of it) */
  const bar = (testID: string) => fields.filter((f) => f.testID === testID).at(-1)?.inputAccessoryViewID;
  /** its fixed part: the number after it is new each time the step opens (T2155) */
  const barOf = (testID: string) => String(bar(testID)).replace(/\.\d+$/, "");

  it("iOS: the name and about fields ride the Next bar, the notes the Save bar, the coordinates its Use bar; each bar's button does the step's own job", async () => {
    as("ios");
    const { saved: savedIos } = await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    const step2 = [barOf("add-name"), barOf("add-about")];
    // (T2155) a bar each: iOS gives one to the first field that names it only, and the description had none
    expect([id("add-next-bar-next").textContent, id("add-next-bar-about-next").textContent]).toEqual(["Next", "Next"]);
    act(() => { fireEvent.click(id("add-next-bar-about-next")); });
    const step3 = barOf("add-notes");
    expect([step(), id("add-save-bar-save").textContent]).toEqual([3, "Save spot and visit"]);
    // (T1317 E) Skip rides the bar too on a new spot, as on the page's row; nothing put in: it saves the spot only
    expect(id("add-save-bar-skip").textContent).toBe("Save spot only");
    act(() => { fireEvent.click(id("add-save-bar-skip")); });
    await waitFor(() => expect(savedIos).toHaveLength(1));
    expect(savedIos[0]!.visits).toEqual([]);
    cleanup();
    mount({ visitOf: "near" });
    await settle();
    expect([id("add-save-bar-save").textContent, screen.queryByTestId("add-save-bar-skip")]).toEqual(["Save visit", null]);
    cleanup();
    mount();
    await settle();
    press("Enter coordinates");
    expect([step2, step3, barOf("add-coords-field"), id("add-coords-bar-use").textContent]).toEqual([
      ["add-next-bar", "add-next-bar-about"], "add-save-bar", "add-coords-bar", "Use this point"]);
  });

  it("(T2155) iOS: each opening of the visit has a bar of its own, named by its field: a second visit with the first one's id had none", async () => {
    as("ios");
    const opens: unknown[][] = [];
    for (let i = 0; i < 2; i++) {
      fields.length = 0;
      bars.length = 0;
      mount({ visitOf: "near" });
      await settle();
      act(() => { fireEvent.change(id("add-notes"), { target: { value: "one" } }); });
      // one id while the step is open, typing included, on the field and on the bar
      opens.push([...new Set([...fields.filter((f) => f.testID === "add-notes").map((f) => f.inputAccessoryViewID), ...bars])]);
      cleanup();
    }
    expect([opens[0]!.length, opens[1]!.length, new Set(opens.flat()).size]).toEqual([1, 1, 2]);
  });

  it("(T2155) Enter coordinates opens with the keyboard up: on iOS the focus waits until the bar is on the page (autoFocus came before it); Android keeps autoFocus", async () => {
    const open = async (os: "ios" | "android") => {
      as(os);
      const select = vi.spyOn(Platform, "select").mockImplementation(((o: Record<string, unknown>) => (os in o ? o[os] : o.default)) as never);
      fields.length = 0;
      mount();
      await settle();
      press("Enter coordinates");
      const got = [fields.find((f) => f.testID === "add-coords-field")!.autoFocus, document.activeElement === id("add-coords-field")];
      cleanup();
      select.mockRestore();
      return got;
    };
    expect([await open("ios"), await open("android")]).toEqual([[false, true], [true, true]]);
  });

  it("no bar on Android (its page rises with the keyboard) and none on the web", async () => {
    as("android");
    await mountAt({ at: { lat: 49.1, lon: -121.9 } });
    expect(screen.queryByTestId("add-next-bar-next")).toBeNull();
  });
});

describe("(T2038) the phone knows the place only roughly", () => {
  const LINE = "Your phone placed you only to about 4 km.";
  it("At my location: the map says how rough it is before the water is picked, and opens on the whole circle; a sure place says nothing and opens near", async () => {
    const open = async (accuracy?: number) => {
      mount({ locate: granted({ lat: 49.0975, lon: -121.9671, ...(accuracy ? { accuracy } : {}) }) });
      await settle();
      act(() => { fireEvent.click(id("add-mine")); });
      await settle();
      const at = [step(), screen.queryByTestId("add-pick-rough")?.textContent ?? null, id("map-zoom").textContent];
      cleanup();
      return at;
    };
    expect([await open(4000), await open(20), await open()]).toEqual([["map", LINE, "10.8"], ["map", null, "14.0"], ["map", null, "14.0"]]);
  });
  it("no distance to a saved spot from a rough place, or from the grey dot's old one; a sure place of the map's brings them", async () => {
    const rows = () => [...document.querySelectorAll("[data-testid^='add-saved-']")].map((e) => e.textContent);
    const NONE = ["Crossing tailoutVedder River+ Visit", "Railway poolVedder River+ Visit"], at = { lat: 49.0975, lon: -121.9671 };
    mount({ locate: granted({ ...at, accuracy: 4000 }) });
    await settle();
    expect(rows()).toEqual(NONE);
    cleanup();
    let reads = 0;
    const page = (lastFix: { lat: number; lon: number; accuracy?: number; old?: true }) => (
      <GestureHandlerRootView>
        <AddSpot source={makeFixtureSource()} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }}
                 spots={[FAR, NEAR]} locate={{ permission: async () => "granted", here: async () => { reads++; return at; } }} lastFix={lastFix}
                 onCancel={() => {}} onAllSpots={() => {}} onSaved={() => {}} onVisitSaved={() => {}} />
      </GestureHandlerRootView>);
    const r = render(page({ ...at, accuracy: 20, old: true }));
    await settle();
    expect([rows(), reads]).toEqual([NONE, 0]);
    r.rerender(page({ ...at, accuracy: 20 }));
    await settle();
    expect([rows(), reads]).toEqual([["Crossing tailoutVedder River · 10 m away+ Visit", "Railway poolVedder River · 56 km away+ Visit"], 0]);
  });
});

describe("the saved spots' distances", () => {
  it("granted: the app's last known fix orders them with no read; without one, one read does; neither moves the reader or sets the point", async () => {
    let reads = 0;
    const locate: Locate = { permission: async () => "granted", here: async () => { reads++; return { lat: 49.0975, lon: -121.9671 }; } };
    const rows = () => [...document.querySelectorAll("[data-testid^='add-saved-']")].map((e) => e.textContent);
    render(
      <GestureHandlerRootView>
        <AddSpot source={makeFixtureSource()} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }}
                 spots={[FAR, NEAR]} locate={locate} lastFix={{ lat: 49.5, lon: -121.5 }}
                 onCancel={() => {}} onAllSpots={() => {}} onSaved={() => {}} onVisitSaved={() => {}} />
      </GestureHandlerRootView>);
    await settle();
    const held = [reads, rows()];
    cleanup();
    mount({ locate });
    await settle();
    expect([held, reads, rows(), step(), screen.queryByTestId("map-pin")]).toEqual([
      [0, ["Railway poolVedder River · 10 m away+ Visit", "Crossing tailoutVedder River · 56 km away+ Visit"]],
      1, ["Crossing tailoutVedder River · 10 m away+ Visit", "Railway poolVedder River · 56 km away+ Visit"], 1, null]);
  });
});

describe("review fixes (T1315)", () => {
  it("a water that cannot be read is reported and said, the pick stays open and can be tapped again (never a stuck 'No water picked')", async () => {
    const { setFailureSink } = await import("@app/core");
    const reported: unknown[] = [];
    const undo = setFailureSink((e) => reported.push(e));
    const base = makeFixtureSource();
    let broken = true;
    const source = { ...base, waterFor: async (s: never) => { if (broken) throw new Error("release unreadable"); return base.waterFor(s); } } as typeof base;
    mount({ at: { lat: 49.1, lon: -121.9 }, source });
    await settle();
    press("tap lower");
    await settle();
    const said = [screen.getByRole("alert").textContent, id("add-pick-chose").textContent, reported.length];
    broken = false;
    press("tap lower");
    await settle();
    undo();
    expect([said, id("add-pick-chose").textContent, screen.queryByRole("alert")]).toEqual([
      ["The water you tapped could not be read, so it was not picked. Tap it again.", "No water picked", 1],
      "Water picked: Chilliwack River", null]);
  });

  it("the discard question is drawn outside the scrolling page, so Back and Cancel never look dead on a long step 3", async () => {
    mount({ at: { lat: 49.1, lon: -121.9 } });
    await settle();
    press("tap lower");
    await settle();
    press("Next");
    press("Next");
    type("add-notes", "typed");
    press("Back");
    press("Back");
    press("Cancel");
    const ask = screen.getByLabelText("Discard this spot?");
    const scrolling: string[] = [];
    for (let e: HTMLElement | null = ask; e && e !== id("add-page"); e = e.parentElement) {
      const o = getComputedStyle(e).overflowY;
      if (o === "auto" || o === "scroll") scrolling.push(o);
    }
    expect(scrolling).toEqual([]);
  });

  it("the permission is read on open and again each time the app comes back to the front; granted, the fix is read ONCE (never again on a return)", async () => {
    let asked = 0, read = 0;
    const locate: Locate = { permission: async () => { asked++; return "granted"; }, here: async () => { read++; return { lat: 49.1, lon: -121.9 }; } };
    mount({ locate });
    await settle();
    const opened = [asked, read];
    const visibility = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
      act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    };
    visibility("hidden");
    visibility("visible");
    await settle();
    expect([opened, [asked, read]]).toEqual([[1, 1], [2, 1]]);
  });

  it("At my location far outside B.C.: nothing starts, the far line (with 'only while the app is open') is said, step 1 stays", async () => {
    const { MY_LOCATION } = await import("@app/core");
    mount({ locate: granted({ lat: 43.65, lon: -79.38 }) });
    await settle();
    await act(async () => { fireEvent.click(id("add-mine")); });
    await settle();
    expect([step(), screen.getByRole("alert").textContent, screen.queryByTestId("map-pin")]).toEqual([1, MY_LOCATION.far, null]);
    expect(MY_LOCATION.far).toMatch(/The app uses your location only while it is open\.$/);
  });

  it("a fix that arrives after the reader went to another way is dropped: they are not moved on", async () => {
    let release: (f: { lat: number; lon: number }) => void = () => {};
    const late = new Promise<{ lat: number; lon: number }>((r) => { release = r; });
    mount({ locate: { permission: async () => "granted", here: () => late } });
    await settle();
    await act(async () => { fireEvent.click(id("add-mine")); });
    press("Enter coordinates");
    await act(async () => { release({ lat: 49.1, lon: -121.9 }); await late; });
    await settle();
    expect([screen.queryByTestId("add-coords-field") !== null, screen.queryByTestId("map-pin"), screen.queryByTestId("add-pick-use")])
      .toEqual([true, null, null]);
  });

  it("typed coordinates alone hold the page (leaving asks), and so do notes alone", async () => {
    const { calls } = mount();
    await settle();
    press("Enter coordinates");
    type("add-coords-field", "49.1, -121.9");
    press("Back");
    press("Cancel");
    const coordsAsk = [screen.queryByLabelText("Discard this spot?") !== null, calls.length];
    cleanup();
    const second = mount({ visitOf: "near" });
    await settle();
    type("add-notes", "typed");
    press("Back");
    expect([coordsAsk, screen.queryByLabelText("Discard this visit?") !== null, second.calls]).toEqual([[true, 0], true, []]);
  });
});
