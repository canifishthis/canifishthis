import { afterEach, describe, expect, it, vi } from "vitest";
import * as links from "./storeLinks";
import { APP_OFFER_HIDDEN_MS, APP_OFFER_WORDS, appOfferDismissed, appOfferLink, phoneStore } from "./appOffer";

const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const NOW = Date.parse("2026-12-29T20:00:00Z");
const at = (o: Partial<Parameters<typeof appOfferLink>[0]> = {}) => appOfferLink({ ua: ANDROID, standalone: false, dismissed: null, now: NOW, ...o });

afterEach(() => { vi.restoreAllMocks(); });

describe("T1153 the web app offers the phone app", () => {
  it("the words, whole", () => {
    expect(APP_OFFER_WORDS).toEqual({ title: "Get the phone app", body: "It works without signal, and it saves your spots.",
                                      later: "Not now", get: "Get the app" });
  });
  it("a phone's browser only", () => {
    expect([ANDROID, IPHONE].map(phoneStore)).toEqual(["android", "iphone"]);
    for (const ua of [null, "", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.1 Safari/605.1.15", "Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36",
      ANDROID.replace(" Mobile", ""), ANDROID.replace("K)", "Pixel 8; wv)"), `${ANDROID} (compatible; Googlebot/2.1)`]) expect(phoneStore(ua)).toBeNull();
  });
  it("each device gets its own store, and none while that store's page is not public", () => {
    const play = vi.spyOn(links, "playStoreLink").mockReturnValue(links.PLAY_STORE_URL), apple = vi.spyOn(links, "appStoreLink").mockReturnValue(links.APP_STORE_URL);
    expect([at(), at({ ua: IPHONE })]).toEqual([links.PLAY_STORE_URL, links.APP_STORE_URL]);
    play.mockReturnValue(null); apple.mockReturnValue(null);
    expect([at(), at({ ua: IPHONE })]).toEqual([null, null]);
  });
  it("never in an installed page", () => { expect(at({ standalone: true })).toBeNull(); });
  it("Not now hides it for 30 days; an unreadable time or one ahead of the clock hides nothing", () => {
    expect(APP_OFFER_HIDDEN_MS).toBe(2_592_000_000);
    const dismissed = appOfferDismissed(NOW);
    expect(at({ dismissed })).toBeNull();
    expect(at({ dismissed, now: NOW + APP_OFFER_HIDDEN_MS - 1 })).toBeNull();
    for (const o of [{ dismissed, now: NOW + APP_OFFER_HIDDEN_MS }, { dismissed: "x" }, { dismissed, now: NOW - 1 }]) expect(at(o)).toBe(links.PLAY_STORE_URL);
  });
});
