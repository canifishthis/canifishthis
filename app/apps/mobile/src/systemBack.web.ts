/**
 * The browser's back button, and a phone browser's own swipe-back, call the one back (G1): every back step the route
 * holds is a history entry, kept in step by `@app/ui` `historySync` — so the browser's back pops exactly one frame,
 * the ‹ button leaves no stranded entry, and back at the browse root is the browser's own (it leaves the app).
 */
import type { Camera } from "@app/map";
import type { ReleaseLoader } from "@app/data/release";
import type { RegsStore } from "@app/data/regs";
import { APP_NAME } from "@app/core";
import { addressKept, historySync, reportFailure, routeSearch, spotRoute, withSpot, waterFrame, waterPageAddress, type AddressState, type HistoryPort, type Route,
         type SystemBack } from "@app/ui";
import { linkSearch, placeReads } from "@app/ui/place";
import { slugKnown, slugOf } from "./waterSlugs";

/** The key this app's entries carry their back depth under, beside anything else a page keeps in `history.state`. */
const KEY = "canifishthis.back";

const port: HistoryPort = {
  index: () => {
    const s: unknown = window.history.state;
    const v = s && typeof s === "object" ? (s as Record<string, unknown>)[KEY] : undefined;
    return typeof v === "number" ? v : null;
  },
  push: (index) => { window.history.pushState({ [KEY]: index }, ""); },
  go: (delta) => { window.history.go(delta); },
  listen: (onPop) => {
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  },
};

export const systemBack: SystemBack = (back) => historySync(port, back);

/**
 * (T221, owner 2026-10-28) THE ADDRESS BAR FOLLOWS THE ROUTE: every move rewrites the CURRENT history entry's URL to the
 * water in front (`linkSearch`: `?regs=<item>&blk=&m=&view=`, T369 the part as a PLACE made from the release), so a
 * refresh reopens that water, part and view through the start link. It only REPLACES: the entries themselves are `systemBack`'s above (one per back step), so the back
 * button is unchanged; it lives here because this file is the one place the History API is touched (back-layers.test). The rewrite waits a microtask — until the same commit's history push has made the new
 * entry current — and runs again after the browser's own back / forward lands, so each entry carries its own place.
 */

let last: Route | null = null;
/** (T369 D10) the day and horizon on screen (`routeAddress`); null until the Shell says them (the start link's stand) */
let extra: AddressState | null = null;
/** (T1264) the browse map's camera at rest (`routeCamera`): in the address while the route is the browse map, out of it elsewhere */
let spot: Camera | null = null;
let listening = false;
/** (T369) How to open the release's reads a place is made from (`routeLinks`); null until the release is open. */
let opener: { open: () => Promise<RegsStore>; loader: ReleaseLoader } | null = null;
let storeP: Promise<RegsStore | null> | null = null;
/** The regs store is opened only when a water's place is first asked: a first paint on the map never reads `water`
 *  (the request walk, T129). A store that cannot open is reported, and the address keeps its plain links. */
function storeNow(): Promise<RegsStore | null> {
  if (opener === null) return Promise.resolve(null);
  if (storeP === null) {
    const mine: Promise<RegsStore | null> = opener.open().catch((e: unknown) => {
      reportFailure(e);
      if (storeP === mine) storeP = null;   // (T1703) a failed open is not kept: the next move asks again
      return null;
    });
    storeP = mine;
  }
  return storeP;
}

/**
 * (T1703) THE TAB'S TITLE FOLLOWS THE ROUTE: the page a search engine sent the reader to keeps the title it came with; another
 * water has its name, anything else the app's name. (It kept the first page's: a bookmark of the second water said the first.)
 */
const LANDED = { title: document.title, item: document.querySelector('meta[name="cift:item"]')?.getAttribute("content") ?? null };
function titled(item: string | null, name: string | null): void {
  const title = item !== null && item === LANDED.item ? LANDED.title : name !== null ? `${name} — ${APP_NAME}` : APP_NAME;
  if (document.title !== title) document.title = title;
}
/** (T1703) the water the title names, once its name is read */
let titledFor: string | null = null;
/** (T369) A part the release cannot put in the address is reported once a session, not on every move. */
let missingSaid = false;
const onMissing = (e: Error) => { if (!missingSaid) { missingSaid = true; reportFailure(e); } };

/**
 * (T369, owner 2026-11-03) NOTHING WAITS FOR THE PLACE: the address is written at once without it (`?regs=<water>&view=…`),
 * and the place is added once the page is drawn — `lines` is fetched then, behind the page's own files (an extra, net
 * `priorityOf`) — by rewriting the same entry again. Only OPENING a link that carries a place waits for `lines`.
 */
async function write(): Promise<void> {
  if (last === null) return;
  const asked = last;
  put(asked, routeSearch(asked, window.location.search, null, extra));
  const item = waterFrame(asked)?.item ?? null;
  // the name is the release's, read below: until then the title of a water already named stands
  if (item === null || item !== titledFor) { titled(item, null); titledFor = null; }
  if (opener === null || waterFrame(asked) === null) return;   // no water, no place to add
  await drawn();
  if (last !== asked) return;
  // (T737, 2026-11-15) an unnamed reach's place is read from `lines` (1.3 MB whole): fetched AHEAD, so it waits in the
  // web source's lane until the page's own files are in (measured on staging: asked 38 ms after the tap, it shared the
  // line with regs-sid and down, which the page waits for). A failure is not kept: `linkSearch` below opens the file
  // itself and reports what fails (`onMissing`).
  if (waterFrame(asked)?.item === null && opener.loader.manifest.files.lines)
    await opener.loader.prefetch("lines").catch(() => { /* linkSearch's own read says it */ });
  if (last !== asked) return;
  const loader = opener.loader, store = await storeNow();
  if (store === null || last !== asked) return;
  const ord = item === null || item === titledFor ? null : await store.itemOrd(item);
  const name = ord === null ? null : (await store.item(ord)).name;
  if (last !== asked) return;
  if (name !== null) { titled(item, name); titledFor = item; }
  const q = await linkSearch(placeReads(store, loader), asked, window.location.search, onMissing, extra);
  if (last === asked) put(asked, q);
}

/** After the next frame is painted: the page in front is drawn before its place is asked of the release. */
const drawn = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));

/**
 * (T269) THE ADDRESS OF A NAMED WATER IS ITS PAGE: `/water/<slug>` (what a search engine lists), with the route's other
 * keys (part, view) as a query; anything else — the map, an unnamed reach, a water whose slug is not known (yet) — is
 * `/` with the start link, as before. A slug still being fetched rewrites the address again when it lands.
 */
function put(asked: Route, q: string): void {
  const { pathname, search, hash } = window.location;
  const f = waterFrame(asked);
  const item = f?.item ?? null;
  const slug = item ? slugKnown(item) : null;
  // (T1264) the browse map's spot is in the address; a water, a gauge or an open spot has its own place (a water link wins)
  q = withSpot(q, spot && f === null && spotRoute(asked) ? { lat: spot.lat, lon: spot.lon, zoom: spot.zoom } : null);
  let path = "/", next = q;
  if (slug) {
    const addr = waterPageAddress(q, slug), at = addr.indexOf("?");
    path = at < 0 ? addr : addr.slice(0, at);
    next = at < 0 ? "" : addr.slice(at);
  } else if (item) {
    void slugOf(item).then((s) => { if (s && last === asked) void write(); });
  }
  if (next !== search || path !== pathname) window.history.replaceState(window.history.state, "", `${path}${next}${hash}`);
}

/** (T1264) The browse map's camera at rest: the address says it at once (a replace) when the route is the browse map. */
export function routeCamera(c: Camera): void {
  spot = c;
  if (last !== null) queueMicrotask(() => void write());
}

export function routeUrl(r: Route): void {
  last = r;
  if (!listening) {
    listening = true;
    window.addEventListener("popstate", () => { setTimeout(() => void write(), 0); });
  }
  queueMicrotask(() => void write());
}

/** (T369 D10) The day and the Conditions horizon, kept in the address beside the route. */
export function routeAddress(a: AddressState): void {
  extra = addressKept(a);   // (T582) the day, not the horizon: the phone keeps neither across a cold start
  if (last !== null) queueMicrotask(() => void write());
}

/** (T369) The release the address makes places from (its regs store, opened on first need, + loader: `lines`). */
export function routeLinks(open: (() => Promise<RegsStore>) | null, loader: ReleaseLoader | null): void {
  opener = open && loader ? { open, loader } : null;
  storeP = null;
  if (last !== null) queueMicrotask(() => void write());
}
