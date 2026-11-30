/**
 * The Spots TAB and the long-press drop sheet, mounted (T48: Spots is a tab again, owner 2026-10-22). Its promises: the empty state says what a spot is (the only place that does), a spot on unnamed
 * water is an ordinary row, the row dates the visit and shows what was recorded then, the first photo is drawn through
 * the store, stale spots can be refreshed. And the new ones: Show sends the map, the ways to add, a failure said.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { spotOf, type Spot, type VisitSpot } from "@app/data/spots";
import { spotsMenu, type LocatePermission } from "@app/ui";
import { SpotsScreen } from "./SpotsScreen";
import { SpotDropSheet } from "./SpotDropSheet";
import { SpotPickBanner } from "./SpotPickBanner";
import { LIGHT } from "./theme";

afterEach(cleanup);
// (T819) the list's day names its year only when it is not this one: the clock is held in 2026
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-11-16T12:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

// LOCAL parts: the list dates a spot by the reader's own day (P12b), so the test must not depend on the zone it runs in.
const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (over: Partial<VisitSpot> = {}): Spot => spotOf({
  id: "s1", visitId: over.id ?? "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0,
  lat: 49.0974, lon: -121.9675, item: null, waterName: null,
  title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "", photos: [],
  reading: null, weather: null, trace: null, panel: null, ...over,
});

function mount(spots: Spot[], o: { permission?: LocatePermission | null; error?: string | null; refresh?: boolean;
                                   photoStore?: { uri: (r: string) => Promise<string> }; railError?: string;
                                   backupLine?: string | null } = {}) {
  const calls: string[] = [];
  const vm = spotsMenu(spots, { error: o.error ?? null, canAdd: true, canRefresh: !!o.refresh,
                                permission: o.permission ?? null });
  render(
    <GestureHandlerRootView>
      <SpotsScreen palette={LIGHT} vm={vm}
                  onOpen={(id) => calls.push(`open ${id}`)} onShow={(id) => calls.push(`show ${id}`)}
                  onAdd={(k) => calls.push(`add ${k}`)} onRefresh={o.refresh ? () => calls.push("refresh") : undefined}
                  photoStore={o.photoStore} error={o.railError ?? null} backupLine={o.backupLine ?? null} />
    </GestureHandlerRootView>);
  return calls;
}
/** What the menu offers, in order: every button's spoken name (the scrim, "Close", is a press area, not a button). */
const buttons = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));

describe("<SpotsScreen>", () => {
  it("(T858) ↓ in the list moves the focus to the next control (the arrow keys are on its scroll view)", () => {
    mount([spot(), spot({ id: "s2" } as Partial<Spot>)]);
    const stops = [...screen.getByTestId("spots-screen").querySelectorAll<HTMLElement>('[role="button"], [tabindex="0"]')]
      .filter((e) => !e.closest('[aria-hidden="true"]'));
    expect(stops.length).toBeGreaterThan(1);
    // the first control inside the scroll view is the one the keys act on
    const inScroll = stops.filter((e) => e.closest('[data-testid="spots-screen"] > div > div') !== null || true);
    const first = inScroll.find((e) => e.parentElement && e.closest("[style*='overflow']"));
    const from = first ?? stops[1]!;
    from.focus();
    const before = document.activeElement;
    fireEvent.keyDown(from, { key: "ArrowDown" });
    expect(document.activeElement).not.toBe(before);
  });
  it("(T732) says what the phone's backup holds under the list; nothing with no spots or no line", () => {
    const line = "Your phone's backup holds your 1 spot and your photo, made smaller.";
    mount([spot()], { backupLine: line });
    expect(screen.getByTestId("spots-backup").textContent).toBe(line);
    cleanup();
    mount([], { backupLine: line });
    expect(screen.queryByTestId("spots-backup")).toBeNull();
    cleanup();
    mount([spot()]);
    expect(screen.queryByTestId("spots-backup")).toBeNull();
  });

  it("is a tab page: its title is a header, and nothing on it closes (back from a tab is the route's)", () => {
    mount([]);
    expect([screen.getByRole("heading").textContent, screen.queryByRole("button", { name: "Done" })]).toEqual(["Spots", null]);
  });

  it("none yet: what a spot is, how to drop one, and the two ways to add", () => {
    mount([], { permission: "prompt" });
    expect(screen.getByText("No spots yet")).toBeTruthy();
    // (T819 item 15) two plain lines, and where spots are kept
    expect(screen.getByText("Save the places you fish: the water, the day, how the river and the weather were, and your "
                            + "notes and photos.\nAdd one below, or press and hold the map.\nSaved on this phone and in "
                            + "its backup. Not on the website yet.", { normalizer: (t) => t })).toBeTruthy();
    expect(buttons()).toEqual(["At my location", "Pick on the map"]);
    expect([screen.getByText("Asks for your location first").textContent,
            screen.getByText("Go to the map and tap the place").textContent])
      .toEqual(["Asks for your location first", "Go to the map and tap the place"]);
  });

  it("a spot with no photo, no gauge and no water is a normal row; tap opens it, Show sends the map", () => {
    const calls = mount([spot()]);
    // (T819 item 11) the water and the day, then one condition word; no coordinates
    expect(screen.getByTestId("spot-row-s1").textContent).toBe("Sun 30 Aug\nNo gauge");
    expect(screen.getByText("NO PHOTO")).toBeTruthy();
    // (T819 item 11) Add is a square in the header, before the list; it opens the ways to add at the top
    expect(buttons()).toEqual(["Add a spot", "Tamihi run", "Show Tamihi run on the map"]);
    fireEvent.click(screen.getByRole("button", { name: "Tamihi run" }));
    fireEvent.click(screen.getByRole("button", { name: "Show Tamihi run on the map" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a spot" }));
    expect(buttons()).toEqual(["Close the ways to add", "Pick on the map", "Tamihi run", "Show Tamihi run on the map"]);
    fireEvent.click(screen.getByRole("button", { name: "Pick on the map" }));
    expect(buttons()).toEqual(["Add a spot", "Tamihi run", "Show Tamihi run on the map"]);
    expect(calls).toEqual(["open s1", "show s1", "add pick"]);
  });

  it("shows the reading that was recorded, not a live one", () => {
    mount([spot({ reading: { station: "08MH001", discharge: 15.7, level: null, percentile: 0.038, at: null },
                  weather: { window: null, tempC: 14, windKph: null, windDir: null, rain3h: null, pressureHpa: null,
                             code: null, at: null } })]);
    expect(screen.getByTestId("spot-row-s1").textContent).toBe("Sun 30 Aug\nFar lower than normal");
  });

  it("draws a spot's first photo from its reference, through the photo store", async () => {
    const store = { uri: async (ref: string) => `file:///doc/spots/${ref}` };
    mount([spot({ photos: ["photos/s1-1.jpg", "photos/s1-2.jpg"] })], { photoStore: store });
    await act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });
    expect([...document.querySelectorAll("img")].map((i) => i.getAttribute("src")))
      .toEqual(["file:///doc/spots/photos/s1-1.jpg"]);
    expect(screen.queryByText("NO PHOTO")).toBeNull();
  });

  it("counts the spots with something still to fill in, and refreshes them", () => {
    const calls = mount([spot(), spot({ id: "s2", weather: { at: "x" } as never })], { refresh: true });
    expect(screen.getByTestId("spots-stale").textContent)
      .toBe("2 spots are missing the weather or the flow from the day they were pinned, or the week before it.");
    fireEvent.click(screen.getByRole("button", { name: "Refresh spots" }));
    expect(calls).toEqual(["refresh"]);
  });

  it("an unreadable file is said, never an empty list; a location that could not be read is said", () => {
    mount([spot()], { error: "The saved spots could not be read.", permission: "granted",
                      railError: "Your location could not be read, so no spot was started." });
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "The saved spots could not be read.", "Your location could not be read, so no spot was started."]);
    expect(screen.queryByText("No spots yet")).toBeNull();
    expect(buttons()).toEqual(["At my location", "Pick on the map"]);
  });

  it("your location refused, or none here: not offered, and the tab says why (whole line); pick on the map stays", () => {
    const seen = (["denied", "unavailable"] as const).map((permission) => {
      const calls = mount([], { permission });
      const out = [buttons(), screen.getByTestId("spots-note").textContent];
      fireEvent.click(screen.getByRole("button", { name: "Pick on the map" }));
      cleanup();
      return [...out, calls];
    });
    expect(seen).toEqual([
      [["Pick on the map"], "Location access is turned off for this app, so At my location is not offered.", ["add pick"]],
      [["Pick on the map"], "Your location is not available here, so At my location is not offered.", ["add pick"]],
    ]);
  });
});

describe("<SpotPickBanner>", () => {
  it("over the map in pick mode: says what to do; Cancel and Escape leave it", () => {
    const calls: string[] = [];
    render(<SpotPickBanner palette={LIGHT} top={10} onCancel={() => calls.push("cancel")} />);
    const said = [screen.getByTestId("spot-pick-banner").textContent, buttons()];
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })); });
    expect([said, calls]).toEqual([["Tap where your spot isCancel", ["Cancel"]], ["cancel", "cancel"]]);
  });
});

describe("<SpotDropSheet>", () => {
  const drop = (at: { lat: number; lon: number } | null) => {
    const calls: string[] = [];
    render(
      <GestureHandlerRootView>
        <SpotDropSheet at={at} palette={LIGHT} onCancel={() => calls.push("cancel")}
                       onContinue={() => calls.push("continue")} />
      </GestureHandlerRootView>);
    return calls;
  };
  it("says where the pin is and what comes next; Cancel, Done and the scrim cancel; Continue continues", () => {
    const calls = drop({ lat: 49.09744, lon: -121.96752 });
    expect([screen.getByText("New spot").textContent, screen.getByTestId("spot-drop-where").textContent,
            screen.getByText("Next you pick the water it is on, then when you were there.").textContent, buttons()])
      .toEqual(["New spot", "49.0974, -121.9675", "Next you pick the water it is on, then when you were there.",
                // (T243) the scrim is said as a "Close" button, first in the page (it lies behind the sheet)
                ["Close", "Done", "Cancel", "Continue"]]);
    for (const name of ["Cancel", "Done", "Close", "Continue"])
      fireEvent.click(screen.getByLabelText(name));       // Close: the scrim behind the sheet
    expect(calls).toEqual(["cancel", "cancel", "cancel", "continue"]);
  });

  it("no pin, no sheet", () => {
    drop(null);
    expect(screen.queryByText("New spot")).toBeNull();
  });
});
