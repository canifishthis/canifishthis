/**
 * (T1572, owner 2026-12-14: "it should mint a url that is able to show the spot info in web") THE `/spot/` PAGE'S SCRIPT: a
 * shared spot, drawn in the reader's browser from the link's fragment. Read-only: no list of spots, no saving, nothing sent
 * anywhere (the fragment never reaches a server, and this script makes no request). The spot is read by core's `parseSpotLink`,
 * the one reading the app's sheet uses; the fragment is UNTRUSTED, so every word is put on the page as TEXT (`textContent`,
 * never HTML) and a link that does not read shows `SPOT_LINK_WORDS.bad` and nothing else.
 *
 * "See this place on the map" opens the site's own map (the app's web build) framed on the place; "Get the app" is the app's
 * one block (`getAppBlock`), as the app's web build says it.
 *
 */
import { SPOT_LINK_WORDS as W, parseSpotLink, spotLinkDay, spotLinkPlace, spotLinkVisit, type SharedSpot } from "@app/core/spot-link";
import { STORE_BADGES, STORE_CONTACT, badgeDrawn, type BadgeStore, appStoreLink, playStoreLink } from "@app/core/store-links";
import { getAppBlock } from "@app/core/join-test";

type Kid = Node | string | null | undefined;
function h(doc: Document, tag: string, attrs: Readonly<Record<string, string>>, ...kids: Kid[]): HTMLElement {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) if (k !== null && k !== undefined) e.append(k);   // a string is appended as TEXT
  return e;
}

/** The map link: the site's web map framed on a box about 2 km across around the place (`/?fit=w,s,e,n`, 3 decimals). */
export function mapAddress(origin: string, s: Pick<SharedSpot, "lat" | "lon">): string {
  const r = (x: number, up: boolean, lim: number) => Math.max(-lim, Math.min(lim, (up ? Math.ceil : Math.floor)(x * 1e3) / 1e3));
  const d = 0.01;
  return `${origin}/?fit=${[r(s.lon - d, false, 180), r(s.lat - d, false, 90), r(s.lon + d, true, 180), r(s.lat + d, true, 90)].join(",")}`;
}

function facts(doc: Document, s: SharedSpot, cls: string): HTMLElement {
  const dl = h(doc, "dl", { class: cls });
  const row = (label: string, value: string, id: string) => { dl.append(h(doc, "dt", {}, label), h(doc, "dd", { id }, value)); };
  row(W.placeLabel, spotLinkPlace(s), "spot-place");
  if (s.parking) row(W.parkingLabel, spotLinkPlace(s.parking), "spot-parking");
  if (s.note !== "") row(W.noteLabel, s.note, "spot-note");
  const day = spotLinkDay(s.date);
  if (day !== "") row(W.dayLabel, day, "spot-day");
  return dl;
}

/** (T1633) a store's badge link: 64 px tall with its clear space, as the app draws it (ui-native `StoreBadge`) */
export function storeBadge(doc: Document, store: BadgeStore, url: string, alt: string): HTMLElement {
  const { width, height } = badgeDrawn(store);
  return h(doc, "a", { class: "play", href: url, id: store === "android" ? "spot-play" : "spot-app-store" },
           h(doc, "img", { src: STORE_BADGES[store].path, alt, width: String(width), height: String(height) }));
}

function getApp(doc: Document): HTMLElement {
  const b = getAppBlock(playStoreLink(), appStoreLink(), STORE_CONTACT, false);
  const box = h(doc, "section", { class: "card spot-app", id: "spot-get-app" }, h(doc, "h2", {}, W.getApp), h(doc, "p", {}, W.getAppLead));
  if (b.coming) box.append(h(doc, "p", { class: "small" }, b.coming));
  if (b.lead) box.append(h(doc, "p", { class: "small" }, b.lead));
  const opens = h(doc, "div", { class: "opens" });
  for (const slot of b.slots) {
    // (T1633) a public store is its own badge (its words are the picture's alt), in the button's place
    if (slot.kind === "store" && !slot.early) { opens.append(storeBadge(doc, slot.store, slot.url, slot.label)); continue; }
    const href = slot.kind === "store" ? slot.url : slot.ask.mailto;
    if (href) opens.append(h(doc, "a", { class: "app", href }, slot.label));
  }
  box.append(opens);
  return box;
}

/** The visits, read-only: the day, the stars, the clarity and the note of each (newest first). Nothing here saves anything. */
function visits(doc: Document, s: SharedSpot): HTMLElement | null {
  if (s.visits.length === 0) return null;
  const ul = h(doc, "ul", { class: "spot-visits", id: "spot-visits" });
  for (const v of [...s.visits].reverse()) ul.append(h(doc, "li", {}, spotLinkVisit(v, (n) => `${n}★`)));
  return h(doc, "div", { class: "card spot-card" }, h(doc, "h2", {}, W.visitsHeading(s.visits.length)), ul);
}

export function renderSpot(doc: Document, root: HTMLElement, hash: string, origin: string): void {
  root.replaceChildren();
  const r = parseSpotLink(hash);
  if (!r.ok) { root.append(h(doc, "h1", {}, W.pageTitle), h(doc, "p", { id: "spot-bad", role: "alert" }, W.bad), h(doc, "p", {}, h(doc, "a", { class: "app", href: `${origin}/` }, "Open the map"))); return; }
  const s = r.spot, name = s.name || W.noName;
  const map = h(doc, "a", { class: "app", href: mapAddress(origin, s), id: "spot-map" }, W.openMap);
  const f = facts(doc, s, "spot-facts");
  if (s.waterName) f.prepend(h(doc, "dt", {}, W.waterLabel), h(doc, "dd", { id: "spot-water" }, s.waterName));
  const v = visits(doc, s);
  root.append(h(doc, "p", { class: "small" }, W.pageTitle), h(doc, "div", { class: "card spot-card" }, h(doc, "h1", { id: "spot-name" }, name), f, map),
              ...(v ? [v] : []), getApp(doc), h(doc, "p", { class: "small", id: "spot-has-app" }, W.hasApp), h(doc, "p", { class: "small", id: "spot-private" }, W.privacy));
  doc.title = `${name} · ${W.pageTab}`;
}

/** Mount: read the address once and again when the fragment changes (a link opened in a tab already on the page). */
export function mountSpotPage(doc: Document, win: { location: { hash: string; origin: string }; addEventListener: (t: string, f: () => void) => void }): void {
  const root = doc.getElementById("spot");
  if (!root) return;
  const draw = () => renderSpot(doc, root, win.location.hash, win.location.origin);
  draw();
  win.addEventListener("hashchange", draw);
}
