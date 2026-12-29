/**
 * (T1153, owner 2026-11-25: "the webapp should pop up that the user should download app when on mobile") THE WEB APP OFFERS
 * THE PHONE APP: who sees the card on the map, for how long "Not now" hides it, and its words. The store addresses and the
 * switch that says a store's page is public are `storeLinks.ts`'s: with no live page for the device there is no card.
 */
import { appStoreLink, playStoreLink } from "./storeLinks";
import { webPlatformLine } from "./webAgent";

export const APP_OFFER_WORDS = Object.freeze({
  title: "Get the phone app",
  body: "It works without signal, and it saves your spots.",
  later: "Not now",
  get: "Get the app",
});

/** "Not now" hides the card this long. */
export const APP_OFFER_HIDDEN_MS = 30 * 24 * 3600 * 1000;
/** The free height (px) over the map's credits the card needs: with less (a low window, an open key) it is not drawn. */
export const APP_OFFER_ROOM = 190;

/** Which store a phone's browser can install from; null on a desktop, a tablet, an app's own web view and a crawler. */
export function phoneStore(ua: string | null | undefined): "android" | "iphone" | null {
  if (!ua || webPlatformLine(ua, false) === "web (crawler)") return null;
  if (/\b(iPhone|iPod)\b/.test(ua)) return "iphone";
  return /\bAndroid\b/.test(ua) && /\bMobile\b/.test(ua) && !/; wv\)/.test(ua) ? "android" : null;
}

/** The store page to offer on this device now, or null: no card. `dismissed` is what `appOfferDismissed` wrote. */
export function appOfferLink({ ua, standalone, dismissed, now }: {
  ua: string | null | undefined;
  /** the page runs as an installed app, not in a browser */
  standalone: boolean;
  dismissed: string | null;
  /** ms */
  now: number;
}): string | null {
  if (standalone) return null;
  const at = dismissed ? Date.parse(dismissed) : NaN;
  // a time ahead of the clock (the clock was set back) hides nothing: it could hide the card for years
  if (at <= now && now - at < APP_OFFER_HIDDEN_MS) return null;
  const store = phoneStore(ua);
  return store === "android" ? playStoreLink() : store === "iphone" ? appStoreLink() : null;
}

/** What "Not now" keeps on the device: when it was pressed. */
export const appOfferDismissed = (now: number): string => new Date(now).toISOString();
