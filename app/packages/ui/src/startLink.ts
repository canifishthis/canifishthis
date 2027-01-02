/**
 * T41 — THE START LINK, ON THE WEB ONLY. `?regs=<item>&blk=<stream key>&m=<metres>&view=<view>&date=YYYY-MM-DD&tab=<tab>
 * &sheet=<key>&age=&res=&theme=&scroll=` opens the app straight on one water's Regulations page (or, T221 `view`, its
 * Conditions or Map) — the browser tools (`app/tools/regs-walk.mjs`) put every golden state on screen with it. The app
 * reads it ONCE, at start (`apps/mobile` `startLink.web.ts`; native has none — D1 keeps navigation in the Shell, no
 * route ever ships).
 *
 * (T369, owner 2026-11-03) A LINK ADDRESSES A PLACE, NOT A PART NUMBER: `blk` + `m` (place.ts), the FWA stream key and a
 * distance along it, resolved in the release the app holds (`@app/ui/place` `resolveStartLink`, web-only) to the water and part there — named or
 * not (an unnamed reach's link is `?blk=&m=` alone). A water of one part, a lake and a split lake's closure area need no
 * place: the item is the address (no older link form is read: owner 2026-11-03). (T1609) `part=<n>` is not an older form: the phone's app link has read it since T1034 and the review tool writes it, so the web reads it too (checked against the water's parts, `resolveStartLink`); the app itself still writes a place. `ix=` is the browser tools' key — a part index in the release the
 * tool was cut against (a test affordance; the app never writes it).
 *
 * It decides nothing: the water opens through `openWater` (the one way in), the day is the Shell's one day, the angler
 * the session's profile (D8), the sheet a `SheetKey` the page opens like any press would. A bad value throws, naming it,
 * so a typo in a test never opens some other page silently.
 */
import { HORIZONS, WATER_VIEWS, parseSheetKey, mapHorizon, type Horizon, type InfoSegment, type SheetKey, type Tab, type Who, bcNow, isIsoDay, isoDayNumber, loadOnceBy, reportFailure, reportOnce, shiftDay } from "@app/core";
import { isItemId, timedFetch, type ItemId, type StationId } from "@app/data";
import { openGauge, openWater } from "./openWater";
import type { StreamPlace } from "@app/data/regs/place";
import { regionOfTile } from "@app/data/release";
type Region = NonNullable<ReturnType<typeof regionOfTile>>;
import { mapDayOf } from "./regs";
import { HOME, reduce, waterFrame, type BrowseTab, type LatLon, type Route, type View } from "./route";

/** The query keys a route owns (`routeSearch` writes them; the rest — angler, theme — are left as they were). `show`
 *  is read once at start and gone at the first write; `ix` is read, never written. (T369, owner
 *  2026-11-04: the address holds what defines the view a reader would share or reload into) `here` / `tap` the tapped
 *  point, `browse` the tab, `spot` an open spot, `date` the chosen day when not today, `forecast` / `horizon` the Conditions
 *  forecast day, `facts` (T2211) the Facts map that is chosen or the Facts page that is open; transient UI (folds, scroll memory) is not in it. */
export const ROUTE_KEYS = ["regs", "blk", "m", "whole", "ix", "part", "view", "tab", "sheet", "scroll", "show", "fit",
                          "here", "tap", "browse", "spot", "date", "forecast", "horizon", "gauge", "facts"] as const;
const BROWSE_TABS: readonly BrowseTab[] = ["map", "conditions", "runs", "spots", "more"];
/** (T369 D11, T2090) `browse=<tab>`: the tab the map's address was copied on, read one way for the web and the phone's app link. Null: not named. */
export function linkTab(q: URLSearchParams, bad: LinkBad): BrowseTab | null {
  const s = q.get("browse");
  return s === null ? null : (BROWSE_TABS as readonly string[]).includes(s) ? (s as BrowseTab) : bad("browse", BROWSE_TABS.join("|"));
}

/** (T1010) A box on the map, [west, south, east, north] in degrees. */
export type FitBox = readonly [w: number, s: number, e: number, n: number];
/**
 * (T1010, owner 2026-11-22: "if i click open map it doesnt center on region 4") A BOX TO OPEN THE MAP ON: `?fit=w,s,e,n`, read
 * once at start like `show` and gone at the first route write. The site's region, topic and letter pages link with it, the box
 * worked out by the SEO build from the release (each region's waters, `tools/seo` `regionBox`), so the app holds no table of
 * region boxes and the same key frames any area a page names. Degrees to 3 places (about 100 m: a frame, not a place), rounded
 * outward so the box still holds what it was made around.
 */
export function fitQuery(b: FitBox): string {
  const out = (x: number, up: boolean) => String((up ? Math.ceil : Math.floor)(Math.round(x * 1e6) / 1e3) / 1e3);
  return `?fit=${[out(b[0], false), out(b[1], false), out(b[2], true), out(b[3], true)].join(",")}`;
}
/** (T1010, T605) `fit`'s value as a box, or why it is not one (west < east, south < north, on the globe): the one reading of
 *  the key, for the web's start link and the phone's app link (`appLink.ts`). */
export function fitOf(v: string): FitBox | string {
  const n = v.split(",");
  if (n.length !== 4 || n.some((x) => !/^-?\d+(\.\d+)?$/.test(x))) return "a w,s,e,n box in degrees";
  const [w, s, e, no] = n.map(Number) as [number, number, number, number];
  if (w < -180 || e > 180 || s < -90 || no > 90) return "a box on the globe (lon -180..180, lat -90..90)";
  if (!(w < e && s < no)) return "a box with west < east and south < north";
  return [w, s, e, no];
}

/** (T369) What the address keeps beside the route: the Shell's one day (null: today) and the Conditions horizon. */
export interface AddressState { day: Date | null; horizon: Horizon; facts?: FactsPlace }
/** (T2211) the Facts pages that have a page of their own behind their card (`WaterViews.tsx`) */
export const FACTS_TOPICS = ["runs", "stocked", "hatch"] as const;
/** the Facts page open on a water (null: an unnamed reach) */
export interface FactsTopicAt { readonly item: ItemId | null; readonly key: string }
/** (T2211) The Facts map that is chosen, and the Facts page that is open: a reload comes back to both. */
export interface FactsPlace { readonly map: InfoSegment; readonly topic: FactsTopicAt | null }
const FACTS_MAPS: readonly InfoSegment[] = ["stocked", "depth"];   // Runs is where it starts, and goes unsaid
/**
 * (T582, T580 F3) WHAT THE ADDRESS KEEPS: the regulations day (it is a plan, and a link carries it), and NOT the Conditions
 * horizon. The phone has no address, so a cold start there is on Now; the web used to restore the horizon from the address
 * and lead with another gauge for the same water. One rule for both: Conditions reopens on today unless a link carries a
 * day (`date`); a day inside the forecast window is then marked on its chart (`regsDayLink`). A SHARED link (`useShare`)
 * still names the horizon it was sent from, and both platforms read it alike (`parseStartLink`). The in-memory hold of a
 * recreated activity (`place.address`) keeps both, on both platforms.
 */
export const addressKept = (a: AddressState): AddressState => ({ day: a.day, horizon: 0, ...(a.facts ? { facts: a.facts } : {}) });
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** A point as the address writes it: 5 decimals (about a metre). */
const pt = (p: LatLon) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
const VIEWS: readonly View[] = WATER_VIEWS;   // (T1189) one list: the keys are the view keys, `info` included

/**
 * (T221, owner 2026-10-28; T369) THE ADDRESS OF WHAT IS ON SCREEN: the water in front as a start link (`?regs=<item>&blk=
 * &m=&view=&whole=1`), so a refresh opens the same water, part and view. `place`: the frame's place (`placeOf`, from the release;
 * null: none needed or none to be had). `current` is the page's query string now: its other keys (date, angler, theme)
 * are kept, the route's replaced. Browsing, or an unnamed reach with no place, says no water — a section id never leaves
 * the bundle (AGENTS 5). `several` (T1140): the water has several parts (`plainLandsOnMap`), so its Regulations always says
 * `view=regs`. Returns the new query string ("" or "?…").
 */
export function routeSearch(r: Route, current = "", place: StreamPlace | null = null,
                            extra: AddressState | null = null, now: Date = bcNow(), several = false,
                            /** (T1703) the part's own number, for a part with no line to name a place on */
                            part: number | null = null): string {
  const q = new URLSearchParams(current);
  // (T369) the day and horizon are the address's only when the Shell says them (`extra`); else as they were
  for (const k of ROUTE_KEYS) if (extra || (k !== "date" && k !== "forecast" && k !== "horizon")) q.delete(k);
  const f = waterFrame(r);
  // (T1683) a card opened at its gauge's own section (`openGaugeHome`: a tap AND a gauge): the gauge says where, so no place is
  // written. A reload and the phone app both find that stretch from it, also after a data update has cut the river anew
  const atGauge = !!f && f.item !== null && !!f.gauge && f.view === "conditions" && f.tapSid !== null;
  if (f && (f.item !== null || place)) {
    // (T1083) the start link reads the same kinds (`ITEM_ID_KINDS`): an id it would refuse is reported here, where it
    // is written, not only on the reload that lands on the bare map; once a run per id (the address is written on
    // every route change, twice when a place is added)
    if (f.item !== null && !isItemId(f.item))
      reportOnce(`address-item:${f.item}`, new Error(`address: regs=${f.item} is not an item id the start link reads (ITEM_ID_KINDS)`));
    if (f.item !== null) q.set("regs", f.item);
    if (place && !atGauge) { q.set("blk", String(place.blk)); q.set("m", String(place.m)); }
    // (T369 D5) a TAPPED frame says so, and where on the water the tap landed ("you are here")
    // (an unnamed reach is always a tap: only its point is said)
    // (T1703) a part named by its number opens as that part, with no tapped point; at a gauge (T1683) the gauge says where
    if (!atGauge) {
      if (part !== null && f.item !== null && !place) q.set("part", String(part));
      else if (f.tapSid !== null) { if (f.at) q.set("here", pt(f.at)); else if (f.item !== null) q.set("tap", "1"); }
    }
    // (T1140 review) the Regulations of a water of SEVERAL parts with no place says its view: a plain `?regs=` lands such a
    // water on its Map, so a reload or a share of this page would not come back to it
    if (f.view !== "regs" || (several && f.part === null && f.tapSid === null && !place)) q.set("view", f.view);
    // (T1683) the gauge its Conditions card opened on, so a reload shows that gauge and not the water's own first one
    if (f.item !== null && f.gauge && f.view === "conditions") q.set("gauge", f.gauge);
    // (T203, T369) the map framed on the whole water (a search Open's) — said, so a water named alone is its own part
    if (f.whole) q.set("whole", "1");
    const topic = extra?.facts?.topic;
    if (f.view === "info" && topic && topic.item === f.item && (FACTS_TOPICS as readonly string[]).includes(topic.key)) q.set("facts", topic.key);
  } else if (r.mode === "gauge") {
    // (T1194) a gauge's page: its station; Back from a reload lands on the Conditions map (`parseStartLink`)
    q.set("gauge", r.station);
  } else if (r.mode === "browse") {
    // (T369 D11) browsing: the tab (the Map tab unsaid) and an open spot
    if (r.tab !== HOME.tab) q.set("browse", r.tab);
    if (r.spot !== null) q.set("spot", r.spot);
    else if (r.tab === "runs" && extra?.facts && FACTS_MAPS.includes(extra.facts.map)) q.set("facts", extra.facts.map);
  }
  if (extra) {
    if (extra.day && ymd(extra.day) !== ymd(now)) q.set("date", ymd(extra.day));
    // (T2118) a forecast day by its DATE: "4 days from now" was another day for a friend who opened the link later
    if (extra.horizon === "change") q.set("horizon", extra.horizon);
    else if (extra.horizon !== 0) q.set("forecast", ymd(shiftDay(now, extra.horizon)));
  }
  // an item id's colon and a point's comma read as typed; a URL query allows both
  const out = q.toString().replace(/%3A/gi, ":").replace(/%2C/gi, ",");
  return out ? `?${out}` : "";
}

/** Where the Regulations page starts: the tab scrolled to, the sheet open over it, and/or a scroll offset (px). */
export interface RegsStart { tab: Tab; sheet: SheetKey | null; scroll: number }

/**
 * (T256, T345) WHETHER THE MAP'S STATUS WAITS FOR THE PAGE: a start on a water's REGULATIONS page draws the page first
 * and asks the map's status (paint) after the page has applied its start. Only while that page is in front: a start
 * link to the water's Map or Conditions view (`?regs=…&view=map`, a reload of either) has no page to wait for — the
 * page never mounts, its start is never applied, and the held status left the water's map uncoloured (every river
 * "Base rules" blue after a reload of the Coquitlam's Map view, owner 2026-11-03).
 */
export function holdsMapStatus(r: Route, start: RegsStart | null): boolean {
  return start !== null && waterFrame(r)?.view === "regs";
}

/**
 * (T1038) THE START A WATER'S PAGE IS HANDED: a phone link's start is for the water it names (`forItem`), so a page of
 * another water on screen while the link's water opens never takes it; the web's start (`forItem` null) is the first
 * water's page's, as before.
 */
export function startForFrame(start: RegsStart | null, forItem: ItemId | null, frameItem: ItemId | null): RegsStart | null {
  return start !== null && (forItem === null || forItem === frameItem) ? start : null;
}

/**
 * (T1049 review) A page says its start is SPENT (landed, ended by the reader, or torn down unfinished: the page left for
 * another water, the app closed it): the host's start after that. Only the start the page was handed is cleared — a newer
 * one (a link that came while the old one was ending) is kept for its page. A start is used once, by the page it was for.
 */
export function startSpent(held: RegsStart | null, spent: RegsStart): RegsStart | null {
  return held === spent ? null : held;
}

export interface StartLink {
  route: Route;
  /** the Shell's one day (null = today) */
  day: Date | null;
  /** (T1049) null: none — a link to a water's Map or Conditions carries no page start (it would wait for the next
   *  Regulations page and land there, unasked); its tab / sheet / scroll are said in `dropped` */
  regs: RegsStart | null;
  /** (T1049) what the link named that it does not open (`reportDropped` says each); absent: nothing */
  dropped?: readonly string[];
  /** the angler, or null: the session's default stands */
  who: Who | null;
  theme: "light" | "dark" | null;
  /**
   * (T369) The link's place, still to be resolved in the release (`resolveStartLink`); null: none (`route` is final).
   * While it is set, `route` is the link's water whole (or the map, for a place alone) — what opens if it is not found.
   */
  place: LinkPlace | null;
  /** (T369) What the start must SAY: a place this release does not hold. Null: nothing. */
  notice: StartNotice | null;
  /** (T369 D10) the Conditions forecast horizon the link was on; null: Now. */
  horizon?: Horizon | null;
  /** (T2211) the Facts map or the Facts page the address was on. Absent: none named. */
  facts?: FactsPlace;
  /** (T369 D5) the link was a TAPPED frame's: where on the water ("you are here"; null: a tap with no point). Resolved
   *  with the place (`resolveStartLink`) into the frame's tap. Absent: not a tap. */
  tap?: { at: LatLon | null } | null;
  /**
   * (T269, owner 2026-10-29) THE MAP COMES BACK AT THIS WATER: a page that started on a named water (a `/water/<slug>`
   * page, `?regs=`) — or `?show=<item>`, the map at a water, the link a water page's ‹ and × are before the app runs —
   * returns to the map framed on that water (nothing lit: as closing a tapped water leaves it), never to wherever the map
   * last was. Null: none.
   */
  arrive: ItemId | null;
  /** (T1010) `?fit=w,s,e,n`: the map opens framed on this box (nothing lit). Absent: none. Never beside a water (`regs`, `show`). */
  fit?: FitBox;
  /**
   * (T1140, owner 2026-12-16 "B: first part + list") A PLAIN link to a water: no view, part, place, tap or page start
   * (`NOT_PLAIN_KEYS`). A water of several parts then lands on its Map, the list of parts open (`resolveStartLink`). Absent: not plain.
   */
  plain?: true;
}

/**
 * (T269) A WATER'S ADDRESS: a named water has a page at `/water/<slug>` (the SEO build's committed slug map); the app
 * reads the slug of the water in front from `/water-slugs/<shard>.json`, one of `SLUG_SHARDS` files the build writes,
 * the shard picked by this hash of the item id (FNV-1a), so the app never loads the whole map.
 */
export const SLUG_SHARDS = 64;
export function slugShard(item: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < item.length; i++) { h ^= item.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h % SLUG_SHARDS;
}
export const slugShardPath = (item: string): string => `/water-slugs/${slugShard(item)}.json`;
/** The path of the water page `/water/<slug>`; a water's start link otherwise. */
export const WATER_PATH = /^\/water\/([a-z0-9-]+)\/?$/;

/**
 * (T624) A WATER PAGE'S ADDRESS from a start link's query: `/water/<slug>` with the route's other keys (part, view, day,
 * horizon) as its query. `regs` is dropped (the page names its water itself). The ONE function the web's address bar
 * and the Share link both call, so a link and the bar never disagree.
 */
export function waterPageAddress(query: string, slug: string): string {
  const p = new URLSearchParams(query);
  p.delete("regs");
  const rest = p.toString().replace(/%3A/gi, ":").replace(/%2C/gi, ",");
  return `/water/${slug}${rest ? `?${rest}` : ""}`;
}

/** (T1925) How long the site has to answer a small ask about a link (which water a page names, a water's slug). */
export const LINK_ASK_MS = 10_000;

/** (T1925) The site has no slug list to read: no such file (404), or a page in its place (a development server, a Wi-Fi's log-in page). */
class NoSlugList extends Error {
  constructor(message: string, readonly none: boolean) { super(message); }
}

/** Reads a water's slug. (T1925) null: the list was read and the water has no page; undefined: the site did not say. */
export interface SlugReader {
  /** a slug already known, synchronously */
  known(item: string): string | null;
  /** record what a page itself said */
  seen(item: string, slug: string): void;
  of(item: string): Promise<string | null | undefined>;
}

/**
 * (T624) THE SLUG READER, once for the web and the phone: the shard of the SEO build's slug map that holds the water
 * (`slugShardPath`), fetched from `origin` ("" on the web: its own site; the production site on the phone) and kept. A
 * site with no shards (a 404: kept, it stays so), a page served in their place, an error answer, no answer in `LINK_ASK_MS` or a fetch that
 * fails answers undefined. (T1925) None of these says that the water has no page, and only the 404 is kept: the next ask reads again.
 */
export function slugReader(origin: string, fetcher: (url: string) => Promise<Response> = timedFetch((u, i) => fetch(u, i), LINK_ASK_MS)): SlugReader {
  const shards = loadOnceBy<string, Readonly<Record<string, string>>>({
    keep: (e) => e instanceof NoSlugList && e.none,
    failed: (_, e) => { if (!(e instanceof NoSlugList)) reportFailure(e); } });
  const known = new Map<string, string>();
  const read = async (path: string): Promise<Readonly<Record<string, string>>> => {
    const r = await fetcher(origin + path);
    if (r.status === 404) throw new NoSlugList(`${path}: this site has no slug list`, true);
    if (!r.ok) throw new Error(`slug list: ${origin}${path} answered ${r.status}`);
    // (T716) a site that answers every path with its page (200, text/html) has no shards either; a body that claims JSON and is
    // not one is still a failure, reported
    if (/^text\/html\b/i.test(r.headers.get("content-type") ?? "")) throw new NoSlugList(`${path}: a page, not a slug list`, false);
    return await r.json() as Record<string, string>;
  };
  return {
    known: (item) => known.get(item) ?? null,
    seen: (item, slug) => { known.set(item, slug); },
    of(item) {
      const hit = known.get(item);
      if (hit) return Promise.resolve(hit);
      const path = slugShardPath(item);
      return shards.get(path, () => read(path)).then((m) => {
        const slug = m[item] ?? null;
        if (slug) known.set(item, slug);
        return slug;
      }, () => undefined);      // said and reported by `shards` above
    },
  };
}

/**
 * (T304) THE REGION A WATER'S PAGE NAMES (`<meta name="cift:region">`, written by the SEO build beside `cift:item`): the
 * bundle region the landing is focused on, so it reads that region's answer slices. Throws, naming what it got, when the
 * page names none or not a region: the build always writes one, so that is a stale or broken page — the start then reads
 * the whole files as before (the same answer, more bytes) and the failure is reported (`startLink.web.ts`).
 */
export function pageRegion(content: string | null | undefined): Region {
  if (content === null || content === undefined)
    throw new Error("start link: this water's page names no region (no <meta name=\"cift:region\">)");
  const r = regionOfTile(content);
  if (!r || r !== content) throw new Error(`start link: this water's page names region "${content}", not a region`);
  return r;
}

/** (T369) Why a start opened less than its link named — said on screen, never a silent guess. */
/** (T369) Whether a start link waits for the release before it opens (a place to resolve, or a water to read the parts of). */
export const startNeedsRelease = (l: StartLink | null): boolean => !!l && (l.place !== null || l.route.mode === "water");

/** (T369) A link's place and the view it asked for (a place-only link's route is the map until resolved). */
export interface LinkPlace extends StreamPlace { readonly view: View }
export type StartNotice = "place-gone" | "place-unread" | "day-past" | "day-outside";
export const START_NOTICE_WORDS: Readonly<Record<StartNotice, string>> = {
  "place-gone": "The place this link names is not on this version of the map, so the whole water is shown.",
  // (T369 D9) the place could not be READ (offline, a failed fetch): not the same claim as "not on this map"
  // (T620 G12) a kept or shared day that has gone by: the web address keeps the day, the phone never did; a past day opens as today
  "day-past": "The day this link names has passed, so today is shown.",
  // (T1674) a day after the regulations end: they do not answer for it, so it is never shown as if they did
  "day-outside": "The regulations here do not cover the day this link names, so today is shown.",
  "place-unread": "The place this link names could not be loaded (no connection?), so the whole water is shown. Reload to try again.",
};
/** (T369) The same, for a link to an unnamed reach (no water to show whole). */
export const START_NOTICE_REACH_GONE = "The place this link names is not on this version of the map.";
export const START_NOTICE_UNREAD_REACH = "The place this link names could not be loaded (no connection?). Reload to try again.";
/** What a link whose place did not open says: `named`, its water is shown whole; else an unnamed reach, nothing to show. */
export const placeMissLine = (notice: "place-gone" | "place-unread", named: boolean): string =>
  named ? START_NOTICE_WORDS[notice] : notice === "place-gone" ? START_NOTICE_REACH_GONE : START_NOTICE_UNREAD_REACH;
/** (T369) The line a start says, or null. */
export function startNoticeLine(l: Pick<StartLink, "notice" | "route"> | null): string | null {
  if (!l?.notice) return null;
  if (l.notice === "day-past" || l.notice === "day-outside") return START_NOTICE_WORDS[l.notice];
  return placeMissLine(l.notice, waterFrame(l.route) !== null);
}

const TABS: readonly Tab[] = ["keep", "gear", "methods", "licence"];
const AGES = ["adult", "u16"] as const;
const RESIDENCIES = ["resident", "non_resident", "non_resident_alien"] as const;

/**
 * (T1049) A PAGE START IS THE REGULATIONS PAGE'S, on the web and the phone alike: a link to a water's Map or Conditions
 * keeps none (it would wait for the next Regulations page and land there, unasked), and its tab / sheet / scroll are said.
 */
export function pageStartOn(view: View, regs: RegsStart, has: (k: string) => boolean, who: string): { regs: RegsStart | null; dropped: string[] } {
  if (view === "regs") return { regs, dropped: [] };
  return { regs: null, dropped: (["tab", "sheet", "scroll"] as const).filter(has).map((k) => `${who}: ${k}= does nothing on view=${view}: dropped`) };
}

/** (T1049) Says what a start link dropped (`dropped`), each once — never dropped without a word. */
export function reportDropped(l: Pick<StartLink, "dropped"> | null): void {
  for (const d of l?.dropped ?? []) reportFailure(new Error(d));
}

/** A link key's value read, or a throw naming the key, its value and what it should be. */
export type LinkBad = (k: string, what: string) => never;
/**
 * (T1038) THE LINK'S DAY AND HORIZON, READ ONE WAY for the web's start link and the phone's app link (`appLink.ts`): `date`
 * (null: today; a day gone by opens as today, `past`, and the start says so) and the Conditions horizon (null: Now): `forecast`, the day
 * itself (T2118; one gone by opens on Now, `past` too), or `horizon`, days from now, of an older link and of Change.
 */
export function linkDay(q: URLSearchParams, bad: LinkBad, now: Date = bcNow()): { day: Date | null; past: boolean; horizon: Horizon | null } {
  const dateS = q.get("date");
  let day: Date | null = null;
  let past = false;
  if (dateS !== null) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateS);
    const [y, mo, d] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
    const at = new Date(y, mo - 1, d, 12);
    if (!m || at.getMonth() !== mo - 1 || at.getDate() !== d) bad("date", "a YYYY-MM-DD day");
    day = mapDayOf({ month: mo, day: d }, y, now);
    // (T620 G12) a day already gone by opens as today, and the start says so
    if (day !== null && at < new Date(now.getFullYear(), now.getMonth(), now.getDate())) { day = null; past = true; }
  }
  const horizonS = q.get("horizon"), forecastS = q.get("forecast");
  let ahead: number | null = null;
  if (forecastS !== null) {
    if (!isIsoDay(forecastS)) bad("forecast", "a YYYY-MM-DD day");
    ahead = isoDayNumber(forecastS) - isoDayNumber(ymd(now));
    // said only where no other day is shown: "today is shown" would be false over the rules of a `date` to come
    if (ahead < 0) { ahead = null; past ||= day === null; }
  }
  const named: Horizon | null = forecastS !== null ? HORIZONS.find((h) => h === ahead) ?? null : horizonS === null ? null
    : HORIZONS.find((h) => String(h) === horizonS) ?? bad("horizon", HORIZONS.join("|"));
  // (T1189, T1284, DELIBERATE) the Conditions map asks for Now .. +7 and Change (the foot's cells), so a link that names a later
  // day (+8..+10) is still a good link, and opens on Now: the one horizon state never holds a day with no control
  const horizon = named === null ? null : mapHorizon(named) === named ? named : null;
  return { day, past, horizon };
}
/**
 * (T1038) WHERE A WATER'S LINK PUTS ITS REGULATIONS PAGE AND WHO IS FISHING, read one way for the web and the phone: `tab`
 * (Keep), `sheet`, `scroll` (0), and `age` / `res` (null: neither, the session's angler stands).
 */
export function linkPage(q: URLSearchParams, bad: LinkBad): { regs: RegsStart; who: Who | null } {
  const tabS = q.get("tab") ?? "keep";
  const tab = (TABS as readonly string[]).includes(tabS) ? (tabS as Tab) : bad("tab", "a tab");
  const sheetS = q.get("sheet");
  const sheet = sheetS === null ? null : parseSheetKey(sheetS) ?? bad("sheet", "a sheet key");
  const scrollS = q.get("scroll");
  const scroll = scrollS === null ? 0 : /^\d+$/.test(scrollS) ? Number(scrollS) : bad("scroll", "a scroll offset");

  const age = q.get("age"), res = q.get("res");
  if (age !== null && !(AGES as readonly string[]).includes(age)) bad("age", AGES.join("|"));
  if (res !== null && !(RESIDENCIES as readonly string[]).includes(res)) bad("res", RESIDENCIES.join("|"));
  const who: Who | null = age === null && res === null ? null
    : { age: (age ?? "adult") as Who["age"], residency: (res ?? "resident") as Who["residency"] };
  return { regs: { tab, sheet, scroll }, who };
}
/**
 * (T1516) THE GAUGE A WATER'S CONDITIONS LINK NAMES, read one way for the web's start link and the phone's app link: `gauge=<station>`
 * on `view=conditions` is the gauge the card's picker opens on (the gauge page's "Open … in the web app"). On a link with no water, or on
 * another view or a place with no water named, a gauge is two places at once and is refused by name (never one dropped without a word). Null: none.
 */
export function linkGauge(q: URLSearchParams, view: View, place: boolean, bad: LinkBad): StationId | null {
  const s = q.get("gauge");
  if (s === null) return null;
  if (!/^[0-9A-Za-z]{3,12}$/.test(s)) bad("gauge", "a station id");
  if (view !== "conditions" || place) bad("gauge", "a station beside a water (regs= or a place) unless it is the Conditions view");
  return s as StationId;
}
/** (T203, T1038) `whole=1`: the water's Map framed on the whole water — on the Map view with no part named, else not. */
export const linkWhole = (q: URLSearchParams, view: View, part: number | null): boolean =>
  view === "map" && part === null && q.get("whole") === "1";

/** The link in a page's query string (`location.search`), or null when it names no water. Throws on a bad value. */
/** (T1140) The keys that say which view, part, place or page start a water's link opens: a link with none of them is PLAIN. */
export const NOT_PLAIN_KEYS = ["view", "ix", "part", "whole", "here", "tap", "tab", "sheet", "scroll", "gauge"] as const;

export function parseStartLink(search: string, now: Date = bcNow()): StartLink | null {
  const q = new URLSearchParams(search);
  const item = q.get("regs");
  const bad = (k: string, what: string): never => { throw new Error(`start link: ${k}=${q.get(k)} is not ${what}`); };
  // (T369) the place: both keys or neither
  const blkS = q.get("blk"), mS = q.get("m");
  if ((blkS === null) !== (mS === null)) bad(blkS === null ? "m" : "blk", `a place without ${blkS === null ? "blk" : "m"}`);
  const where: StreamPlace | null = blkS === null ? null
    : { blk: /^-?\d+$/.test(blkS) ? Number(blkS) : bad("blk", "a stream key"),
        m: /^\d+$/.test(mS!) ? Number(mS) : bad("m", "a distance in metres") };
  const { day, past, horizon } = linkDay(q, bad, now);
  if (item === null && where === null) {
    // (T269) `?show=<item>`: the map, framed on that water (nothing lit)
    const show = q.get("show");
    // (T1194) `?gauge=<station>`: that gauge's page, over the Conditions map (the tap's own route). A station the release does
    // not hold is the page's own shown error, not a refusal here: the link is well formed, the release is what is asked
    const gaugeS = q.get("gauge");
    if (gaugeS !== null && !/^[0-9A-Za-z]{3,12}$/.test(gaugeS)) bad("gauge", "a station id");
    // (T369 D11) a browse address: the tab and an open spot
    const named = linkTab(q, bad), tab = named ?? HOME.tab, spot = q.get("spot");
    // (T1010) `?fit=w,s,e,n`: the map framed on a box (a region page's "Open the map")
    const fitS = q.get("fit");
    const fit = fitS === null ? null : typeof fitOf(fitS) === "string" ? bad("fit", fitOf(fitS) as string) : (fitOf(fitS) as FitBox);
    if (show === null && fit === null && gaugeS === null && named === null && spot === null && day === null && !past && horizon === null) return null;
    if (gaugeS !== null && (show !== null || fit !== null || spot !== null || named !== null))
      bad("gauge", "a station beside show=, fit=, spot= or browse= (a link opens one place)");
    if (show !== null && !isItemId(show)) bad("show", "an item id");
    const factsS = q.get("facts");
    if (factsS !== null && !(tab === "runs" && (FACTS_MAPS as readonly string[]).includes(factsS))) bad("facts", `${FACTS_MAPS.join("|")} beside browse=runs`);
    if (show !== null && fit !== null) bad("fit", "a box beside show= (a link frames one or the other)");
    const browse = reduce(HOME, { type: "tab", tab });
    const route = gaugeS !== null ? reduce(reduce(HOME, { type: "tab", tab: "conditions" }), openGauge(gaugeS as StationId))
      : spot !== null ? reduce(browse, { type: "openSpot", id: spot }) : browse;
    return { route, day, regs: { tab: "keep", sheet: null, scroll: 0 }, who: null, theme: null,
             arrive: show as ItemId | null, place: null, notice: past ? "day-past" : null, horizon, ...(fit ? { fit } : {}),
             ...(factsS !== null ? { facts: { map: factsS as InfoSegment, topic: null } } : {}) };
  }
  if (item !== null && !isItemId(item)) bad("regs", "an item id");
  // (T1010) a water's link opens on the water: a box beside it would be two places at once
  if (q.has("fit")) bad("fit", "a box beside a water (regs= or a place)");

  const index = (k: string, what: string): number | null => {
    const v = q.get(k);
    return v === null ? null : /^\d+$/.test(v) ? Number(v) : bad(k, what);
  };
  // `ix=`: the browser tools' own part index
  const ix = index("ix", "a part index");
  // (T1609) `part=<n>`: the part a link names, read as the phone's app link reads it (`appLink.ts`, T1034): 0-based, checked
  // against the water's parts when the release is held (`resolveStartLink`). `ix=` is the same index (the browser tools' key)
  const partKey = index("part", "a part index");
  if (partKey !== null && where !== null) bad("part", "a part beside a place (blk, m): a link names one or the other");
  if (partKey !== null && ix !== null && partKey !== ix) bad("part", "the same part as ix= (a link names one part)");
  const part = where === null ? partKey ?? ix : null;

  const { regs, who } = linkPage(q, bad);

  const viewS = q.get("view");
  const view = viewS === null ? "regs" : (VIEWS as readonly string[]).includes(viewS) ? (viewS as View) : bad("view", VIEWS.join("|"));

  const themeS = q.get("theme");
  const theme = themeS === null ? null : themeS === "light" || themeS === "dark" ? themeS : bad("theme", "light|dark");

  // (T1516) a water's Conditions link may name the gauge its card opens on; beside any other view, or a place with no water, it is two places at once.
  // (T1683) Beside a water's place it is the address the app itself writes (`routeSearch`)
  const gauge = linkGauge(q, view, item === null, bad);
  const place: LinkPlace | null = where && { ...where, view };
  // the whole water: asked (`whole=1`)
  const whole = linkWhole(q, view, part);
  const route = item === null ? HOME : reduce(HOME, openWater({ item: item as ItemId, part, view, whole, ...(gauge ? { gauge } : {}) }));
  // (T369 D5) a tapped frame's address: the tap's point, or a tap with none
  const hereS = q.get("here");
  const hm = hereS === null ? null : /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(hereS);
  if (hereS !== null && !hm) bad("here", "a lat,lon point");
  const tap = hm ? { at: { lat: Number(hm[1]), lon: Number(hm[2]) } } : q.get("tap") === "1" ? { at: null } : null;
  // (T1049) a page start is the Regulations page's: on another view it is dropped, and said
  const start = pageStartOn(view, regs, (k) => q.has(k), "start link");
  // (T1140) a PLAIN link names the water alone: nothing in it says which view, part or place of the page to open
  const plain = item !== null && where === null && !NOT_PLAIN_KEYS.some((k) => q.has(k));
  const factsS = q.get("facts");
  if (factsS !== null && !(view === "info" && (FACTS_TOPICS as readonly string[]).includes(factsS))) bad("facts", `${FACTS_TOPICS.join("|")} beside view=info`);
  const link: StartLink = { route, day, regs: start.regs, who, theme, arrive: item as ItemId | null, place,
                            notice: past ? "day-past" : null, horizon, tap, ...(start.dropped.length ? { dropped: start.dropped } : {}),
                            ...(plain ? { plain: true as const } : {}),
                            ...(factsS !== null ? { facts: { map: "runs" as const, topic: { item: item as ItemId | null, key: factsS } } } : {}) };
  return link;
}
