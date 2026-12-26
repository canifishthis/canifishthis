/** (T2039) "Open Settings" under the camera writes the unfinished spot down; the page opens with it again, and lets it go when it closes. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Linking, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { CAMERA_REFUSED, environmentError, UNFINISHED_SPOT_WORDS } from "@app/core";
import { readDraft, type SpotDraft } from "@app/ui";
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
  notes: "Two coho", rating: 4, clarity: null, visitedAt: 1000, photos: [],
};
const page = (resume: SpotDraft | null, store: { text: string }) => render(
  <GestureHandlerRootView>
    <AddSpot source={makeFixtureSource()} tiles={{} as never} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.1, zoom: 10 }} spots={[]}
             photos={{ store: { add: async () => "", remove: async () => {}, uri: async () => null }, sources: ["camera"],
                       pick: async () => { throw environmentError(new Error(CAMERA_REFUSED)); } }}
             resume={resume} draftStore={{ read: () => store.text, write: (t) => { store.text = t; } }}
             onCancel={() => {}} onAllSpots={() => {}} onSaved={() => {}} onVisitSaved={() => {}} />
  </GestureHandlerRootView>);

describe("the add page and an unfinished spot", () => {
  it("opens with everything that was written; Open Settings writes it down as it is now; closing the page lets it go", async () => {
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
    expect(readDraft(store.text)).toEqual({ ...DRAFT, notes: "Two coho, one lost" });
    r.unmount();
    expect(store.text).toBe("");
  });
  it("a page with nothing in it writes nothing down, and one whose water is gone opens on the map to pick it", async () => {
    const store = { text: "" };
    page({ ...DRAFT, water: null, step: 1 }, store);
    await settle();
    expect(screen.getByText("Tap the stream or lake your spot is on")).toBeTruthy();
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
  });
});
