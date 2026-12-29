/**
 * (T1926, bug r77-choices-1) "REPORT A PROBLEM" ON AN OPEN SPOT, AND ON A VISIT OF IT, OPENS THE FORM THERE: the spot screen is an early
 * return of the shell and did not draw the menu's pages, so the press showed nothing and the form came up after Back.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { Spot } from "@app/data/spots";
import { HOME, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
// the phone's spot screens, as `spotParts.native.ts` has them (the alias would pick the web's notice)
vi.mock("./spotParts", async () => ({
  SpotHost: (await import("./shell/SpotHost")).SpotHost, AddSpot: () => null, SpotsScreen: () => null, SpotLinkSheet: () => null, SPOTS_HERE: true }));
const { Shell } = await import("./Shell");
afterEach(cleanup);

const at = Date.UTC(2026, 10, 2, 15);
const SPOT = { id: "spot_ab12", createdAt: 1, updatedAt: 1, lat: 49.0974, lon: -121.9675, item: null, waterName: "Vedder River", title: "Tailout", about: "",
               folder: null, visits: [{ id: "v1", visitedAt: at, createdAt: at, notes: "note", photos: [], reading: null, weather: null, trace: null, panel: null,
                                        rating: null, clarity: null }] } as unknown as Spot;

describe("(T1926) Report a problem over a spot", () => {
  /** the sheets' opening and closing animations end (jsdom runs none) */
  const ended = () => act(async () => {
    for (const el of Array.from(document.body.querySelectorAll("*")))
      for (const t of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(t, { bubbles: true }));
  });
  it.each([["the spot", false], ["a visit of it", true]] as const)("opens the form over %s, about that spot; closed, the page is there again", async (_n, visit) => {
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SPOT]} onSaveSpot={async () => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, { type: "savedSpot", id: SPOT.id } as never)} />
      </GestureHandlerRootView>);
    await waitFor(() => screen.getByTestId("spot-title"), { timeout: 20_000 });
    if (visit) { fireEvent.click(screen.getByTestId("visit-card-v1")); await ended(); expect(screen.queryByTestId("spot-title")).toBeNull(); }
    fireEvent.click(screen.getByTestId("page-more"));
    await ended();
    fireEvent.click(screen.getByTestId("menu-report"));
    await waitFor(() => screen.getByTestId("report-what"));
    await ended();
    fireEvent.click(screen.getByText(/^Details sent with your report/));   // (T2144) folded under Send
    expect(screen.getByTestId("report-diag-where").textContent).toContain("Spot spot_ab12");
    fireEvent.keyUp(document, { key: "Escape" });
    await ended();
    await waitFor(() => expect(screen.queryByTestId("report-what")).toBeNull());
    screen.getByTestId("page-more");
  });
});
