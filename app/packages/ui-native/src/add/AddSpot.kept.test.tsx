/** (T2039) "Open Settings" under the camera writes the unfinished spot down; the page opens with it again, and lets it go when it is left for good. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Linking, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { CAMERA_REFUSED, environmentError, UNFINISHED_SPOT_WORDS } from "@app/core";
import { readDrafts, useSpotDraft, type Locate, type SpotDraft } from "@app/ui";
import { makeFixtureSource } from "@app/data/fixture";
import { LIGHT } from "../theme";
import { UnfinishedSpot } from "../spot/UnfinishedSpot";

vi.mock("../OpenSettings", async () => await import("../OpenSettings.native"));
vi.mock("../MiniMap", () => ({ MiniMap: () => <Text>map</Text> }));
vi.mock("../MapScreen", () => ({ MapScreen: () => <Text>map</Text> }));
const { AddSpot } = await import("./AddSpot");

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
const DRAFT: SpotDraft = {
  id: "spot_a", step: 3, visitOf: null, picked: false, point: { lat: 49.1, lon: -121.9 },
  water: { section: 1 as never, item: null, name: "Long Creek", lit: [1] as never }, title: "Crossing", about: "", parking: null, folder: null,
  notes: "Two coho", rating: 4, clarity: null, visitedAt: 1000, photos: [], moved: false, coords: "", handles: null,
};
/** Another app is in front, or this one again (react-native-web's AppState reads the page's visibility). */
const app = (state: "hidden" | "visible") => act(() => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
});
const page = (resume: SpotDraft | null, store: { text: string }, locate: Locate | null = null, at: SpotDraft["point"] = null) => render(
  <GestureHandlerRootView>
    <AddSpot source={makeFixtureSource()} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }} spots={[]}
             photos={{ store: { add: async () => "", remove: async () => {}, uri: async () => null }, sources: ["camera"],
                       pick: async () => { throw environmentError(new Error(CAMERA_REFUSED)); } }}
             locate={locate} at={at} resume={resume} draftStore={{ read: () => store.text, write: (t) => { store.text = t; } }}
             onCancel={() => {}} onAllSpots={() => {}} onSaved={() => {}} onVisitSaved={() => {}} />
  </GestureHandlerRootView>);

describe("the add page and an unfinished spot", () => {
  it("opens with everything that was written; Open Settings writes it down as it is now; a page that only went away keeps it, one that is discarded lets it go", async () => {
    (Linking as unknown as { openSettings: () => Promise<void> }).openSettings = vi.fn().mockResolvedValue(undefined);
    const store = { text: "" };
    const r = page(DRAFT, store);
    await settle();
    const notes = screen.getByTestId("add-notes") as HTMLTextAreaElement;
    expect(notes.value).toBe("Two coho");
    fireEvent.change(notes, { target: { value: "Two coho, one lost" } });
    fireEvent.click(screen.getByLabelText("Take a photo"));
    await settle();
    fireEvent.click(screen.getByText("Open Settings"));
    const now = [{ ...DRAFT, notes: "Two coho, one lost" }];
    expect(readDrafts(store.text)).toEqual(now);
    r.unmount();                                  // a page that failed, or a tab
    expect(readDrafts(store.text)).toEqual(now);
    page(now[0]!, store);
    await settle();
    fireEvent.click(screen.getByTestId("add-back"));
    fireEvent.click(screen.getByTestId("add-back"));
    fireEvent.click(screen.getByTestId("add-back"));
    fireEvent.click(screen.getByText("Discard"));
    await settle();
    expect(store.text).toBe("");
  });
  it("the Settings button under the parking writes it down too, and coordinates only typed come back", async () => {
    (Linking as unknown as { openSettings: () => Promise<void> }).openSettings = vi.fn().mockResolvedValue(undefined);
    const store = { text: "" };
    const refused = async () => { throw environmentError(new Error("permission denied")); };
    page({ ...DRAFT, step: 2 }, store, { permission: async () => "granted", here: refused });
    await settle();
    fireEvent.click(screen.getByText("Use my location"));
    await settle();
    fireEvent.click(screen.getByText("Open Settings"));
    expect(readDrafts(store.text)).toEqual([{ ...DRAFT, step: 2 }]);
    cleanup();
    page({ ...DRAFT, step: 1, point: null, water: null, coords: "49.1, -121.9" }, store);
    await settle();
    expect((screen.getByLabelText("Coordinates") as HTMLInputElement).value).toBe("49.1, -121.9");
  });
  it("a photo taken away later leaves the kept spot too", async () => {
    const photo = "photo:spot_a-1", store = { text: JSON.stringify({ v: 1, drafts: [{ ...DRAFT, photos: [photo] }] }) };
    page({ ...DRAFT, photos: [photo] }, store);
    await settle();
    fireEvent.click(screen.getByLabelText("Remove photo 1"));
    await settle();
    expect(readDrafts(store.text)).toEqual([DRAFT]);
  });
  it("a page with nothing in it writes nothing down, and one whose water is gone opens on the map to pick it", async () => {
    const store = { text: "" };
    page({ ...DRAFT, water: null, step: 1 }, store);
    await settle();
    expect(screen.getByText("Tap the stream or lake your spot is on")).toBeTruthy();
    expect(store.text).toBe("");
  });
});

describe("another app comes in front of a half-written spot (T2087)", () => {
  /** What the shell opens its add page with when Android makes the app again: the route stands on the page. */
  const again = (store: { text: string }) => {
    const h = renderHook(() => useSpotDraft({ read: () => store.text, write: (t) => { store.text = t; } }, {}, undefined, [], false, true));
    return [h.result.current.resume, h.result.current.offered];
  };
  afterEach(() => app("visible"));
  it("it is written down as it is, with no button pressed; the page that Android takes away opens with it again", async () => {
    const store = { text: "" }, visit = { ...DRAFT, visitOf: "s1", point: null, water: null, title: "" };
    const r = page(visit, store);
    await settle();
    app("hidden");
    r.unmount();
    expect(readDrafts(store.text)).toEqual([visit]);
    expect(again(store)).toEqual([visit, null]);
  });
  it("a pin and its water alone are kept too while the app is away; back in front, a page left with nothing typed leaves nothing", async () => {
    const store = { text: "" }, at = { lat: 49.1, lon: -121.9 };
    const r = page(null, store, null, at);
    await settle();
    app("hidden");
    r.unmount();
    expect((readDrafts(store.text) as SpotDraft[]).map((d) => d.point)).toEqual([at]);
    app("visible");
    const q = page((readDrafts(store.text) as SpotDraft[])[0]!, store);
    await settle();
    app("hidden"); app("visible");
    q.unmount();
    expect(store.text).toBe("");
  });
  it("a draft left behind never fills the next add page: that one opens empty when Android makes it again", async () => {
    const store = { text: "" };
    const r = page(null, store, null, { lat: 49.1, lon: -121.9 });
    await settle();
    app("hidden");
    r.unmount();                                  // a tapped alert led away before the app said it is in front
    app("visible");
    const q = page(null, store);                  // later: another add page, nothing typed
    await settle();
    app("hidden");
    q.unmount();
    expect(again(store)).toEqual([null, null]);
  });
  it("a pin alone opens on the page made again, and is not offered at the next start; one with a word typed is", async () => {
    const store = { text: "" }, at = { lat: 49.1, lon: -121.9 };
    const start = () => renderHook(() => useSpotDraft({ read: () => store.text, write: (t) => { store.text = t; } }, {}, undefined, [], false, false)).result.current.offered;
    page(null, store, null, at);
    await settle();
    app("hidden");
    expect((again(store)[0] as SpotDraft).point).toEqual(at);
    expect([start(), store.text]).toEqual([null, ""]);
    cleanup(); app("visible"); store.text = "";
    page(DRAFT, store);
    await settle();
    app("hidden");
    expect(start()?.id).toBe("spot_a");
  });
  it("an empty page writes nothing down", async () => {
    const store = { text: "" };
    page(null, store);
    await settle();
    app("hidden");
    expect(store.text).toBe("");
  });
});

describe("the offer", () => {
  const offer = (over: Partial<SpotDraft> = {}) => {
    const calls: string[] = [];
    render(<UnfinishedSpot draft={{ ...DRAFT, ...over }} palette={LIGHT} onKeep={() => calls.push("keep")} onLater={() => calls.push("later")}
                           onDiscard={() => calls.push("discard")} />);
    return calls;
  };
  it("names the spot, or its water; Discard asks once more", () => {
    const calls = offer();
    expect(screen.getByText("You did not finish a spot")).toBeTruthy();
    expect(screen.getByTestId("unfinished-spot").textContent).toBe("The app kept what you wrote for Crossing.Keep addingDiscard");
    fireEvent.click(screen.getByTestId("unfinished-spot-discard"));
    expect([calls, screen.getByTestId("unfinished-spot").textContent])
      .toEqual([[], "The name, notes and photographs you added to it will be thrown away.Keep addingDiscard"]);
    fireEvent.click(screen.getByTestId("unfinished-spot-discard"));
    fireEvent.click(screen.getByTestId("unfinished-spot-keep"));
    expect(calls).toEqual(["discard", "keep"]);
  });
  it("a visit is called a visit, and one with no name names none", () => {
    offer({ visitOf: "s1", title: "", water: null });
    expect([UNFINISHED_SPOT_WORDS.visit, screen.getByTestId("unfinished-spot").textContent])
      .toEqual(["You did not finish a visit", "The app kept what you wrote.Keep addingDiscard"]);
    expect(screen.getByText("You did not finish a visit")).toBeTruthy();
    // (T2097) and asked about as one
    fireEvent.click(screen.getByTestId("unfinished-spot-discard"));
    expect([screen.getByText("Discard this visit?") !== null, screen.getByTestId("unfinished-spot").textContent])
      .toEqual([true, "The day, stars, notes and photos you added will be deleted. The spot stays.Keep addingDiscard"]);
  });
  it("(T2097) is asked about as what would be deleted: a visit left on step 1 is a visit, one over a half-written new spot is that spot", () => {
    offer({ step: 1, point: null, water: null, title: "" });
    expect(screen.getByText("You did not finish a visit")).toBeTruthy();
    cleanup();
    offer({ visitOf: "s1", about: "park at the pull-out" });
    fireEvent.click(screen.getByTestId("unfinished-spot-discard"));
    expect([screen.getByText("Discard this spot?") !== null, screen.getByTestId("unfinished-spot").textContent])
      .toEqual([true, "The name, notes and photographs you added to it will be thrown away.Keep addingDiscard"]);
  });
});
