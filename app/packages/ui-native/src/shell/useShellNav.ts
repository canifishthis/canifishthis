/**
 * WHERE THE READER IS: the route, its one back, the one water opener and the water header's views — the Shell's
 * navigation, read once here and handed down (T62 3.4).
 */
import type { MutableRefObject } from "react";
import { GAUGE_PAGE_WORDS, PLACE_MISSED_WORDS, reported, waterExit } from "@app/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { addOverWater, carryRoute, frameViews, gaugeHomeOf, loadRegsStore, outsideTap, regsGroupOf, regsPartOf, reportFailure, spotOffBook, startWaterOf, useOpenWater, warmedFirst, warmUnnamedPage, warmWaterPage,
         useRoute, waterFrame, type BrowseRoute, type BrowseTab, type Opening, type Route, type WaterAsk } from "@app/ui";
import { backDepth, edgeBackDepth, useBack, useEdgeBack, useViewSwipe, type SystemBack } from "@app/ui";
import { landWater, placePartOf, placeReads } from "@app/ui/place";
import { searchPartOf } from "@app/ui/searchPart";
import { SPOTS_HERE } from "../spotParts";
import { TABS, type TabKey } from "../TabBar";
import type { WaterViews } from "../ViewSwipe";
import { isTouchDevice } from "../touchDevice";
import { usePrewarmFacts, usePrewarmSearch, usePrewarmRegs } from "./prewarm";

export function useShellNav({ source, loader, systemBack, initialRoute, onRoute, onPlaceNote, leaveGate, spotName }: {
  source: WaterSource; loader: ReleaseLoader | null; systemBack: SystemBack | null; initialRoute?: Route;
  onRoute?: (r: Route) => void;
  /** (T1658) the line to show while a water is open that a searched place could not be found on; null: none */
  onPlaceNote?: (line: string | null) => void;
  /** (T1629, owner "A: hold the card") asked before a move that leaves a water (× or ‹ from its first frame): true = held, fired later */
  leaveGate?: MutableRefObject<((fire: () => void) => boolean) | null>;
  /** (T2098) a saved spot's name, for the ‹ of a water opened from its page; null: no such spot */
  spotName?: (id: string) => string | null;
}) {
  /*
   * THE ROUTE (P13): what is on screen is ONE value, moved by one reducer (`@app/ui` route.ts). The tab, the water
   * open, the spot, the add flow and the Conditions drill are read from it; every way of moving dispatches to it.
   * Water mode keeps the browse state underneath (`from`), so back restores it whole.
   */
  const [route, rawGo] = useRoute(initialRoute);
  const routeSeen = useRef(route);
  routeSeen.current = route;
  // (T1629) a move that leaves the water asks the gate first (the Facts window's close waits for the browse map to draw the reader's view)
  // (T1682) and the moves asked for after it wait with it, in order: "Show on map" and a tapped link close the water, then go somewhere,
  // and asked while the water was still open that second move did nothing. A × or ‹ pressed again meanwhile is that same close
  const held = useRef<(() => void)[] | null>(null);
  /** Now, or once a held close has fired: what follows a close that is not itself a move (the browse map framed on a box). */
  const afterClose = useCallback((f: () => void) => { if (held.current) held.current.push(f); else f(); }, []);
  const go = useCallback((a: Parameters<typeof rawGo>[0]) => {
    const r = routeSeen.current;
    const leaves = r.mode === "water" && !r.adding && (a.type === "close" || (a.type === "back" && r.stack.length <= 1 && (a.leave || waterFrame(r)?.last === undefined)));
    if (held.current) { if (a.type !== "close" && a.type !== "back") held.current.push(() => rawGo(a)); return; }
    const fire = () => { const after = held.current ?? []; held.current = null; rawGo(a); after.forEach((f) => f()); };
    if (leaves && leaveGate?.current?.(fire)) { held.current = []; return; }
    rawGo(a);
  }, [rawGo, leaveGate]);
  // (T50) told of every move, so an app can reopen here after Android recreates its activity
  const tell = useRef(onRoute);
  tell.current = onRoute;
  useEffect(() => { tell.current?.(route); }, [route]);
  const browse = route.mode === "browse" ? route : route.from;
  const tab: TabKey = browse.tab;
  const frame = waterFrame(route);
  const item: ItemId | null = frame?.item ?? null;
  // (T737, 2026-11-15) no longer the P11 placeholder read (`useRegulationKeys`): it opened the region file of EVERY part
  // of the open water one after another (a Fraser part in Region 2: regs-3, then regs-5, then regs-7a, ~1 MB in series
  // beside the page). The page opens its own part's file; the others come ahead behind the reader (Shell: `want`).
  // (T2099) or over a water, from its page's pin
  const adding = route.mode === "browse" ? route.adding : route.mode === "water" ? route.adding ?? null : null;
  // a spot open over the browse map, or (T131) over a water, its pin tapped on the water's map
  const openSpot = route.mode === "browse" ? route.spot : route.mode === "water" ? route.spot ?? null : null;
  const toTab = (k: BrowseTab) => go({ type: "tab", tab: k });
  /*
   * G1: ONE BACK for every input — ‹, the platform's system back, the iOS edge swipe.
   */
  const { back, leave, depth, layers: backLayers } = useBack(route, go, systemBack);
  // iOS: no tab-to-tab swipe (tabs are not history there); Android and the web keep that step
  // T214 item 2 (desktop): Escape is Back where no layer (a sheet, a menu) is open — each has its own Escape — and the
  // route has somewhere to go back to; the Shell adds "and search is not open" (search is a route flag with its own Escape)
  const escapeBack = depth === backDepth(route) && depth > 0;
  const edge = useEdgeBack(back, Platform.OS, edgeBackDepth(route, depth));
  /*
   * ONE WATER SCREEN, WHICHEVER MAP YOU TAPPED (owner rule 2026-10-21): every water opens through `@app/ui`
   * `useOpenWater` — a tap on the Conditions map, on the Map tab and on a water's own map alike — which resolves the
   * tapped section's water in one place. The two maps' taps differ ONLY in the view put in front.
   */
  /*
   * (T58) The opener reads THE ROUTE NOW, so a slow lookup that finishes after the reader pressed back or × (or moved
   * on) is dropped, and a split lake's areas from the release, so "Flows into" another area of a lake held goes back to it.
   */
  const routeNow = useRef(route);
  routeNow.current = route;
  const now = useCallback(() => routeNow.current, []);
  const groupOf = useMemo(() => (loader ? regsGroupOf(loader) : undefined), [loader]);
  // (T737, 2026-11-15) what a named water's open waits on beside its part (geo), asked as soon as the opener
  // knows the water — with its part question, not after it (geo came after the water slice: 0.9 + 2.4 s in series)
  const warm = useMemo(() => (loader ? warmWaterPage(loader) : undefined), [loader]);
  // (T369 D3) a tapped water opens AT its part: the Regulations view's own answer, asked before the frame is made
  const partOf = useMemo(() => (loader ? warmedFirst(warm, regsPartOf(loader)) : undefined), [loader, warm]);
  // (T737) an unnamed reach's tap: what its page waits on (regs-sid, down, its region's water slice, access), together
  const unnamed = useMemo(() => (loader ? warmUnnamedPage(loader) : undefined), [loader]);
  // (T1922) water outside B.C.: a tap opens nothing (an old link opens the nearest part in B.C.: `landWater`)
  const outside = useMemo(() => (loader ? async (item: ItemId | null, sid: SectionId) => outsideTap(await loadRegsStore(loader), item, sid)
                                              : undefined), [loader]);
  // (T1658) a searched place that opened no part: said for as long as its water is the one open, or until the next search
  const [missed, setMissed] = useState<{ item: ItemId; why: keyof typeof PLACE_MISSED_WORDS } | null>(null);
  // (T927) a boundary place picked in search opens its water on the part it stands on
  const placePart = useMemo(() => {
    if (!loader) return undefined;
    const ask = placePartOf(async () => placeReads(await loadRegsStore(loader), loader));
    return (...a: Parameters<typeof ask>) => { setMissed(null); return ask(...a); };
  }, [loader]);
  // (T1810) a water of several parts picked in search: the main river's first part, or the part nearest the town it was picked from
  const searchPart = useMemo(() => {
    if (!loader) return undefined;
    const ask = searchPartOf(async () => { const s = await loadRegsStore(loader); return { ...placeReads(s, loader), partPlaces: (o) => s.partPlaces(o) }; });
    return (...a: Parameters<typeof ask>) => { setMissed(null); return ask(...a); };
  }, [loader]);
  // (T2098) a saved spot's Rules button on tidal water, or beyond the border
  const spotOff = useMemo(() => (loader ? async (item: ItemId, at: { lat: number; lon: number }) => spotOffBook(await loadRegsStore(loader), { item, ...at })
                                        : undefined), [loader]);
  // (T1683) a gauge opens its water at the section it stands on
  const gaugeHome = useMemo(() => (loader ? gaugeHomeOf(loader, source) : undefined), [loader, source]);
  // (T1794) where a link, an alert or a notice lands on its water, in the open release: the web's start link's own rule
  const land = useMemo(() => (loader ? async (w: WaterAsk) =>
    landWater(w, placeReads(await loadRegsStore(loader), loader), source, gaugeHome) : undefined), [loader, source, gaugeHome]);
  const placeMissed = useCallback((at: ItemId, why: keyof typeof PLACE_MISSED_WORDS) => setMissed({ item: at, why }), []);
  useEffect(() => { if (missed && missed.item !== item) setMissed(null); }, [item, missed]);
  const placeNote = missed?.item === item && missed ? PLACE_MISSED_WORDS[missed.why] : null;
  const tellNote = useRef(onPlaceNote);
  tellNote.current = onPlaceNote;
  useEffect(() => { tellNote.current?.(placeNote); }, [placeNote]);
  // (T1929) a tapped water still being looked up after half a second: its page with the fish (`WaterOpening`), and the way out of it
  const [opening, setOpening] = useState<Opening | null>(null);
  const opener = useOpenWater(source, go, { opening: setOpening, now, group: groupOf, partOf, unnamed, outside, warm, placePart, placeMissed, land, searchPart, spotOff, gaugeHome });
  /*
   * (T369 D8, owner 2026-11-04) A NEW RELEASE WITH A WATER OPEN is applied at once, and the open stack is CARRIED to the
   * same place on the water in it (`carryRoute`: by item and point, never by the old part index). Until it is, the water
   * says it is updating (`carrying`): no view ever reads the old release's indexes in the new one.
   */
  const heldLoader = useRef(loader);
  const [carried, setCarried] = useState<ReleaseLoader | null>(loader);
  const swapped = !!heldLoader.current && !!loader && heldLoader.current.release !== loader.release;
  const carrying = route.mode === "water" && (swapped || carried?.release !== loader?.release);
  useEffect(() => {
    const was = heldLoader.current;
    heldLoader.current = loader;
    const r = routeNow.current;
    if (!was || !loader || was.release === loader.release || r.mode !== "water") { setCarried(loader); return; }
    let live = true;
    // (T386) an unnamed reach is carried by its place: both releases' `lines` (phone-held) and the new one's waters
    void Promise.all([loadRegsStore(was), loadRegsStore(loader)])
      .then(([a, b]) => carryRoute(r, a, b, { was: placeReads(a, was), now: placeReads(b, loader), itemFor: source }))
      .then((a) => { if (live && routeNow.current === r) go(a); },
            (e: unknown) => { reportFailure(e); if (live && routeNow.current === r) go({ type: "close" }); })
      .finally(() => { if (live) setCarried(loader); });
    return () => { live = false; };
  }, [loader, go]);
  // (T925) every named water offers its Map view, one of one part too (`frameViews`): nothing is read here to take it
  // away (T221's solo check, which dropped the Map view once the water's group was read, is gone)
  // (T286) the regulations made ready while the reader looks at the map: a phone only (prewarm.native.ts)
  usePrewarmRegs(loader);
  usePrewarmFacts(loader);   // (T1535) the Facts files too
  usePrewarmSearch(loader ? source : null, route);   // and search's names
  /** G1 (owner 2026-10-21): a sideways swipe moves between a water's views — Regulations · Conditions · Map. */
  const viewSwipe = useViewSwipe(route, go, isTouchDevice());
  /**
   * THE MAP UNDER A WATER'S MAP VIEW asks the Map tab's questions (the day's status), whatever tab the water was
   * opened from — a water opened from the Conditions map must not paint its map with flow percentiles.
   */
  const mapTab: BrowseTab = route.mode === "water" ? "map" : tab;
  /*
   * THE WATER'S HEADER (FaceBar): the views its frame offers (all three; an unnamed reach, Regulations and Conditions — T53), the one on
   * screen, and where back goes, in the reader's words — its ‹ always leaves the water (T2168: the phone's own back returns once to the view before): to
   * the tab it was opened from (the Conditions map or the Map tab), or to the water flowed in from. The swipe
   * listens on the header and on the body: the header is the water frame's (T44 `WaterFrame`, above every view's body,
   * a sibling of it) and always listens; Regulations and Conditions listen on their bodies too (the panel's maps and
   * chart shielded); on Map the canvas is the body, header only.
   */
  // × names where it goes: the tab, the spot the water was opened from (T2098), or search when it is still open under the water (a map tap
  // beside it); ‹ names search alone
  const under = (b: BrowseRoute) => (b.spot !== null ? spotName?.(b.spot) : null) ?? TABS.find((t) => t.k === b.tab)!.t;
  const exit = route.mode === "water"
    ? waterExit(route.stack.length, route.via ? GAUGE_PAGE_WORDS.backName : under(route.from),
                route.via ? false : route.from.search) : null;   // (T1194) opened off a gauge page: ‹ and × go back to it
  /** (T2099) the pin on a water's page. A release that cannot be read is reported, and the reader taps the water on the map */
  const saveSpot = useCallback(() => {
    const r = routeNow.current, f = waterFrame(r);
    if (!f || !loader) return;
    void loadRegsStore(loader).then((store) => startWaterOf(store, source, f)).catch(reported({ water: null, box: null, at: f.at, near: [], on: -1 }))
      .then((water) => { if (routeNow.current === r) go(addOverWater(water)); });
  }, [loader, source, go]);
  const waterViews: WaterViews | null = route.mode === "water" && frame !== null && exit !== null
    ? { views: frameViews(frame), on: frame.view, onView: (v) => go({ type: "view", view: v }),
        // (T2101, ui-find-12) one tap leaves the water, the list of parts open or not; the phone's own back closes the list first. Anything
        // else open over the map (a stretch being chosen to save, a mark) it closes, as the phone's back does
        onBack: leave,
        backLabel: exit.back,
        // (owner 2026-10-22 late) the one-tap way out of every water, back to the tab the first was opened from
        close: () => go({ type: "close" }), closeLabel: exit.close,
        ...(SPOTS_HERE && loader ? { saveSpot } : {}),
        swipe: viewSwipe, bodySwipe: frame.view === "map" ? null : viewSwipe,
        // (T1140) the heads' "Other parts have different rules": onto the Map, its list of parts open
        // (a named water's only: an unnamed reach has no Map)
        ...(frameViews(frame).includes("map") ? { onParts: () => go({ type: "view", view: "map", parts: true }) } : {}) }
    : null;
  const stopOpening = useCallback(() => opener.cancel(), [opener]);
  const openingExit = opening && waterExit(1, under(browse));
  return { opening: opening && openingExit ? { opening, exit: openingExit, onClose: stopOpening } : null, route, go, afterClose, browse, tab, frame, item, adding, openSpot, toTab, back, leave, escapeBack, backLayers, edge, opener, mapTab,
           waterViews, carrying };
}

export type ShellNav = ReturnType<typeof useShellNav>;
