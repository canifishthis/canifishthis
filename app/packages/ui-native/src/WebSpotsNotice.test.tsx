/** (T302) The web's Spots: a notice in the tab's place and the capture's, with a link to the app. The phone never loads it (`spotParts`). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { PLAY_STORE_URL, WEB_SPOTS_WORDS } from "@app/core";
import { WebSpotsNotice } from "./WebSpotsNotice";
import { AddSpot, SPOTS_HERE, SpotHost, SpotsScreen } from "./spotParts.web";
import { LIGHT } from "./theme";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("the web's spots notice (T302)", () => {
  it("says spots live in the phone app, don't show here yet, accounts are coming", () => {
    render(<WebSpotsNotice palette={LIGHT} />);
    for (const t of [WEB_SPOTS_WORDS.lead, ...WEB_SPOTS_WORDS.body]) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.queryByText(WEB_SPOTS_WORDS.back)).toBeNull();      // the tab: no way back needed
  });
  it("T901: neither store public: one plain 'coming soon' line, no disabled buttons, a join button per platform", async () => {
    const core = await import("@app/core");
    const sp = vi.spyOn(core, "playStoreLink").mockReturnValue(null);
    render(<WebSpotsNotice palette={LIGHT} contact="support@canifishthis.ca" />);
    expect(screen.getByTestId("web-spots-coming").textContent).toBe("Coming soon to Google Play and the App Store.");
    expect(screen.getByText(WEB_SPOTS_WORDS.join.lead)).toBeTruthy();
    expect(screen.queryByTestId("web-spots-play")).toBeNull();
    expect(screen.queryByLabelText(WEB_SPOTS_WORDS.appStoreButton)).toBeNull();
    for (const b of screen.getAllByRole("button")) expect(b.getAttribute("aria-disabled")).not.toBe("true");
    expect(PLAY_STORE_URL).toBe("https://play.google.com/store/apps/details?id=ca.canifishthis.app");
    sp.mockRestore();
  });
  it("T901: once each page is public (its flag), its button is the store link, in the join button's place", async () => {
    const core = await import("@app/core");
    const sp = vi.spyOn(core, "playStoreLink").mockReturnValue(core.PLAY_STORE_URL);
    const sa = vi.spyOn(core, "appStoreLink").mockReturnValue(core.APP_STORE_URL);
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    render(<WebSpotsNotice palette={LIGHT} contact="support@canifishthis.ca" />);
    expect(screen.queryByTestId("web-spots-coming")).toBeNull();
    expect(screen.queryByText(/Join the/)).toBeNull();
    // (T1633) Google Play is Google's badge: a link named with the badge's words
    expect(screen.getByTestId("web-spots-play").getAttribute("aria-label")).toBe("Get it on Google Play");
    expect(screen.getByTestId("web-spots-play").getAttribute("role")).toBe("link");
    fireEvent.click(screen.getByTestId("web-spots-play"));
    expect(open).toHaveBeenLastCalledWith(PLAY_STORE_URL);
    // (T1633) the App Store is Apple's badge the same way, first in the row (Apple's rule)
    expect(screen.getByTestId("web-spots-app-store").getAttribute("aria-label")).toBe("Download on the App Store");
    expect(screen.getAllByRole("link").map((e) => e.getAttribute("data-testid"))).toEqual(["web-spots-app-store", "web-spots-play"]);
    fireEvent.click(screen.getByTestId("web-spots-app-store"));
    expect(open).toHaveBeenLastCalledWith("https://apps.apple.com/app/id6835000455");
    sp.mockRestore(); sa.mockRestore();
  });
  it("T901: no contact address: the press opens Report with that subject; no address and no Report: no press at all", async () => {
    const core = await import("@app/core");
    const sp = vi.spyOn(core, "playStoreLink").mockReturnValue(null);
    const asks: string[] = [];
    render(<WebSpotsNotice palette={LIGHT} onReport={(t) => asks.push(t)} testflight={null} />);
    fireEvent.click(screen.getByText("Join the Android test"));
    fireEvent.click(screen.getByText("Join the iPhone test"));
    expect(asks[0]!.startsWith("Join the Android test")).toBe(true);
    expect(asks[1]!.startsWith("Join the iPhone test")).toBe(true);
    cleanup();
    render(<WebSpotsNotice palette={LIGHT} testflight={null} />);
    expect(screen.queryByText(/Join the/)).toBeNull();
    sp.mockRestore();
  });
  it("T901: one store live: only the other platform keeps its join button, and the line names only it", async () => {
    const core = await import("@app/core");
    const sp = vi.spyOn(core, "playStoreLink").mockReturnValue(core.PLAY_STORE_URL);
    render(<WebSpotsNotice palette={LIGHT} contact="support@canifishthis.ca" />);
    expect(screen.queryByText("Join the Android test")).toBeNull();
    expect(screen.getByText("Join the iPhone test")).toBeTruthy();
    expect(screen.getByTestId("web-spots-coming").textContent).toBe("Coming soon to the App Store.");
    sp.mockRestore();
  });
  it("where a spot was being added, a way back to the map", () => {
    let back = 0;
    render(<WebSpotsNotice palette={LIGHT} onDone={() => { back++; }} />);
    fireEvent.click(screen.getByText(WEB_SPOTS_WORDS.back));
    expect(back).toBe(1);
  });
  // the web parts take the phone's props but read only these (the rest is the phone's)
  const SpotsScreenAny = SpotsScreen as unknown as (p: Record<string, unknown>) => React.JSX.Element, AddSpotAny = AddSpot as unknown as (p: Record<string, unknown>) => React.JSX.Element,
        SpotHostAny = SpotHost as unknown as (p: Record<string, unknown>) => React.JSX.Element;
  it("the shipped web's spot parts (T1423): the Spots tab, the add press and a spot page all draw it, with the store buttons", () => {
    expect(SPOTS_HERE).toBe(false);
    const palette = LIGHT;
    for (const node of [
      <SpotsScreenAny palette={palette} contact="support@canifishthis.ca" />,
      <AddSpotAny palette={palette} onCancel={() => {}} contact="support@canifishthis.ca" />,
      <SpotHostAny palette={palette} nav={{ back: () => {} }} />,
    ]) {
      const { unmount } = render(node);
      expect(screen.getByTestId("web-spots-notice")).toBeTruthy();
      expect(screen.queryByTestId("spots-screen")).toBeNull();
      // the "Get the app" block, as today: the coming-soon line or the store / join buttons
      expect(screen.queryByTestId("web-spots-coming") ?? screen.queryByTestId("web-spots-play") ?? screen.queryByTestId("web-spots-app-store")).toBeTruthy();
      unmount();
    }
  });
});
