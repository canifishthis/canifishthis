/**
 * (T41) The web's start link: the page's query string, read once at start. A bad value is a console error (the browser
 * walk fails on any) and the app opens as usual — never on some other page.
 *
 * (T269) A WATER'S PAGE IS A START LINK TOO: `/water/<slug>` is that water's Regulations page, prerendered by the SEO
 * build with the water's item id in `<meta name="cift:item">`; the app opens it exactly as `?regs=<item>` would (the
 * page's own query — part, view — kept), and knows that water's slug from then on (`waterSlugs.ts`).
 *
 * (T304) AND ITS REGION: the page names the water's bundle region (`<meta name="cift:region">`); the boot focuses the
 * release on it before the first read (`setStartRegion`), so the landing reads `core-<r>` / `water-<r>` as a tap there
 * does — the same answer (a slice answers only what it covers), a quarter of the bytes. A water page that names no
 * region, or not a region, is a stale or broken page: it reads the whole files as before AND the failure is reported
 * (reported once the module has run: the crash reporter is installed after the start link is read).
 */
import type { WaterSource } from "@app/data";
import type { Camera } from "@app/map";
import type { ReleaseLoader } from "@app/data/release";
import type { RegsStore } from "@app/data/regs";
import { reportOnce } from "@app/core";
import { gaugeHomeOf, mapSpotOf, pageRegion, spotDropped, parseStartLink, reportDropped, reportFailure, setRegsFirstStart, setRulesOnPage, setStartRegion, WATER_PATH,
         type StartLink } from "@app/ui";
import { placeReads, resolveStartLink } from "@app/ui/place";
import { preloadParts } from "@app/ui-native";
import { slugSeen } from "./waterSlugs";

function search(): string {
  const { pathname, search: q } = window.location;
  const slug = WATER_PATH.exec(pathname)?.[1];
  const item = slug ? document.querySelector('meta[name="cift:item"]')?.getAttribute("content") ?? null : null;
  if (!slug || !item) return q;
  slugSeen(item, slug);
  try { setStartRegion(pageRegion(document.querySelector('meta[name="cift:region"]')?.getAttribute("content"))); }
  catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    queueMicrotask(() => reportFailure(e));
  }
  const p = new URLSearchParams(q);
  if (!p.has("regs")) p.set("regs", item);
  return `?${p.toString()}`;
}

export function startLink(): StartLink | null {
  try {
    const link = parseStartLink(search());
    // (T256) a start on a Regulations page draws it before the map's paint — (T369) an unnamed reach's place too (its
    // route is the map until the place is resolved in the release)
    const water = link?.route.mode === "water" || !!link?.place;
    setRegsFirstStart(water);
    setRulesOnPage(water && !!document.getElementById("prerender"));
    // (T910) the Regulations page's code is in the later chunk (`@app/ui-native` later.ts): a start on a water's page asks
    // for it now, beside the release's first files (its pane is the first screen there); any other start draws the map,
    // whose code is in the first script, and the chunk comes once the line is quiet and the browser idle (the Shell)
    if (water) void preloadParts();
    // (T1049) what the link named and does not open is said (once the crash reporter is installed, as the region's)
    for (const d of link?.dropped ?? []) console.error(d);
    if (link?.dropped) queueMicrotask(() => reportDropped(link));
    return link;
  }
  catch (e) {
    // (T1083 review, W46) a link the app refuses opens the map AND is reported (once the crash reporter is installed), as
    // the phone's is (`appLink.native.ts`): production lost its `wsc:` links with only a console line to say so
    console.error(e instanceof Error ? e.message : String(e));
    queueMicrotask(() => reportOnce("start-link-refused", e));
    return null;
  }
}

/**
 * (T1264, owner 2026-11-27: "adress but as query params?") THE MAP'S SPOT, beside the link's parameters: `?lat=&lon=&z=` (`@app/ui`
 * `mapSpot`) is the camera the map opens on, read once, before the default one. A link that opens a water still wins (the water's
 * own framing); a bad value is a console error and a report, and the map opens as usual.
 */
export function startCamera(link: StartLink | null): Camera | null {
  try {
    // a winning link leaves the spot keys beside it unopened: said, as every dropped key is (T1049)
    const dropped = spotDropped(window.location.search, link);
    for (const d of dropped) console.error(d);
    if (dropped.length) queueMicrotask(() => reportDropped({ dropped }));
    const s = mapSpotOf(window.location.search, link);
    return s ? { lat: s.lat, lon: s.lon, zoom: s.zoom } : null;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    queueMicrotask(() => reportOnce("start-camera-refused", e));
    return null;
  }
}

/** (T369) The start link resolved in the open release (`@app/ui/place`): only a link that carries a place opens `lines`. */
export function resolveStart(link: StartLink, store: RegsStore, loader: ReleaseLoader,
                             source: Pick<WaterSource, "itemForSection" | "panelsFor" | "lakeStationsFor">): Promise<StartLink> {
  return resolveStartLink(link, placeReads(store, loader), source, gaugeHomeOf(loader, source));
}
