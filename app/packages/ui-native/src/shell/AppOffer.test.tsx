/** (T1153) The web map's "Get the phone app" card: a phone's browser only, its two buttons, and never over another surface. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { APP_OFFER_ROOM, PLAY_STORE_URL } from "@app/core";
import { creditsRowHeight } from "@app/map";
import { LIGHT, SPACE } from "../theme";
import { AppOffer } from "./AppOffer.web";
import { AppOffer as OnPhone } from "./AppOffer.native";

const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const on = (ua: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
const card = (covered = false, overCredits = APP_OFFER_ROOM) =>
  render(<AppOffer palette={LIGHT} room={{ creditsBottom: 90, overCredits }} covered={covered} />);
const shown = () => screen.queryByTestId("app-offer") !== null;

beforeEach(() => {   // a store of the test's own: a newer Node's global `localStorage` has no methods
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("an Android phone's browser: the words, over the credits row; Get the app opens Google Play", () => {
  on(ANDROID);
  const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true as never);
  card();
  expect(screen.getByRole("heading").textContent).toBe("Get the phone app");
  expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Not now", "Get the app"]);
  expect(getComputedStyle(screen.getByTestId("app-offer")).bottom).toBe(`${90 + creditsRowHeight() + SPACE.s2}px`);
  fireEvent.click(screen.getByText("Get the app"));
  expect(open.mock.calls).toEqual([[PLAY_STORE_URL]]);
  expect(shown()).toBe(false);
});

it("Not now hides it, on the next visit too, for 30 days", () => {
  on(ANDROID);
  card();
  fireEvent.click(screen.getByText("Not now"));
  expect(shown()).toBe(false);
  cleanup(); card();
  expect(shown()).toBe(false);
  cleanup();
  const later = Date.now() + 30 * 24 * 3600 * 1000 + 1000;
  vi.spyOn(Date, "now").mockReturnValue(later);
  card();
  expect(shown()).toBe(true);
});

it("not under a sheet, not without height for it, not on an iPhone while the App Store page is not public, not on a desktop", () => {
  const ua = on(ANDROID);
  card(true); expect(shown()).toBe(false); cleanup();
  card(false, APP_OFFER_ROOM - 1); expect(shown()).toBe(false); cleanup();
  ua.mockReturnValue(IPHONE); card(); expect(shown()).toBe(false); cleanup();
  ua.mockReturnValue("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36"); card(); expect(shown()).toBe(false);
});

it("not in a page opened from the home screen", () => {
  on(ANDROID);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(display-mode: standalone)" }));
  card();
  expect(shown()).toBe(false);
});

it("the phone app draws nothing", () => { expect(OnPhone()).toBeNull(); });
