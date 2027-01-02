/**
 * (T625) A SHARED LINK OPENED BY THE INSTALLED PHONE APP. Android hands the app the https address that was tapped (the
 * intent filter in `apps/mobile/app.json`, verified against `/.well-known/assetlinks.json`). This file reads it, so the
 * phone opens the same water the browser would — and it asks the SAME authority the web's start link does: a water page
 * names its water in `<meta name="cift:item">` (`startLink.web.ts`), so the phone reads that page for the slug's item
 * instead of keeping a second slug table (AGENTS rule 5: a link carries `item_id` or a durable place, never a section id).
 *
 * Read here: `/water/<slug>[?view=]` and the start link `/?regs=<item>[&view=][&part=][&theme=]`, on `APP_LINK_HOSTS`.
 * (T1038) and the web start link's `date`, `horizon`, `tab`, `sheet`, `scroll`, `age`, `res` and `whole`, read by the SAME
 * readers `parseStartLink` uses (`linkDay`, `linkPage`, `linkWhole`), so a link lands on the phone where it lands on the web. A bare `/` just opens
 * the app. (T605, T1010) `/?fit=w,s,e,n` — a region page's "Open the map" — opens the map framed on that box (the intent
 * filter takes `/`, so the phone gets it; it was refused as unread and reported before), read by the web's own `fitOf`. (T1837) So does
 * `/?lat=&lon=&z=`, the map's place that the website keeps in its address bar (`mapSpot.ts`), framed as the box around it,
 * (T2090) and its `browse`, the tab it was copied on. (T1698) A place, `blk`+`m` (what the
 * app's own Share writes for a part of a river, and an unnamed reach's whole address), opens the part that holds it in the
 * release the phone has (`openWater.ts` `place`, the web start link's lookup). One of the site's own keys the phone does not
 * read (`show`, `spot`…) throws, naming it, and the caller reports it — it never opens some other page silently. A key
 * that is not the site's (`fbclid`, `utm_source`: added by the app the link was shared in) says nothing about the page and is
 * passed over, as the web does.
 */
import { APP_LINK_HOSTS, WATER_VIEWS, bcNow, parseSpotLink, reportFailure, type Horizon, type SharedSpot, type Who } from "@app/core";
import { isItemId, timedFetch, type ItemId, type StationId } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import { boxOfSpot, parseMapSpot, SPOT_KEYS } from "./mapSpot";
import type { BrowseTab, View } from "./route";
import { LINK_ASK_MS, fitOf, linkDay, linkGauge, linkPage, linkTab, linkWhole, pageStartOn, NOT_PLAIN_KEYS, ROUTE_KEYS, type FitBox, type LinkBad, type RegsStart } from "./startLink";

const VIEWS: readonly View[] = WATER_VIEWS;   // (T1189) one list, the web start link's: `info` included
/** (T1038) the day keys: carried on every link, as the web's start link reads them on every link */
const DAY_KEYS = ["date", "forecast", "horizon"] as const;
/** (T1038) the water page's keys: carried on a water's link (the web reads them on no other) */
const PAGE_KEYS = ["tab", "sheet", "scroll", "age", "res", "whole"] as const;
/** (T1038) the keys only a water's link opens (its view, part and theme) */
const WATER_KEYS = ["view", "part", "theme"] as const;
/** the keys the phone opens from a link; (T1698) `here` / `tap`: the point the sender had tapped on that water, which opens
 *  nothing of its own (the water and its part are named beside it); (T2211) `facts`: the Facts tab or map that `view` or `browse` names
 *  opens, and the page or the map chosen on it is one press away */
const READ_KEYS = new Set<string>(["regs", "view", "part", "theme", "fit", "gauge", "blk", "m", "here", "tap", "browse", "facts", ...DAY_KEYS, ...PAGE_KEYS, ...SPOT_KEYS]);
/** (T1698) the keys our own addresses carry: every other one is somebody else's */
const SITE_KEYS = new Set<string>([...ROUTE_KEYS, ...READ_KEYS]);

export interface AppLink {
  /** the water page's slug (`/water/<slug>`), or null */
  readonly slug: string | null;
  /** the item the link names itself (`?regs=`), or null */
  readonly item: ItemId | null;
  readonly view: View;
  /** (T1034) `?part=<n>`: the part of the water the link names (0-based, as the web's start link), or null */
  readonly part: number | null;
  /** (T1035) `?theme=light|dark`: the theme the link asks for, or null */
  readonly theme: "light" | "dark" | null;
  /** (T1698) `?blk=<stream key>&m=<metres>`: the place on the water, so its part whatever number it has now. Absent: none. */
  readonly place?: StreamPlace;
  /** (T605) `?fit=w,s,e,n`: the map framed on this box, no water. Absent: none. */
  readonly fit?: FitBox;
  /** (T2090) `?browse=<tab>`: the tab the map opens on, no water. Absent: the Map tab. */
  readonly tab?: BrowseTab;
  /** (T1194) `?gauge=<station>`: that gauge's own page over the Conditions map, no water. Absent: none. */
  readonly gauge?: StationId;
  /** (T1516) `view=conditions&gauge=<station>` on a water's link: the gauge the card's picker opens on (`linkGauge`). Absent: none. */
  readonly pick?: StationId;
  /** (T1572) `/spot/#<lat>,<lng>,<name>,<note>,<date>`: a shared spot the reader is asked to add. Absent: not a spot link. */
  readonly spot?: SharedSpot;
  /** (T1572) a spot link whose fragment could not be read (`parseSpotLink`): the app says so in plain words. Never the fragment itself: it holds a place. */
  readonly spotBad?: true;
  /** (T1038) the link's day and horizon (`linkDay`), on a water's link or a box's */
  readonly days: LinkDays;
  /** (T1038) where the water's Regulations page starts, who is fishing and the whole water (`linkPage`, `linkWhole`) */
  readonly page: LinkPage;
  /**
   * (T1140, owner 2026-12-16 "B: first part + list") a PLAIN water link: none of the web start link's `NOT_PLAIN_KEYS` (view,
   * whole, tab, sheet, scroll, gauge) nor `part=` — a water of several parts then opens on its Map, the list of parts open.
   */
  readonly plain?: true;
  /**
   * (T1034, T1035) what in the link was not opened, each said once by `resolveAppLink` (`reportFailure`): a bad `part` or
   * `theme` (that key alone is dropped, the water opens) and (T1038) a key on a link it does nothing on
   */
  readonly problems: readonly string[];
}

/** (T1038) The day a link opens on (null: today), whether the day it named had passed (opened as today, said), and the
 *  Conditions horizon (null: Now) — what the web's start link hands the Shell as `initialDay` / `initialHorizon`. */
export interface LinkDays { readonly day: Date | null; readonly past: boolean; readonly horizon: Horizon | null }
/** (T1038) A water link's page start (`regsStart` on the web), its angler (null: the session's stands) and `whole`. */
/** (T1049) `regs` null: the link is to the water's Map or Conditions, which keeps no page start (`pageStartOn`) */
export interface LinkPage { readonly regs: RegsStart | null; readonly who: Who | null; readonly whole: boolean }

/** What a tapped link opens: a water on a view, or (T605) the map framed on a box. (T1698) `item` null: an unnamed reach, by its
 *  `place` alone. `place`: found in the open release, it says the part (`part` is then what is left when it is not on the map:
 *  null, the whole water); `resumed`: the app's own note asked (`resume.ts`), not a link */
export type AppLinkOpen = ({ readonly item: ItemId | null; readonly place?: StreamPlace; readonly resumed?: true; readonly view: View; readonly part: number | null; readonly theme: "light" | "dark" | null;
                             /** (T1516) the gauge its Conditions card opens on, when the link names one */
                             readonly pick?: StationId | null;
                             /** (T1140) a plain link: a water of several parts opens on its Map, the list of parts open */
                             readonly plain?: true }
                           & LinkDays & LinkPage)
  | ({ readonly fit: FitBox; readonly tab?: BrowseTab } & LinkDays)
  /** (T1194) a gauge's page (`/?gauge=<station>`, the web's address): the Conditions map with that gauge's page over it */
  | ({ readonly gauge: StationId } & LinkDays)
  /** (T1038) a link naming a day, a horizon or (T2090) a tab and no water or box (`/?date=`): the map on that day and tab, as the web opens it */
  | ({ readonly home: true; readonly tab?: BrowseTab } & LinkDays)
  /** (T1572) a shared spot's link: the spot to ask about (`spot`), or null when the link could not be read (a plain error) */
  | ({ readonly spotLink: SharedSpot | null } & LinkDays);

/** The link's reading, or null when it is not an address of ours (another scheme or host: not a share link). Throws on one of ours the phone cannot read. */
export function parseAppLink(url: string, now: Date = bcNow()): AppLink | null {
  const m = /^https:\/\/([^/?#:]+)(\/[^?#]*)?(?:\?([^#]*))?(#.*)?/i.exec(url);
  if (!m || !APP_LINK_HOSTS.includes(m[1]!.toLowerCase())) return null;
  const path = (m[2] ?? "/").replace(/(.)\/$/, "$1");
  // (T1572) a shared spot: its fragment is read by core's `parseSpotLink`; a bad one is `spotBad`, and says nothing of what it held (a place)
  if (path === "/spot") {
    const none = { slug: null, item: null, view: "regs" as View, part: null, theme: null, days: { day: null, past: false, horizon: null },
                   page: { regs: null, who: null, whole: false }, problems: [] };
    const r = parseSpotLink(m[4] ?? "");
    return r.ok ? { ...none, spot: r.spot } : { ...none, spotBad: true };
  }
  const q = new Map<string, string>();
  for (const kv of (m[3] ?? "").split("&")) {
    if (!kv) continue;
    const i = kv.indexOf("="), k = i < 0 ? kv : kv.slice(0, i);
    if (!SITE_KEYS.has(k)) continue;                      // somebody else's: never read, so its value cannot refuse the link
    q.set(k, i < 0 ? "" : decodeURIComponent(kv.slice(i + 1)));
  }
  const problems: string[] = [];
  const unread = [...q.keys()].filter((k) => !READ_KEYS.has(k));
  if (unread.length) throw new Error(`app link: ${url} carries ${unread.join(", ")}, which the app does not open yet`);
  const viewS = q.get("view") ?? "regs";
  if (!(VIEWS as readonly string[]).includes(viewS)) throw new Error(`app link: view=${viewS} is not ${VIEWS.join("|")}`);
  const view = viewS as View;
  const regs = q.get("regs") ?? null;
  if (regs !== null && !isItemId(regs)) throw new Error(`app link: regs=${regs} is not an item id`);
  const slug = /^\/water\/([a-z0-9-]+)$/.exec(path)?.[1] ?? null;
  if (path !== "/" && !slug) throw new Error(`app link: ${url} is not a water page or the start link`);
  if (slug && regs) throw new Error(`app link: ${url} names a water twice (page and regs=)`);
  const partS = q.get("part");
  // a bad value drops THAT key and says so; the link's water still opens
  const partOk = partS !== undefined && /^\d+$/.test(partS);
  if (partS !== undefined && !partOk) problems.push(`app link: part=${partS} is not a part number: opened without a part`);
  const part = partOk ? Number(partS) : null;
  const themeS = q.get("theme");
  const themeOk = themeS === "light" || themeS === "dark";
  if (themeS !== undefined && !themeOk) problems.push(`app link: theme=${themeS} is not light|dark: the theme is unchanged`);
  const theme = themeOk ? themeS : null;
  // (T1038) the web start link's own readers: a bad value throws, as it does there (the web then opens nothing either)
  const sp = new URLSearchParams([...q]);
  const bad: LinkBad = (k, what) => { throw new Error(`app link: ${k}=${q.get(k)} is not ${what}`); };
  // (T1698) a place on a stream, as the web's start link reads it: both keys or neither, and never beside a part number
  const blkS = q.get("blk"), mS = q.get("m");
  if ((blkS === undefined) !== (mS === undefined)) throw new Error(`app link: ${url} carries ${blkS === undefined ? "m without blk" : "blk without m"}`);
  let place: StreamPlace | null = null;
  if (blkS !== undefined && mS !== undefined) {
    if (!/^-?\d+$/.test(blkS)) bad("blk", "a stream key");
    if (!/^\d+$/.test(mS)) bad("m", "a distance in metres");
    if (part !== null) throw new Error(`app link: ${url} names a part beside a place (blk, m): a link names one or the other`);
    place = { blk: Number(blkS), m: Number(mS) };
  }
  const water = slug !== null || regs !== null || place !== null;
  const fitS = q.get("fit");
  // (T1837) the map's place in the website's address: a link that opens something else wins over it, as on the web (`spotDropped`)
  const spotAlone = !water && fitS === undefined && !q.has("gauge");
  const at = spotAlone ? parseMapSpot(sp.toString()) : null;
  if (!spotAlone) problems.push(...SPOT_KEYS.filter((k) => q.has(k)).map((k) => `app link: ${k}= does nothing beside a water, a box or a gauge: dropped`));
  // the keys a link of this kind does nothing with — on the web too — are said, never dropped without a word
  const idle = (keys: readonly string[], why: string) => {
    for (const k of keys) if (q.has(k)) problems.push(`app link: ${k}= does nothing on a link that ${why}: dropped`);
  };
  if (!water) idle(PAGE_KEYS, "names no water");
  // (T1038 review) and the water's own keys: a box's or a day's link opens the map, no water's view, part or theme
  if (!water) idle(WATER_KEYS, "names no water");
  const { day, past, horizon } = linkDay(sp, bad, now);
  const days: LinkDays = { day, past, horizon };
  const { regs: start, who } = water ? linkPage(sp, bad) : { regs: { tab: "keep" as const, sheet: null, scroll: 0 }, who: null };
  const whole = linkWhole(sp, view, part);
  if (water && q.has("whole") && !whole) problems.push(`app link: whole=${q.get("whole")} frames the whole water only as whole=1 on view=map with no part: dropped`);
  // (T1049) the web's rule: a page start only on the Regulations view; on another its keys are said
  const onView = pageStartOn(view, start, (k) => q.has(k), "app link");
  if (water) problems.push(...onView.dropped);
  const page: LinkPage = { regs: onView.regs, who, whole };
  // (T2090) the tab of the map's address, by the web's own reader; a water opens on its page, so there it is said
  if (water) idle(["browse"], "names a water");
  const tab = water ? null : linkTab(sp, bad), onTab = tab ? { tab } : {};
  // (T1194) a gauge's link, as the web's start link reads it: a station id; beside a box it is refused by name. (T1516) Beside a
  // water it is the gauge that water's Conditions card opens on (`linkGauge`, the web's reader); on any other view, refused
  const gaugeS = q.get("gauge");
  if (gaugeS !== undefined && !/^[0-9A-Za-z]{3,12}$/.test(gaugeS)) throw new Error(`app link: gauge=${gaugeS} is not a station id`);
  if (gaugeS !== undefined && fitS !== undefined) throw new Error(`app link: ${url} names a gauge beside a water or a box (a link opens one place)`);
  if (gaugeS !== undefined && tab) bad("browse", "a tab beside a gauge (a link opens one place)");
  if (gaugeS !== undefined && water) {
    // (T1794) beside a water's place it is the address the app itself writes (`routeSearch`): the phone refused it, and it opened nothing
    const pick = linkGauge(sp, view, slug === null && regs === null, bad)!;
    return { slug, item: regs as ItemId | null, view, part, theme, days, page, problems, ...(place ? { place } : {}), pick };
  }
  if (gaugeS !== undefined) return { slug, item: null, view, part, theme, days, page, problems, gauge: gaugeS as StationId };
  // (T1140) the web's reading of a plain link (its `NOT_PLAIN_KEYS`, which since T1609 holds `part` too)
  const plain = water && !place && !NOT_PLAIN_KEYS.some((k) => q.has(k));
  if (at) return { slug, item: null, view, part, theme, days, page, problems, fit: boxOfSpot(at), ...onTab };
  if (fitS === undefined) return { slug, item: regs as ItemId | null, view, part, theme, days, page, problems, ...(place ? { place } : {}), ...(plain ? { plain: true as const } : {}), ...onTab };
  const fit = fitOf(fitS);
  if (typeof fit === "string") throw new Error(`app link: fit=${fitS} is not ${fit}`);
  if (water) throw new Error(`app link: ${url} names a box beside a water (a link frames one or the other)`);
  return { slug, item: null, view, part, theme, days, page, problems, fit, ...onTab };
}

/** The item a water page names (`<meta name="cift:item">`). Throws when it names none: a stale or broken page. */
export function itemOfWaterPage(html: string): ItemId {
  const tag = /<meta\s+name="cift:item"\s+content="([^"]*)"/.exec(html) ?? /<meta\s+content="([^"]*)"\s+name="cift:item"/.exec(html);
  if (!tag || !isItemId(tag[1]!)) throw new Error(`app link: the water page names no item (cift:item ${tag ? `"${tag[1]}"` : "missing"})`);
  return tag[1] as ItemId;
}

/** (T1925) A link that asking again cannot open: an address the app does not read, or a page the site does not have. */
export class AppLinkRefused extends Error {}
/** (T2126) ... and the site says the water is gone: an old address answers with its region's page. */
export class AppLinkGone extends AppLinkRefused {}
/** (T1925) Whether asking again can open a link that failed with `e`: the site did not answer, or not with the water's page. */
export const linkCanRetry = (e: unknown): boolean => !(e instanceof AppLinkRefused);

/**
 * The water a tapped link opens, or null when it opens the app and nothing more (the bare start link). A `/water/<slug>`
 * is read from its own page on the host the link came from; a failed fetch throws (reported by the caller), and (T1925) so does a
 * site that has not answered in `LINK_ASK_MS`.
 */
export async function resolveAppLink(url: string, fetcher: (u: string) => Promise<Response> = timedFetch((u, i) => fetch(u, i), LINK_ASK_MS),
                                     now: Date = bcNow()): Promise<AppLinkOpen | null> {
  let link: AppLink | null;
  try { link = parseAppLink(url, now); }
  catch (e) { throw new AppLinkRefused((e as Error).message, { cause: e }); }
  if (!link) return null;
  for (const p of link.problems) reportFailure(new Error(p));
  if (link.spot || link.spotBad) return { spotLink: link.spot ?? null, ...link.days };
  const onTab = link.tab ? { tab: link.tab } : {};
  if (link.fit) return { fit: link.fit, ...onTab, ...link.days };
  if (link.gauge) return { gauge: link.gauge, ...link.days };
  const opens = (item: ItemId | null): AppLinkOpen => ({ item, ...(link.place ? { place: link.place } : {}), view: link.view, part: link.part, theme: link.theme, ...(link.pick ? { pick: link.pick } : {}),
                                                  ...(link.plain ? { plain: true as const } : {}), ...link.days, ...link.page });
  if (link.item) return opens(link.item);
  if (link.place && !link.slug) return opens(null);          // (T1698) an unnamed reach: its place is its whole address
  // (T1038) no water and no box: the map on the link's day or horizon, and (T2090) its tab (the web's browse start); naming none, nothing
  if (!link.slug) return link.tab || link.days.day !== null || link.days.past || link.days.horizon !== null ? { home: true, ...onTab, ...link.days } : null;
  const page = `${/^https:\/\/[^/?#]+/i.exec(url)![0]}/water/${link.slug}`;
  const r = await fetcher(page);
  if (r.status === 404 || r.status === 410) throw new AppLinkRefused(`app link: ${page} answered ${r.status}`);
  if (!r.ok) throw new Error(`app link: ${page} answered ${r.status}`);
  if (r.url && r.url.startsWith(`${page.slice(0, page.indexOf("/water/"))}/region/`)) throw new AppLinkGone(`app link: ${page} is a water that is gone (${r.url})`);
  return opens(itemOfWaterPage(await r.text()));
}
