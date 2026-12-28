/**
 * The app: the map as home, and ONE PLACE FOR EACH KIND OF THING (T48, owner 2026-10-22): the top bar is the search field
 * alone (with the sync icon at its right end), the side rail is Layers alone, and the bottom bar is where you go — Map ·
 * Conditions · Spots · More. A legend always says what the colours mean.
 *
 * WHAT THE SHELL DOES TODAY (N13 / T62 3.4 — re-specified against this code, not the P14/P17 plans):
 *   - ROUTE. One value (`@app/ui` route.ts) says what is on screen; every move dispatches to it, and ONE back
 *     (`useBack`, the system back and the iOS edge swipe) unwinds it — `shell/useShellNav.ts`.
 *   - ONE WATER SCREEN. Every water opens through `@app/ui` openWater.ts (`useOpenWater`), from either map, a water's
 *     own map or a search result; water mode is a frame (`waterFrame`) whose views — Regulations · Conditions · Map —
 *     sit under one header (`WaterFrame`, fed by `WaterViewsContext`) — `shell/WaterModeHost.tsx`. (T498) A water
 *     opened over the browse screen is built hidden and shown whole, the browse screen held as it was meanwhile —
 *     `shell/paneReveal.ts`.
 *   - BROWSE. The Map and Conditions tabs share ONE map; Spots and More are lists — `shell/BrowseHost.tsx`.
 *   - COLOURING. The layers choice, the tiles/data pair (nothing is coloured on an unproven pair, a mixed one is said),
 *     the day's status, the lake values and the Conditions colouring at its horizon — `shell/useMapColouring.ts`;
 *     the legend and the pair banner say what it means — `shell/MapLegend.tsx`.
 *   - SEARCH over the same map, giving the camera back as it closes — `shell/useShellSearch.ts`; the field (`TopBar`)
 *     and the results (`SearchSheet`) are mounted here.
 *   - A SPOT open over a map, its edit held here so leaving cannot strand it — `shell/SpotHost.tsx`; the add flow is
 *     the one add page (`AddSpot`, T1315).
 *   - SHEETS. Layers and the map's day (drawn here, beside their open state); the dropped pin and the menu's pages
 *     (`shell/ShellSheets.tsx`) — each a back layer.
 * The Shell holds only the state more than one of these needs (the camera, the day, which sheet is open) and hands it
 * down. Every answer on every screen comes from a hook (rule 25).
 */
import { WATER_SCREEN_WORDS, appTooOld, appVersionNeeded, bellLabel, releaseNoticeVM, afterRange, dayRange, nextPlaceholder, placeholderFor, syncVM, type NotFishingKind, bcNow, now as clockNow, regsLapsedMap, type ScreenName } from "@app/core";
import { openProbe, type ItemId, type SectionId, type StationId } from "@app/data";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { useLowWindow } from "./lowWindow";
import { AreaWidthContext, SIDE_PANEL, SidePanelContext, sidePanelOn, SIDEWAYS_MIN } from "./sidePanel";
import { bottomBarShown, tabsAsRail, useLayoutClass, LayoutWidthContext, spotPins, useDayFlow, useLikeVisit, useSpotRules, useSpotDraft, useMapRail, useFolderBook, useStationNames, useMyLocation, useOpenAtMe, opensAtMe, useShare, useGaugePageCheck, useMenu, useDataFacts, useSync, useAppUpdate,
         BackLayerContext, InSeasonContext, InSeasonInboxContext, useIdleOnce, useInSeason, loadRegsStore, noticeParts, askOfNotice, askOfGauge, creekBox, type OpenAsk, useInSeasonInbox, useDfoNotice, useDfoCheckedAt, useReleasePrefetch, useBackgroundPrefetch, useWaterRegionsAhead, useDataUpdatePopup, useNet, useNetQuiet, useRegsPrefetch, holdsMapStatus, startForFrame, startSpent, pressCueStore, gaugeLitStore, tapAhead, useTapAwaiting, useHeldLookStore, type HeldLookStore, type RegsStart } from "@app/ui";
import { MapLayerContext, scaleFoot, type Camera, type MapSpots } from "@app/map";
import { hasSameSpot, openFolders, openSpotDraftStore, spotFromSharedLink, visitSpot } from "@app/data/spots";
import { openLineReads } from "@app/data/regs/place";
import { SPOTS_HERE } from "./spotParts";
import { connectivity } from "./connectivity";
import { SearchSheet } from "./SearchSheet";
import { TopBar, topBarBottom } from "./TopBar";
import { SynopsisLoading } from "./regs/SynopsisLoading";
import { PdfViewer } from "./regs/PdfViewer";
import { TabBar } from "./TabBar";
import { NavRail, NAV_RAIL } from "./NavRail";
import { EdgeBack } from "./EdgeBack";
import { LayersSheet } from "./LayersSheet";
import { reachPlace } from "@app/ui/reachMap";
import { usePickSave } from "./corridors/usePickSave";
import { useCorridorDownloads } from "./corridors/useCorridorDownloads";
import { InSeasonNotice } from "./InSeasonNotice";
import { DataUpdatePopup } from "./DataUpdatePopup";
import { DaySheet } from "./regs/DaySheet";
import { WaterViewsContext } from "./ViewSwipe";
import { SharePortContext } from "./SharePortContext";
import { MenuContext } from "./menu/MenuContext";
import { BrowseHost } from "./shell/BrowseHost";
import { ScreenBoundary } from "./ScreenBoundary";
import { mapFootInset, PairBanner } from "./shell/MapLegend";
import { MapNotices, NOTICES_BELOW_BAR } from "./shell/MapNotices";
import { MapFoot } from "./shell/MapFoot";
import { creditsBottom, creditsCeiling, keyCardMax, KeyRoomContext, mapBottomInset, MapTopContext, topControlsFoot, type MapTopPart } from "./shell/FootLine";
import { HeldKey } from "./shell/HeldKey";
import { NetBanner } from "./NetBanner";
import { ShellSheets } from "./shell/ShellSheets";
import { reportCamera } from "./shell/reportCamera";
import { useSpotEdit } from "./shell/useSpotEdit";
import { WaterModeHost } from "./shell/WaterModeHost";
import { WaterOpening } from "./shell/WaterOpening";
import { MapGroundProvider, type MapGround, type MapGroundKind } from "./shell/MapGround";
import { GaugeScreen } from "./GaugeScreen";
import { PaneReadyContext, useBrowseKept, usePaneHold } from "./shell/paneReveal";
import { holdsView } from "./shell/holdViews";
import { FactsWindowContext, useFactsWindowClaimedBy } from "./shell/factsWindow";
import { useFactsWindow } from "./shell/useFactsWindow";
import { FACTS_WINDOW_ON } from "./shell/factsWindowOn";
import { FactsWindowCover } from "./shell/FactsWindowCover";
import { afterLoadQuiet } from "./shell/settle";
import type { ShellProps } from "./shell/props";
import { HOME, useMapColouring } from "./shell/useMapColouring";
import { useShellNav } from "./shell/useShellNav";
import { useOpenAsk } from "./shell/useOpenAsk";
import { useResumed } from "./shell/useResumed";
import { useEscapeBack } from "./escapeBack";
import { useInert } from "./inert";
import { useShellSearch } from "./shell/useShellSearch";
import { FirstRunNotice, useFirstRun } from "./FirstRunNotice";
import { AppUpdatePopup } from "./AppUpdatePopup";
import { GuideCard, useGuide } from "./Walkthrough";
import { CoachContext, useCoachRegistry } from "./CoachMarks";
import { part, preloadParts } from "./part";
import { LoadingState } from "./LoadingState";

// (T282) loaded later on the web (`part`): not on the first screen's path
const AddSpot = part(() => import("./later").then((m) => m.AddSpot));
const ObstacleSheet = part(() => import("./later").then((m) => m.ObstacleSheet), (p) => p.props !== null);
const NotFishingSheet = part(() => import("./later").then((m) => m.NotFishingSheet), (p) => p.kind !== undefined);
const SyncErrorSheet = part(() => import("./later").then((m) => m.SyncErrorSheet), (p) => p.open);
const SpotHost = part(() => import("./later").then((m) => m.SpotHost));
const SpotLinkSheet = part(() => import("./later").then((m) => m.SpotLinkSheet));
const UnfinishedSpot = part(() => import("./later").then((m) => m.UnfinishedSpot));

export type { ShellProps } from "./shell/props";

/** (owner 2026-10-29) the map readied behind a landing's water: the whole box, unseen (painted, not shown) */
const BEHIND = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0 } as const;
/**
 * (T498) A HELD PANE: laid out at its final size, beside the screen rather than over the browse map's surface. (T508)
 * Its FINAL size: while held, the frozen tab bar still takes its row under the body, and a pane shown grows into it —
 * the water's map then framed its part again, visibly, after it was shown (emulator: map 334 → 389 dp, a second fit).
 * So the held pane (`heldStyle`) hangs `tabsH` below the body, the height it will have once shown.
 */
const heldStyle = (tabsH: number) => ({ ...BEHIND, bottom: -tabsH, transform: [{ translateX: 100_000 }] }) as const;
/**
 * (T717) THE BROWSE MAP KEPT UNDER A WATER's PAGE (`useBrowseKept`): unseen, at the size it has on the browse screen —
 * the water hides the tab bar, so the body grows by its row; a map stretched into it would be resized again on Back
 * (its surface rebuilt: a frame of nothing).
 */
const keptStyle = (tabsH: number) => ({ ...BEHIND, bottom: tabsH }) as const;


/** (T293) The room the bottom tab bar takes, kept clear by the walkthrough's card docked at the foot. */
const TAB_BAR_ROOM = 64;

/** (T254) How long low-bandwidth mode waits with nothing downloading before the map's bait & fly marks are fetched. */
const GEAR_QUIET_MS = 15_000;

/** (T2004) the key beside the map scrolls in its panel: nothing on the map caps it */
const OWN_ROOM = {};

export function Shell(p: ShellProps) {
  const { source, palette, theme, tiles, spots = [], onSaveSpot, weather, feed, photos, loader = null, locate = null,
          menuInfo, checkRelease = null, releaseNamed = null, hydat, updates = null } = p;
  const leaveGate = useRef<((fire: () => void) => boolean) | null>(null);
  const nav = useShellNav({ source, loader, systemBack: p.systemBack ?? null, initialRoute: p.initialRoute,
                           onRoute: p.onRoute, onPlaceNote: p.onPlaceNote, leaveGate });
  /** (T186) the map's region reports drive the web prefetch; undefined (a phone): the map is not asked. (T182) The
   *  Salmon / Bait & fly files wait for its idle start on the web (`settled`), so first paint fetches paint alone. */
  const [settled, setSettled] = useState(!(p.prefetch && loader));
  /** (T1746) A water's own map has drawn. On a link straight to a water no browse map reports its region, so nothing settled while the reader
   *  looked at it, and the map had no DFO closures to paint. It frees the closures' files only (`settled`), not the bait & fly marks this map does not draw. */
  const [ownMapDrawn, setOwnMapDrawn] = useState(false);
  // (T253) and the background tier after it: every file an unnamed-stream tap reads, the region in view first
  // (T254) LOW-BANDWIDTH MODE: the background tier holds, the idle tier fetches only the region's file (no core), and the
  // map's bait & fly marks wait for a quiet line (15 s with nothing downloading). (T737) While the reader downloads (a
  // tap's files: the net's activity), the background tier starts nothing new.
  const netState = useNet();
  const background = useBackgroundPrefetch(p.prefetch ? loader : null, { onEvent: p.prefetchLog ?? undefined,
                                                                         activity: netState.net?.activity ?? null });
  const lowNow = useRef(netState.mode.low);
  lowNow.current = netState.mode.low;
  useEffect(() => { background.scheduler?.signals({ lowData: netState.mode.low }); }, [background.scheduler, netState.mode.low]);
  // (T910) the web's unasked downloads wait for the page's load and a quiet spell (`shell/settle`)
  const onRegion = useReleasePrefetch(p.prefetch ? loader : null, () => setSettled(true), background.scheduler,
                                      () => lowNow.current, afterLoadQuiet);
  const quietLine = useNetQuiet(GEAR_QUIET_MS);
  // (T282) the parts loaded later (`part`): fetched once the line is quiet and the browser idle — so a later tap on
  // More, Conditions or a spot finds its code here. Not sooner: on a water's own page the chunk would compete with the
  // release files the hand-over waits for (any other start asked for it at once: startLink.web)
  const partsIdle = useIdleOnce(Platform.OS === "web" && quietLine);
  useEffect(() => { if (partsIdle) void preloadParts(); }, [partsIdle]);
  const { route, go, tab, frame, adding, openSpot, back, backLayers } = nav;
  // (T737, 2026-11-15) the open water's other regions (a Fraser part in Region 2: 3, 5, 7A) go first in the background
  // tier, behind what the reader is downloading — the page reads only its own part's region file
  const openItem = frame?.item ?? null;
  useWaterRegionsAhead(background.scheduler, loader, openItem);
  /*
   * EVERY SURFACE IS UNDER THE ONE BACK (app/BACK.md "Back, everywhere"): whatever the Shell returns — the spot,
   * the capture, the tabs and the water — is inside `BackLayerContext`, so a sheet, menu, confirm or step drawn
   * anywhere in it registers with the one back (`useBackLayer`) instead of falling back to its own close, which the
   * system back would go under.
   */
  const layered = (n: React.ReactNode) => <BackLayerContext.Provider value={backLayers}><MapGroundProvider value={ground}>{n}{layersSheet()}{linkedSpotSheet()}{pickSave.card}</MapGroundProvider></BackLayerContext.Provider>;
  /** The day the map's status colours answer for; null is today. */
  const [mapDay, setMapDay] = useState<Date | null>(p.initialDay ?? null);
  // (T1674) the one day never leaves the days the picker offers: a link's later day opens as today, and the app says so
  const validUntil = loader?.manifest?.regulations?.valid_until ?? null, onDayOutside = p.onDayOutside;
  useLayoutEffect(() => {
    if (!loader || !mapDay || !afterRange(dayRange(bcNow(), validUntil), mapDay)) return;
    setMapDay(null);
    onDayOutside?.();
  }, [loader, mapDay, validUntil]);   // eslint-disable-line react-hooks/exhaustive-deps -- the callback only says it
  // (T286) the waters on screen, their regulations read while the map is still (the Map tab, zoomed in)
  const regsPrefetch = useRegsPrefetch(loader, source, mapDay);
  /** (T41) the start link's page start, until the page it opened has applied it (a later water never sees it) */
  const [start, setStart] = useState<RegsStart | null>(p.regsStart ?? null);
  /** (T1038) the water a link's start is for (null: the web's start, the first water's page) */
  const [startFor, setStartFor] = useState<ItemId | null>(null);
  const [dayOpen, setDayOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  /** (T1378) which entries the one Layers sheet holds: a browse map's own, a water's (the ground and the shared switches), or the picker's (the ground alone) */
  const [sheetKind, setSheetKind] = useState<MapGroundKind>("browse");
  /** (T1378) the spot location picker is up over the maps: it is the map in front for the saved satellite's scene */
  const [picking, setPicking] = useState(false);
  /** (T173) The tapped fish obstacle mark's tile properties, while its sheet is up. */
  const [obstacle, setObstacle] = useState<Readonly<Record<string, unknown>> | null>(null);
  /** (T166) Whether the tidal water sheet is up (a tap on tidal water, no water under it). */
  /** (T292) The tapped not-fishing water's kind (`undefined`: no sheet; null: a tile with no kind), while its sheet is up. */
  const [notFishing, setNotFishing] = useState<NotFishingKind | null | undefined>(undefined);
  // (T275) the foot block's height, for the credits and scale above it
  const [footH, setFootH] = useState(0);
  const [areaH, setAreaH] = useState(0);
  const [areaW, setAreaW] = useState(0);
  /** (T508) the tab bar's height, last measured: the row a held pane will grow into once shown (`heldStyle`) */
  const [tabsRowH, setTabsH] = useState(0);
  /** (T839) at the desktop breakpoint the four tabs are a left rail (`NavRail`), not a bottom bar: no row under the body */
  const tabsRail = tabsAsRail(useLayoutClass());
  /**
   * (T856) on the map tabs at desktop width the see-through rail FLOATS over the map (which runs to the window's edge).
   * The WEB only: the web map takes the rail's width as its left inset (camera padding, scale bar); a native map does
   * not, so a wide native window (a tablet in landscape) keeps the rail in the layout, beside the map. This is the LIVE
   * route's answer; what is drawn while a pane is held is the last browse render's (`railOver`, below).
   */
  const railOverLive = Platform.select({ web: true, default: false }) && tabsRail && bottomBarShown(route)
    && (tab === "map" || tab === "conditions" || tab === "runs");
  const tabsH = tabsRail ? 0 : tabsRowH;
  // (T1189) the floating line's own height, told by the line: the © stands level with its last cell
  const [lineH, setLineH] = useState(0);
  /**
   * The camera survives leaving the map.
   *
   * Opening a water's sheet unmounts the map, so without this it remounted at HOME and a
   * reader who had panned to the Skeena came back to Chilliwack. A ref rather than state:
   * every pan would otherwise re-render the whole shell, and nothing on screen depends on
   * the camera except the map itself.
   */
  const ownCamera = useRef<Camera>(HOME);
  /** The water's map view keeps its own camera (P15), across waters, so the browse map's is left where it was. */
  const ownWaterCamera = useRef<Camera | null>(null);
  /** (T1957) was a camera held from before THIS mount: read before the line below puts this mount's own there, or every open says yes */
  const [heldCamera] = useState(() => !!p.cameraHold?.browse);
  // (T369 D12) held by the app when it asks (`cameraHold`): the refs outlive a recreated activity's remount
  const camera = p.cameraHold ? (p.cameraHold.browse ??= ownCamera) : ownCamera;
  const waterCamera = p.cameraHold ? (p.cameraHold.water ??= ownWaterCamera) : ownWaterCamera;
  /** (T1707) the browse map has been on screen this run: until then its camera is only the start value (`reportCamera`) */
  const browsed = useRef(false);
  if (route.mode === "browse") browsed.current = true;
  const search = useShellSearch({ source, nav, recentStore: p.recentSearches ?? null });
  const { searching, session, searchMemory, field } = search;
  // (T2004) held sideways, the foot of the Conditions and Facts maps is a panel beside the map; search has the whole window
  const winW = useWindowDimensions().width;
  const low = useLowWindow(), layoutWidth = useContext(LayoutWidthContext);
  const side = sidePanelOn({ low, width: winW, tabsRail, browse: route.mode === "browse" && !searching, tab });
  /**
   * (T904, owner 2026-11-19) the Conditions key is a CARD floating over the map at the desktop class (`LegendStrip` `card`),
   * centred and narrow: the map's scale bar, attribution and the gauge-only chip stay at the map's own bottom corners, beside
   * it, not lifted over it. Elsewhere the foot is a bar across the window and they sit above it.
   */
  const footInset = side ? 0 : mapFootInset(tabsRail, tab, footH);
  /** (owner 2026-10-29) the page started ON a water (a landing): the map is readied behind it once idle (below) */
  const [landed] = useState(() => !!p.arriveAt && p.initialRoute?.mode === "water");
  // ...and only once the water's own page is up (its start applied, `start` null): the map must not race the page's files
  const warm = useIdleOnce(landed && frame !== null && start === null);
  // (T269) a page started on (or at) a water: the map comes back framed on it
  // (T1010) a page started on a box (`?fit=`, a region page's link): the map opens framed on it
  // (T1900) a page started on a gauge's own page: the map behind it at that gauge, unless a camera is held from before (a remount)
  useEffect(() => {
    if (p.arriveAt) search.landOn(p.arriveAt);
    else if (p.fitAt) search.landOnBox(p.fitAt);
    else if (p.initialRoute?.mode === "water" && camera.current === HOME) {
      // (T1981) a page started on a creek with no name (a link, a reload): the map behind it at the point in its link
      const f = p.initialRoute.stack.at(-1);
      if (f?.item === null && f.at) search.landOnBox(creekBox(f.at));
    }
    else if (p.initialRoute?.mode === "gauge" && camera.current === HOME) search.landOnGauge(p.initialRoute.station);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on mount
  useEscapeBack(nav.back, nav.escapeBack && !searching);   // T214 item 2: on the desktop web Escape is Back (a no-op on a phone)
  /** One placeholder line, never cycled while on screen; a new one each return to the Map tab (T1401, below). */
  const [placeholder, setPlaceholder] = useState(() => placeholderFor(Math.random() * 1e6));
  /*
   * THE MAP RAIL (owner 2026-10-21): the Spots menu, the provisional pin a long press drops, and where "Show" sent the
   * map — `@app/ui` `useMapRail`. Every way of adding a spot ends in the route's `addSpot` at a point: one capture.
   */
  const rail = useMapRail(go, route);
  /** (T303) my location on the browse maps: asked on the button's tap, never before */
  const me = useMyLocation(locate, () => camera.current, searching || route.mode !== "browse");
  /** (T384) a plain open (no start link took it anywhere, no camera held from before) goes to the reader: read once */
  const [opensHere] = useState(() => opensAtMe(p.initialRoute, p.arriveAt ?? p.fitAt ?? p.regsStart ?? null, heldCamera));
  /** THE MENU (owner 2026-10-21): its pages, listed by the More tab (T48), mounted below as back layers (menu/MenuHost). */
  const menu = useMenu();
  /** the folders' file, opened once */
  const folderStore = useMemo(() => openFolders(), []);
  // (T1334) the folders on the Spots list; held here so an open folder is still open when a spot opened from it is closed
  const folderBook = useFolderBook(folderStore, spots, p.onPatchSpot, tab === "spots" && SPOTS_HERE);
  /*
   * HOW MUCH DATA IS IN HERE — read, never stated (rule 32): the figures are drawn by the search sheet (its total),
   * asked only while it is up (P11: on the release the counts open core, which a cold start does not fetch first).
   */
  const facts = useDataFacts(source, feed, searching);
  const counts = facts.state === "ready" ? facts.value.counts : null;
  const spotEdit = useSpotEdit(photos, openSpot);
  /*
   * THE SYNC STATE (owner 2026-10-22): when the flows were last published, whether a newer data release exists, and the
   * icon's refresh — ONE reading of the feed's age for the top bar's icon and More's Data block alike.
   */
  const syncState = useSync({ feed, release: loader?.release ?? null, checkRelease, named: releaseNamed, updates });
  /*
   * (T256) A START ON A REGULATIONS PAGE DRAWS THE PAGE FIRST, THE MAP AFTER: the map's status (paint, 0.7 MB) is not
   * asked until the page it opened is drawn (`start` applied) or the reader leaves the water — on one bar the page's own
   * files are not sharing the line with the map's (the boot did not wait for paint either: `setRegsFirstStart`).
   */
  const [statusHeld, setStatusHeld] = useState(() => holdsMapStatus(route, p.regsStart ?? null));
  // released once the page has applied its start, or the page is not in front (the water's Map or Conditions, another
  // screen): released for good (T345: a start on the water's Map held it for ever)
  useEffect(() => { if (statusHeld && !holdsMapStatus(route, start)) setStatusHeld(false); }, [statusHeld, start, route]);
  const col = useMapColouring({ source, feed, status: statusHeld ? null : p.status ?? null, pairing: p.pairing ?? null, tiles,
                                layerStore: p.layerStore, attribution: p.attribution, mapTab: nav.mapTab, mapDay,
                                searching, epoch: syncState.epoch, settled: settled || ownMapDrawn, gearSettled: settled && quietLine,
                                salmonOnDemand: !!(p.prefetch && loader),
                                runTiming: p.runTiming ?? null, stocking: p.stocking ?? null, depthCharts: p.depthCharts ?? null, runSpeciesStore: p.runSpeciesStore ?? null,
                                initialHorizon: p.initialHorizon ?? 0, startsAt: camera.current,
                                // (T1934) a desktop's search panel and Conditions card stand beside the map's middle, not across it
                                cover: { top: tabsRail ? 0 : topBarBottom(), bottom: footInset, width: side ? areaW - SIDE_PANEL : areaW, height: areaH },
                                // (T1189) the card's Info view asks the run timing the Info map asks: one load path
                                infoAsked: frame?.view === "info",
                                // (T1411) the corridors' scene follows the map in front (a water's page over the browse map)
                                frontMap: picking ? "pick" : route.mode === "water" ? "water" : "browse" });
  /** (T1378) the app's one ground, offered to the maps with no Layers button of their own (the spot location picker) */
  const ground = useMemo<MapGround>(() => ({
    basemap: col.mm.basemap, onImageryError: col.imagery.tileFailed, corridors: col.corridors.draw,
    open: (kind) => { setSheetKind(kind); setLayersOpen(true); }, noteCamera: (at) => col.corridors.noteCamera("pick", at), pick: setPicking,
  }), [col.mm.basemap, col.imagery.tileFailed, col.corridors]);
  // (T1540, owner 2026-12-12 "B: pick on the map") the Layers sheet's "Pick a water on the map", and its card over the map
  const closeLayers = useCallback(() => setLayersOpen(false), []);
  // (T1545) the tap is found by the map's own press, no card opens; the save window opens at once (an unnamed section's on the browse map)
  const reachOf = useMemo(() => (loader ? async (sid: SectionId) => reachPlace(await loadRegsStore(loader), loader, sid) : null), [loader]);
  const pickSave = usePickSave({ source, opener: nav.opener, closeSheet: closeLayers, palette, route, reachOf,
                                 bottom: tabsH + (route.mode === "water" ? 0 : footH) });
  /*
   * (T566, changed by T1303 B; owner 2026-12-07 "B: key moves at once") THE KEY MOVES AT ONCE, THE BUTTON WAITS. A Trout /
   * Salmon / Runs press re-lays out every tile on screen, and the map draws the previous colouring until it has
   * (`MapProps.onLookDrawn`). T566 held the key at the last drawn colouring; now the new tab's key shows in the tap's own
   * render and the map keeps the old colours until its word, while the pressed button says it is busy (`painting`, W46).
   */
  const lookStore = useHeldLookStore<{ col: typeof col; tab: typeof tab }>();
  // (T717) the colouring the browse map was last handed on the browse screen (below, `look`)
  const browseLook = useRef<{ col: typeof col; lookKey: string } | null>(null);
  const lookKey = JSON.stringify(col.mm.modes);
  // (T1369) the Spots and More tabs take the map's place: nothing is drawn there, so the key holds no old look across them
  lookStore.ask({ col, tab }, lookKey, !(route.mode === "browse" && (tab === "spots" || tab === "more")));
  // (T369 D10) the day and the Conditions horizon are the address's (and a recreated activity's): told on each change
  const tellAddress = useRef(p.onAddress);
  tellAddress.current = p.onAddress;
  useEffect(() => { tellAddress.current?.({ day: mapDay, horizon: col.pickedHorizon }); }, [mapDay, col.pickedHorizon]);
  /** (T385) the water header's Share: the same address (route + day + horizon) on the production site */
  const share = useShare(p.share ?? null, loader, route, { day: mapDay, horizon: col.pickedHorizon });
  const hasGaugePage = useGaugePageCheck(loader);
  const sharePorts = useMemo(() => ({ port: p.share ?? null, hasGaugePage }), [p.share, hasGaugePage]);
  /*
   * YOUR SPOTS ON EVERY MAP (owner 2026-10-22: "toggle our spots on and off in the layer menu"), while the Layers
   * sheet's Spots switch is on (default on); (T131) each a mark that opens its spot, drawn by the map (T316 `spot-marks`), the selected
   * one the rail's; a group no zoom parts opens the Spots list.
   */
  const spotsShown = col.layers.effective.pins.spots;
  const spotPoints = useMemo(() => spotPins(spots, spotsShown), [spots, spotsShown]);
  const spotLayer: MapSpots | undefined = spotPoints.length === 0 ? undefined : {
    points: spotPoints, selected: rail.selected, onOpen: rail.openPin, onList: rail.listSpots,
    // (T316) the marks are map layers, drawn in the spot tokens
    colours: palette.spot,
  };
  /** The SYNC ICON's state (`syncVM`): fresh, needs a refresh, checking — none when there is nothing to sync. */
  const sync = feed || checkRelease || updates
    ? syncVM({ feed: !!feed, feedFetchedAt: syncState.feedFetchedAt, checkedAt: syncState.checkedAt,
               checking: syncState.checking, newRelease: syncState.newRelease, tooOld: appTooOld(syncState.updates), now: clockNow(),
               ...(syncState.update ? { update: syncState.update } : {}) })
    : null;
  /** (T231) the red badge's tap: what could not be updated, and Retry; any other state's tap checks now */
  const [syncErrorOpen, setSyncErrorOpen] = useState(false);
  /** (T231) the bell opened by hand: its sync section and the in-season rows together */
  const [bellOpen, setBellOpen] = useState(false);
  const onSync = sync?.kind === "error" ? () => setSyncErrorOpen(true) : syncState.refresh;
  /*
   * (T1330) A DOWNLOADED RELEASE IS APPLIED BY RESTARTING THE APP, only when asked ("Apply now": the popup's, the bell's)
   * or on the app's return from the background (App); never by the Shell on its own while the reader looks at the map
   * (owner 2026-11-30). `safe`: nothing the reader is reading is open (a browse tab with no water, spot, capture or
   * search), which holds the popups back.
   */
  const safe = route.mode === "browse" && frame === null && openSpot === null && !adding && !searching;
  /*
   * (T263) THE BELL'S "DATA UPDATE" ROW: the release's state (waiting for Wi-Fi, downloading, ready).
   * "Download now" turns on large updates over mobile data (the sheet asked first); "Apply now" restarts the app onto it.
   */
  const releaseVM = releaseNoticeVM(syncState.updates?.release ?? null, Platform.select({ ios: true, default: false }));
  /*
   * (T390) THE BELL'S "APP UPDATE" SECTION: a newer app (gentle), or a release refused because it needs one (strong:
   * "New data needs the latest app"), with one Update button — Play's in-app update, the App Store page, or the staging
   * APK page (`p.appUpdater`). Checked on every opening and every return to the app, never offline.
   */
  // (T605 item 3) the same return also tells the shared clock: every "today" is re-read at once (`useResumed`)
  const resumed = useResumed();
  // (the hook itself is called below, once the first-run notice and the walkthrough it waits for are known: T888)
  const onReleaseAction = (kind: "download" | "apply") => {
    if (kind === "download") syncState.allowMetered?.(true);
    else p.onApplyUpdate?.();
  };
  const barBottom = topBarBottom();
  /*
   * (T230) THE PROVINCIAL IN-SEASON CHANGES: read once here and handed to every Regulations page (`InSeasonContext`:
   * the banners). Informational: nothing here changes an answer.
   * (T700) THE INBOX: this device's history of them (`useInSeasonInbox`) — the bell's in-season section and its unread
   * count; it opens by itself once for a notice not on the map yet (T230's notice, folded in). A row opens its water's
   * Regulations page at the notice, or its text in the inbox. (T694) the pages read its New / Updated marks.
   */
  // (T693) a notice matched to a water this release does not hold goes to the bell, reported (the store is the page's, shared)
  const holdsWater = useMemo(() => (loader ? async (item: string) => (await (await loadRegsStore(loader)).itemOrd(item)) !== null : null), [loader]);
  const inSeason = useInSeason(p.inSeason ?? null, syncState.inSeasonEpoch, loader?.manifest?.data_release ?? null, holdsWater);
  /** (T1794) the one reader (`useOpenAsk`, below), for what is read above it */
  const openNow = useRef<(a: OpenAsk) => void>(() => {});
  // (T1698) ...at the part the notice covers: the water's first part said "open" and did not show the notice
  const inboxOpensWater = useCallback((item: string, id: string) => {
    setBellOpen(false);
    openNow.current(askOfNotice(item, async () => (loader
      ? noticeParts(await loadRegsStore(loader), openLineReads(loader), inSeason.matched.find((c) => c.id === id), item) : null)));
  }, [loader, inSeason.matched]);
  // (T867) the release in use and the app's version, for the inbox's data / app update rows; a row opens the More tab
  // (its Data block) or What's new. (T1030) `changed`: how many waters the release says it changed, and `changedFrom`
  // the release it counted against — absent: null, and the row says nothing of it (rule 32; core says it only when this
  // device held that release)
  const manifest = loader?.manifest ?? null;
  const track = useMemo(() => ({
    release: manifest ? { id: manifest.data_release, day: manifest.published ?? null,
                          changed: manifest.changed_waters ?? null, changedFrom: manifest.changed_waters_from ?? null } : null,
    app: menuInfo?.appVersion ?? null,
  }), [manifest, menuInfo?.appVersion]);
  const inboxOpensUpdate = useCallback((kind: "data" | "app") => {
    setBellOpen(false);
    if (searching) go({ type: "search", open: false });
    if (kind === "app") menu.show("changelog");
    else nav.toTab("more");
  }, [searching, go, nav, menu]);
  const downloads = useCorridorDownloads();   // (T1549) the satellite downloads, in the bell
  const inbox = useInSeasonInbox(inSeason, p.inSeasonInbox ?? null, p.inSeasonSeen ?? null, inboxOpensWater, track, inboxOpensUpdate);
  // (T521) the DFO feed's rules on a water no curated binding knows: the bell's DFO section, counted with the rest
  const dfoNotice = useDfoNotice(p.salmonFeed);
  const dfoCheckedAt = useDfoCheckedAt(p.salmonFeed, loader);   // (T526) when DFO was last CHECKED: the Data line's age
  // (T236) the first-run notice (not legal advice) comes first: nothing else opens by itself while it is up
  const firstRun = useFirstRun(p.firstRun ?? null);
  // (T384) ...once the first-run notice is answered: the platform's prompt never comes up over it
  useOpenAtMe(me, locate, p.locationAsk ?? null, opensHere, !firstRun.open);
  /*
   * (T293) THE GUIDED WALKTHROUGH comes SECOND: held while the notice is up, and the in-season notice waits for it. It
   * starts on the Map tab (where its steps' controls are). (T984) It only points and describes: it reads nothing of the
   * app and does nothing to it (no route move, search, day, tab or mode), and its dim takes every touch. More -> Help
   * replays it from the Map tab.
   */
  const coach = useCoachRegistry();
  const onMapTab = route.mode === "browse" && tab === "map";
  /**
   * (T1401, owner 2026-12-04) a new placeholder line each time the Map tab comes back in front from any other tab, menu
   * or page. Only the hint changes: never while search is open or the field holds text (the angler is using it).
   */
  const wasOnMapTab = useRef(onMapTab);
  useEffect(() => {
    const returned = onMapTab && !wasOnMapTab.current;
    wasOnMapTab.current = onMapTab;
    if (returned && !searching && searchMemory.q === "") setPlaceholder((last) => nextPlaceholder(last, Math.random() * 1e6));
  }, [onMapTab]);   // eslint-disable-line react-hooks/exhaustive-deps -- only the edge matters, not the query
  // (T1794) WHAT IS ASKED FOR FROM OUTSIDE A SCREEN: a tapped link or notification, the bell's notice, a gauge's dot: one reader
  const { open: openAsk, linkedSpot, closeSpot, updateAsk } = useOpenAsk(p.ask ?? null, spotEdit.leaveGate, {
    opener: nav.opener, go, toTab: nav.toTab, afterClose: nav.afterClose, landOn: search.landOn, landOnBox: search.landOnBox,
    closeSearch: () => { if (searching) go({ type: "search", open: false }); }, closeSheets: () => closeSheets(),
    setDay: setMapDay, setHorizon: col.setHorizon, setStart: (regs, item) => { setStart(regs); setStartFor(item); },
    showAppUpdate: () => setBellOpen(true), say: (line) => p.onLinkNotice?.(line),
  });
  openNow.current = openAsk;
  const openDot = useCallback((station: StationId) => openAsk(askOfGauge(station)), [openAsk]);
  const guide = useGuide(p.walkthrough ?? null, firstRun.open || !onMapTab);
  /** (T230, T700) the bell's sheet is up: from the bell, or by itself once for an in-season notice not on the map yet
   *  (the same expression as `InSeasonNotice`'s `open`, below) */
  const bellUp = (inbox.open && !firstRun.open && !guide.open && !guide.pending) || bellOpen;
  // (T867) opening the inbox reads what it shows: this open's "New" is what was unread now
  const { shown: inboxShown } = inbox;
  // (T867 review) only when the sheet is in front: not under the walkthrough about to open
  const inboxInFront = bellUp && !guide.pending;
  useEffect(() => { inboxShown(inboxInFront); }, [inboxInFront, inboxShown]);
  /*
   * (T888) THE POPUP ON OPENING (a newer version, once; then the bell) waits behind the first-run notice, the walkthrough
   * (due or under way), the bell's sheet (open, or opening by itself for an in-season notice), and anything else up — `safe` (a water, a spot, search, a pin being added), a More page,
   * Layers, the date sheet, a tapped mark's sheet (obstacle, not-fishing, runs), the drop sheet, the sync error sheet — so
   * a late check or a return to the app never stacks its window over another. The bell's sheet shown while it is due
   * (`bell`: opened from the new-version notification, say) answers that version: closing the bell pops nothing.
   */
  const sheetUp = !safe || menu.state.page !== null || layersOpen || dayOpen || syncErrorOpen || obstacle !== null
    || notFishing !== undefined || rail.drop !== null;
  const popupsHeld = firstRun.open || guide.open || guide.pending || bellOpen || inbox.open || sheetUp;
  const appUpdate = useAppUpdate(p.appUpdater ?? null, p.appUpdateStore ?? null,
                                 // (T676 item 2) a release or a live feed this app is too old for: the same prompt
                                 { offline: netState.mode.offline, tooOld: appTooOld(syncState.updates),
                                   needs: appVersionNeeded(syncState.updates),
                                   ask: updateAsk, resume: resumed, held: popupsHeld, bell: bellUp, onStarted: p.onAppUpdateStarted });
  // (T1330) the downloaded-data popup: held back as the app-update popup is, and behind it while it is up
  const dataPopup = useDataUpdatePopup(syncState.updates?.release ?? null, popupsHeld || !!appUpdate?.popup);
  // (T2039) a spot that was being written when the phone ended the app: offered once nothing else is up
  const draftStore = useMemo(() => (SPOTS_HERE ? openSpotDraftStore() : null), []);
  const unfinished = useSpotDraft(draftStore, source, photos?.store, p.spotsReady ? spots : null,
                                  popupsHeld || !!appUpdate?.popup || !!dataPopup.popup || linkedSpot !== null, adding !== null);
  const appVM = appUpdate?.vm ?? null;
  const releaseCount = (releaseVM?.counts ? 1 : 0) + (appVM?.counts ? 1 : 0);
  // from the start, on the Map tab, with no water open and nothing typed in search
  const replayTour = () => { go({ type: "close" }); nav.toTab("map"); search.searchType(""); guide.reopen(); };
  /** (T466) the drop sheet (a pin down, Continue to come) is its own window: the card (its Resume chip) goes in it */
  const dropUp = route.mode === "browse" && rail.drop !== null;
  /** the walkthrough's card, over whatever is on screen (a spot and the capture included) */
  const guideCard = (
    <GuideCard guide={guide} palette={palette} registry={coach}
               top={(route.mode === "browse" && !adding && !openSpot ? topBarBottom() : 0) + 8}
               bottom={bottomBarShown(route) && !tabsRail ? TAB_BAR_ROOM : 0}
               left={tabsRail && bottomBarShown(route) ? NAV_RAIL.width : 0} />
  );
  /** (T293, T456) what the walk reads from the screens: the controls' places, their own state, and which water is its */
  const coached = (n: React.ReactNode) => (
    <CoachContext.Provider value={coach}>
      {n}
    </CoachContext.Provider>
  );
  /** (T1572) a shared spot's link: "Add this spot to your spots?" — nothing is saved before the reader says yes. Drawn by `layered`, so it
   *  shows over whatever is open (a spot's page, the add flow), not only over the maps. */
  const linkedSpotSheet = () => (
    linkedSpot && screen("sheet", "spot-link", (
        // (T1700) each link opened is a fresh question: one link's "Spot added" is never said of the next
        <SpotLinkSheet key={linkedSpot.n} spot={linkedSpot.spot} duplicate={linkedSpot.spot !== null && hasSameSpot(spots, linkedSpot.spot)} palette={palette} tiles={tiles} theme={theme}
                       onClose={closeSpot} stay={!!(adding || spotEdit.edit || spotEdit.visitEdit)}
                       onAdd={async () => {
                         if (!linkedSpot.spot || !onSaveSpot) return;
                         const saved = spotFromSharedLink(linkedSpot.spot);
                         await onSaveSpot(saved);
                         // (T1572 review, P01) the reader's own work is open (a new spot, an edit): it stays; the sheet says "Spot added"
                         if (adding || spotEdit.edit || spotEdit.visitEdit) return;
                         closeSpot();
                         go({ type: "savedSpot", id: saved.id });
                       }} />), () => closeSpot())
  );
  const withGuide = (n: React.ReactNode) => coached(<View style={{ flex: 1 }}>{n}{guideCard}</View>);

  const viewing = openSpot === null ? null : spots.find((s) => s.id === openSpot) ?? null;
  // T51: the open spot against the coming days — the feed the rest of the app reads, and the weather port; asked
  // again when the device comes back online
  // (T294) the visit the page shows (null: the latest): the strip compares with it while no visit is rated, and the
  // day's flow is that visit's
  // (T1317 E) a spot with no visit shows none: no visit's flow, nothing to compare with
  const shownVisit = viewing && viewing.visits.length > 0 ? visitSpot(viewing, spotEdit.shownVisit) : null;
  const like = useLikeVisit(viewing, { weather, feed }, p.likeStore, Date.now, connectivity, shownVisit?.visitId ?? null,
                            useSpotRules(loader, viewing));
  // (T819 item 7) the open spot names its gauges from the release's stations (read once; codes until they arrive)
  const stationNames = useStationNames(viewing ? source : null);
  // T170: the visit day's own flow, and the action that asks for it (waits offline, asks again when back)
  const dayFlow = useDayFlow(shownVisit, p.onDayFlow, connectivity);
  const withInSeason = (n: React.ReactNode) => (
    <InSeasonContext.Provider value={inSeason}>
      <InSeasonInboxContext.Provider value={inbox.reads}>{n}</InSeasonInboxContext.Provider>
    </InSeasonContext.Provider>);
  // (T498) A PANE OPENED OVER THE MAP IS BUILT HIDDEN and shown whole (`shell/paneReveal.ts`): held only when the last
  // screen committed was the browse body (a map or a list tab), never over a spot or the add flow, never at a landing.
  // (T508) Every view on a phone: the Conditions and Map views wait for their own live maps to draw too (`holdViews`)
  const browseShown = useRef(false);
  // (T1194, review 2026-11-27) a PAGE IS OPEN OVER THE BROWSE MAP: a water's (the frame) or a gauge's own page. Either keeps the map mounted under it
  // (unseen), so Back shows it as it was, never rebuilt (tiles, colours, a new GL context)
  const pageOpen = frame !== null || route.mode === "gauge";
  // (T1929) a water whose loading page was up opens in its place: held, the map would come back between the two
  const openingUp = useRef(false);
  const pane = usePaneHold(frame !== null && !nav.carrying, browseShown.current && !openingUp.current && !!frame && holdsView(frame.view));
  // (T717) and the browse map it was opened over stays mounted under it (hidden), so Back shows that map, drawn
  const browseKept = useBrowseKept(pageOpen, browseShown.current);
  // (T1506) on a phone the card's Facts map slot is a window onto this kept map (`shell/factsWindow.ts`)
  const browseRef = useRef<ComponentRef<typeof View>>(null);
  const factsWin = useFactsWindow({ browseKept, camera, browseRef, on: FACTS_WINDOW_ON, front: !pageOpen });
  // (T1629) and the slot STANDING: a view that leaves Facts hides the browse map in the same commit as the slot goes (not a step later)
  const winClaimed = useFactsWindowClaimedBy(factsWin.store);
  // (T1629, owner "A: hold the card") a close asked while the window stands is held: the card stays as it is, the browse map under its slot takes the reader's view
  leaveGate.current = factsWin.leave;
  const winOpen = (factsWin.win?.open === true || factsWin.leaving) && pageOpen && winClaimed;
  // (T1629, Mac device run 2026-12-18: after x "a frame of the browse map zoomed in, in the Facts look") LEAVING FACTS, the browse map is
  // covered from the commit the slot goes (the window still at the lake, `leaving`) until Back's restore is drawn (`restoring`)
  // (and while the held close waits: the slot shows the cover, never the browse map changing under it)
  const winCovered = (factsWin.win?.open === true && !winOpen) || factsWin.restoring || (factsWin.leaving && pageOpen);
  // (T1532, T1534 A) the map's credits row stands over the foot (`creditsBottom`: a desktop's bar only); held while a page is open, as
  // `footH` is (T717)
  const creditsHeld = useRef(0);
  // (T1532, the logo on the scale bar at text 1.3) THE CEILING: the row never rises past the top controls (the bar, the corner, the scale,
  // `scaleFoot`; the rail) and MAP_EDGE under them; the open key's card is capped to fit under it (`keyCardMax`) and scrolls inside
  const [cornerH, setCornerH] = useState<number | undefined>(undefined);
  const [overH, setOverH] = useState<number | null>(null);
  const [noticesH, setNoticesH] = useState(0);
  const { fontScale } = useWindowDimensions();
  const [railFoot, setRailFoot] = useState(0);
  const ceiling = creditsCeiling(areaH, topControlsFoot(scaleFoot(barBottom, cornerH, fontScale), railFoot,
                                                          noticesH > 0 ? barBottom + NOTICES_BELOW_BAR + noticesH : 0));
  const keyRoom = useMemo(() => ({ max: keyCardMax(ceiling, footH, overH), onOver: setOverH, ...(ceiling !== undefined ? { overBar: ceiling - lineH } : {}) }),
                          [ceiling, footH, overH, lineH]);
  const onTop = useCallback((part: MapTopPart, px: number) => { if (pageOpen) return; if (part === "corner") setCornerH(px); else setRailFoot(px); }, [pageOpen]);
  if (!pageOpen) {
    const lift = side ? 0 : creditsBottom(tabsRail, footH, lineH);
    creditsHeld.current = ceiling === undefined ? lift : Math.min(lift, ceiling);
  }
  // (T716) the tap's cue (`@app/ui` pressCue.ts): lit by the browse map's host, out once the map is back in front
  const tapCue = useMemo(() => pressCueStore(), []);
  useEffect(() => { if (frame === null) tapCue.drop(); }, [frame === null, tapCue]);   // eslint-disable-line react-hooks/exhaustive-deps
  // (T716) a tap's open starts at the finger's lift, through the one opener, and its pane waits for the click
  const tapNav = useRef({ opener: nav.opener, route, go });
  tapNav.current = { opener: nav.opener, route, go };   // read when a lift goes unclicked, renders after its open
  const tapOpen = useMemo(() => tapAhead({
    cue: tapCue,
    open: (sid, at, view) => tapNav.current.opener.tap(Number(sid) as SectionId, at, view),
    dropLookup: () => tapNav.current.opener.cancel(),
    back: () => tapNav.current.go({ type: "back" }),
    stillOpen: (sid) => { const r = tapNav.current.route; return r.mode === "water" && r.stack.length === 1 && r.stack[0]!.tapSid === Number(sid); },
  }), [tapCue]);
  const tapAwaiting = useTapAwaiting(tapOpen);
  // (T1929) the page of a water still being looked up; not before the click: a double tap zooms and opens nothing
  const opening = tapAwaiting ? null : nav.opening;
  openingUp.current = opening !== null;
  const closeOpening = nav.opening?.onClose;
  const stopOpening = useCallback(() => { closeOpening?.(); tapCue.drop(); }, [closeOpening, tapCue]);
  // (T1687, web) the controls of the map kept under an open page are out of the keyboard's and a screen reader's way too: Tab
  // went through seven unseen map buttons before "Back". Never while a tap or the Facts window still needs the map
  useInert(browseRef, opening !== null || (pageOpen && !pane.holding && !winOpen && !tapAwaiting));
  // (T1556) a gauge tap rings its dot; the ring goes out when the gauge page is not on top (Back / close)
  const gaugeLit = useMemo(() => gaugeLitStore(), []);
  useEffect(() => { if (route.mode !== "gauge") gaugeLit.drop(); }, [route.mode === "gauge", gaugeLit]);   // eslint-disable-line react-hooks/exhaustive-deps
  // (T717) put out once the pane is shown, too: the map is kept under the page, and Back shows it as it was before the tap
  useEffect(() => { if (frame !== null && !pane.holding) tapCue.drop(); }, [frame !== null && !pane.holding, tapCue]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the pane built for a lift stays hidden until its click: one more part of the held pane still coming
  // (test bed only, `__tapShowAtLift`: T716 item 3, measured, NOT the app's behaviour) no wait for the click
  const atLift = !!(globalThis as { __tapShowAtLift?: boolean }).__tapShowAtLift;
  useEffect(() => (pane.hold && tapAwaiting && !atLift ? pane.hold.wait() : undefined), [pane.hold, tapAwaiting, atLift]);
  // (T716, test bed only) the open probe's `shown`: the commit in which the water's pane is on screen (held or not)
  const paneShown = frame !== null && !pane.holding;
  useEffect(() => {
    if (!paneShown || !openProbe.on()) return;
    openProbe.mark("shown");
    openProbe.endOnFrame("shownFrame");
    // (T716) and as an instant on the next frame (`[shown]`): the bench reads tap → page shown off the device clock,
    // whichever of the lift or the click the open started from
    openProbe.instantOnFrame("shown");
  }, [paneShown]);
  // (T498) while a pane is held, the screen is the one the reader left, AS IT WAS: the elements of the last browse
  // render (the map, and the search bar, the map's foot and the tab bar over it), so the route's change (a search
  // consumed, the water's fit, the bars a water hides) reaches none of them under the hold — the screen changes once
  // (T856) with whether the rail floated over that render's map: the held map keeps its box and its left inset
  const lastBrowse = useRef<{ map: React.ReactNode; top: React.ReactNode; foot: React.ReactNode; tabs: React.ReactNode;
                              railOver: boolean; side: boolean } | null>(null);
  const browseNow = !pageOpen && !viewing && !(adding && onSaveSpot);
  /**
   * (T1164) EVERY SCREEN IS MOUNTED THROUGH THIS: a fault while one is drawn ends that screen only (its own line, Try again,
   * Go back; reported), and the shell around it stays whole. `tools/screen-boundary.test.ts` fails a screen mounted
   * without it. `key` resets the screen when the tab or the water changes.
   */
  const screen = (name: ScreenName, key: string, node: React.ReactNode, goBack?: () => void, placing?: "top" | "bottom") => (
    <ScreenBoundary screen={name} resetKey={key} palette={palette} goBack={goBack} placing={placing}>{node}</ScreenBoundary>);
  /** (T1164) the sheet block's Close, when a sheet's own fault is shown: every sheet the Shell holds open is put away. (T1964)
   *  So they are before a tapped alert, link or notice opens */
  const closeSheets = () => {
    setLayersOpen(false); setDayOpen(false); setObstacle(null); setNotFishing(undefined);
    setSyncErrorOpen(false); setBellOpen(false); menu.closePage(); rail.cancelDrop();
    if (bellUp) inbox.close();   // one that waits to open by itself (the first run, the walkthrough) still does
  };
  useEffect(() => { browseShown.current = browseNow; });
  /** (T1378) THE ONE LAYERS SHEET, for every screen the Shell returns (browse, a water, an open spot, the add page's map pick): `layered` mounts it */
  const layersSheet = () => screen("sheet", "layers", (
    // G1: an open sheet is a back layer — every platform's back closes it before it pops the route
      <LayersSheet open={layersOpen} onClose={() => setLayersOpen(false)} palette={palette}
                   vm={sheetKind === "picker" ? col.groundLayers : sheetKind === "water" ? col.waterLayers : col.sheetLayers}
                   // (T1501, owner 2026-12-11) every tile is chosen, Corridors too: it never jumps to Offline maps
                   onChoose={col.onChooseLayer}
                   // (T293) while the sheet is up the walkthrough's card is drawn in its window (a Modal is on top)
                   overlay={layersOpen && guide.open ? guideCard : undefined} onPick={pickSave.onPick} />
  ));
  /** THE MENU'S PAGES, for the browse screens, a water and (T1926) an open spot, whose "Report a problem" opened nothing until the reader went back */
  const menuSheets = () => screen("sheet", "menu", (
    <ShellSheets nav={nav} col={col} rail={rail} menu={menu} palette={palette} loader={loader} menuInfo={menuInfo} source={source} depthCharts={p.depthCharts}
                 mapDay={mapDay} theme={theme} onWalkthrough={replayTour} sync={syncState}
                 // (T466) the drop sheet is its own window: the walk's card is drawn in it while it is up
                 dropOverlay={dropUp && guide.open ? guideCard : undefined}
                 // (T352) where the map was looking, read at this render (a report freezes it when it opens): the water's
                 // own map while it is in front, else the browse map's
                 camera={reportCamera(frame?.view === "map" ? waterCamera.current : null, camera.current, browsed.current)} />
  ), closeSheets, "bottom");
  if (viewing && !adding)
    return layered(withGuide(<>
      {screen("spot", viewing.id, <SpotHost viewing={viewing} spotEdit={spotEdit} nav={nav} palette={palette} camera={camera} like={like}
                dayFlow={dayFlow} photos={photos} onSaveSpot={onSaveSpot} onPatchSpot={p.onPatchSpot} onDeleteSpot={p.onDeleteSpot}
                onRefreshSpots={p.onRefreshSpots} refreshing={p.refreshing} refreshNone={p.refreshNone} show={rail.show}
                tiles={tiles} theme={theme} locate={locate} names={stationNames}
                onAddVisit={rail.addVisit} onReport={(w) => menu.report(w, null)} sharePort={p.share ?? null} folders={folderStore}
                // a visit's changed day reads the record again the way adding a spot reads the water
                visitSources={{ source, weather, feed,
                                history: { ...(hydat ? { hydat } : {}),
                                           ...(connectivity.watches ? { online: connectivity.online } : {}) } }} />, back)}
      {menuSheets()}</>));

  if (adding && onSaveSpot)
    return layered(withGuide(
      screen("newSpot", "add", <AddSpot contact={menuInfo?.contact ?? null} source={source} weather={weather} tiles={tiles} palette={palette} photos={photos}
                   // started at a point (a long press): step 2 with the pin down; a visit to a saved spot (its page's
                   // "Add a visit"): step 3, and back returns to that page (route `visitOf`)
                   at={adding.at} visitOf={adding.visitOf} spots={spots} locate={locate} lastFix={me?.fix ?? null}
                   loadFolders={() => folderStore.load()} resume={unfinished.resume} draftStore={draftStore}
                   // So the spot freezes the ESTIMATE the reader was looking at,
                   // not just the matched station's own number.
                   feed={feed}
                   // Q161: a trip on an earlier day is read from that day's record (HYDAT when online)
                   history={{ ...(hydat ? { hydat } : {}),
                              ...(connectivity.watches ? { online: connectivity.online } : {}) }}
                   theme={theme} camera={camera.current}
                   onCancel={back} leaveGate={spotEdit.leaveGate}
                   onAllSpots={() => go({ type: "tab", tab: "spots" })}
                   // awaited: a rejection reaches the page, which shows it and stays open (P01)
                   // saved: the spot itself, on the Spots tab (T819 item 12: back is the list it is in, not the map)
                   onSaved={async (s) => {
                     await onSaveSpot(s);
                     go({ type: "savedSpot", id: s.id });
                   }}
                   // (T1658) a visit to a saved spot is added to the spot as the store holds it when the water has been read
                   onVisitSaved={async (id, change) => {
                     if (!p.onPatchSpot) throw new Error("a visit cannot be saved here: no spot store to change");
                     await p.onPatchSpot(id, change);
                     go({ type: "savedSpot", id });
                   }} />, back)
    ));

  // (T369 D8) a new release applied with a water open: the water says it is updating while it is carried to the same
  // place in the new data (`useShellNav`'s `carrying`), never drawn from the old release's part indexes
  const water = frame !== null && nav.carrying
    ? <LoadingState palette={palette} size={110} label={WATER_SCREEN_WORDS.updating} shown
                    style={{ flex: 1, alignItems: "center", justifyContent: "center" }} />
    : frame !== null
    ? screen("water", String(frame.item), <WaterModeHost frame={frame} nav={nav} col={col} source={source} palette={palette} loader={loader} tiles={tiles}
                     theme={theme} feed={feed} rail={rail} spotLayer={spotLayer} camera={camera}
                     waterCamera={waterCamera} fishImages={p.fishImages}
                     mapDay={mapDay} onDay={setMapDay}
                     // (T1297) the Info tab's "Show on map": the browse map framed on a box, as a region page's "Open the map" does (line ~419)
                     onShowBox={(box) => { go({ type: "close" }); nav.toTab("runs"); nav.afterClose(() => search.landOnBox(box)); }}
                     // (T1378) the water map's Layers button: the water's own sheet (the ground rows alone: Map / Satellite / Corridors, T1825)
                     onLayers={() => { setSheetKind("water"); setLayersOpen(true); }}
                     // (T1266) a tap before the map is painted is not its first report
                     onMapDrawn={settled ? undefined : (from) => { if (from !== "tap") setOwnMapDrawn(true); }}
                     start={startForFrame(start, startFor, frame.item)} onStarted={(spent) => setStart((held) => startSpent(held, spent))} />, back)
    : null;
  /*
   * (owner 2026-10-29) THE MAP MADE READY BEHIND A LANDING: a page that started on a water (a `/water/<slug>` page) has
   * no map under it, so back used to wait for the map to mount, fetch and colour. Once the page has gone idle the map
   * is mounted behind the water, unseen and untouchable, at the water's own framing (`landOn`'s arrival): its tiles and
   * colours load then, and back shows it painted — the same map, not a new one. Only for a landing: a water tapped from
   * the map, and an ordinary start, are as before.
   */
  /*
   * (T717) UNDER A PAGE, THE KEPT MAP STAYS AS IT WAS LEFT: the colouring is computed for the map in front, and while a
   * water is open that is the water's own map (`nav.mapTab` is "map" in water mode) — handed to the kept Conditions map,
   * it was restyled in Standard colours under the page, then back to Conditions after Back (emulator: 876 ms of the wrong
   * colours, `back-flash` conditions). So the kept map is handed the colouring of the last browse render; Back hands it
   * the live one again (the same, unless a feed moved meanwhile).
   */
  if (!pageOpen) browseLook.current = { col, lookKey };
  const look = !pageOpen ? { col, lookKey } : browseLook.current ?? { col, lookKey };
  const browseLive = !pageOpen || (landed && warm) || browseKept
    ? screen(tab, tab, <BrowseHost nav={nav} col={look.col} search={search} rail={rail} palette={palette} theme={theme}
                  themeName={p.themeName} onTheme={p.onTheme} tiles={tiles} camera={camera} onCamera={p.onCamera} insetTop={barBottom} insetBottom={mapBottomInset(tabsRail, footInset, lineH)} creditsBottom={creditsHeld.current}
                  spots={spots} spotsShown={spotsShown} spotLayer={spotLayer} spotsError={p.spotsError} folderBook={folderBook}
                  onRefreshSpots={p.onRefreshSpots} refreshing={p.refreshing} refreshNone={p.refreshNone} me={me} photos={photos}
                  loader={loader} syncState={syncState} dfoCheckedAt={dfoCheckedAt} sync={sync} appLine={appVM?.strength === "strong" ? appVM.text : null} onSync={onSync} menu={menu} menuInfo={menuInfo} mapDay={mapDay} regsPrefetch={regsPrefetch}
                  onDay={setMapDay} onOpenDay={() => setDayOpen(true)}
                  onSaveSpot={onSaveSpot} onLayers={() => { setSheetKind("browse"); setLayersOpen(true); }} onRegion={onRegion}
                  onObstacle={setObstacle} onNotFishing={setNotFishing} onGauge={openDot}
                  lookKey={look.lookKey} look={lookStore as HeldLookStore<unknown>} cue={tapCue} gaugeLit={gaugeLit} tap={tapOpen} factsWin={factsWin.win}
                  onRestoreDrawn={factsWin.restoring ? factsWin.restoreDrawn : undefined}
                  // (T856) the map kept under a page keeps the inset it was left with (T717), so Back moves nothing
                  railOver={!pageOpen ? railOverLive : lastBrowse.current?.railOver ?? railOverLive} />)
    : null;

  /** (T48) The top bar — the search field, the sync icon and the bell — is the maps': on Map, Conditions and (T261)
   *  Runs while browsing, so the bell is where it always is on every map. */
  const topBar = route.mode === "browse" && (tab === "map" || tab === "conditions" || tab === "runs");
  // the legend is the map's caption: while search's sheet is over the map it captions nothing in view
  // (T566) for the tab and colouring the key is held at — and only while a map tab is in front (no map: no key)
  const mapTabShown = tab === "map" || tab === "conditions" || tab === "runs";
  const showLegendFor = (t: typeof tab, c: typeof col) => route.mode === "browse" && !searching && mapTabShown
    && (t === "conditions"
        || (t === "map" && (c.layers.water.drawn !== "regulations" || c.statusOk)));

  const chromeLive = {
    top: screen("search", "top", (
      <>
        {topBar && (
          <TopBar ref={field} palette={palette} placeholder={placeholder} sync={sync} onSync={onSync}
                  // (T231, owner 2026-10-28) one bell: the unread in-season notices (T700), and the updates that failed
                  notices={{ count: inbox.count + dfoNotice.count + col.standing.bell.length + syncState.failed.length + releaseCount,
                             label: bellLabel([...col.standing.bell.map((n) => n.text.replace(/\.$/, "")), inbox.label, dfoNotice.label], syncState.failed.length, releaseVM?.counts ? releaseVM : null,
                                              appVM?.counts ? appVM : null),
                             onPress: () => setBellOpen(true) }}
                  open={searching}
                  query={searchMemory.q} onQuery={search.searchType}
                  onOpen={search.onFieldFocus}
                  onClose={search.closeToField}
                  // (T858) the web's arrows and Enter in the list; nothing on a phone
                  onListKey={search.keys.onKey} fieldA11y={search.keys.field} />
        )}
        {topBar && (
          <SearchSheet open={searching} top={barBottom} palette={palette} session={session} pick={searchMemory.pick}
                       onAct={search.searchAct}
                       // the one way out of search into a water: the one opener, with the view this map puts in front;
                       // it consumes the search, so back lands on the map at the water (owner 2026-10-22 late)
                       onOpenWater={search.openSearched}
                       // (T927) a boundary place: its water, opened at the part holding the place
                       onOpenPlace={search.openAtPlace}
                       onClose={search.closeToField}
                       statusIndex={col.statusIndex} source={source} salmon={col.salmonFacts} salmonView={tab === "map" && col.regsLayer === "salmon"} day={mapDay} total={counts?.waters}
                       recents={search.recents.list} onRecent={search.pickRecent} onClearRecents={search.recents.clear}
                       active={search.keys.active}
                       // (T1482) a typed point's "Add a spot here": the add flow at that point
                       onAddSpot={rail.addAt} />
        )}
      </>
    ), search.closeToField, "top"),
    foot: screen("key", "foot", (
      <>
          {/* (T1303 B) the key of the tab asked for, shown at once; the busy button (`look`) is the wait */}
          <HeldKey store={lookStore}>{({ col: keyCol, tab: keyTab }) => (
            <MapFoot col={keyCol} tab={keyTab} legend={showLegendFor(keyTab, keyCol)}
                     info={route.mode === "browse" && mapTabShown && keyTab === "runs" && !searching}
                     palette={palette} theme={theme} mapDay={mapDay} look={lookStore as HeldLookStore<unknown>} fishImages={p.fishImages}
                     bottom={footInset} onLine={setLineH} />
          )}</HeldKey>
      </>
    ), undefined, "bottom"),
    tabs: bottomBarShown(route)
      ? (tabsRail ? <NavRail active={tab} palette={palette} onChange={nav.toTab} />
                  : <TabBar active={tab} palette={palette} onChange={nav.toTab} />)
      : null,
  };
  if (!pageOpen) lastBrowse.current = { map: browseLive, ...chromeLive, railOver: railOverLive, side };
  const held = pane.holding ? lastBrowse.current : null;
  // (T856) the rail floats as the chrome DRAWN says: held, the last browse render's (its rail over its map, which keeps
  // its box and its left inset), not the live route's — a water's route has no bar, and the held map shrank by the rail
  const railOver = held ? held.railOver : railOverLive;
  const sideDrawn = held ? held.side : side;
  // (T717) held: the last browse render's map element (the same map, kept mounted; its props as they were)
  const browse = held ? held.map : browseLive;
  const chrome = held ?? chromeLive;
  const browseView = browse && (
    // (T498) while a pane is held the map stays on screen, untouchable, until the pane is shown whole. NEVER COLLAPSED
    // (Fabric): a layout-only wrapper is flattened away, and the hold's pointerEvents made it a real view — the map was
    // re-parented into it, its surface torn down: black, then grey, for every hold (emulator)
    <View key="browse" ref={browseRef} collapsable={false}
          // (T2004) a map kept under a page keeps the room it had beside its panel, until the phone is turned upright
          style={!pageOpen || pane.holding ? { flex: 1, marginLeft: sideDrawn ? SIDE_PANEL : 0 } : winOpen ? { ...keptStyle(lastBrowse.current?.tabs ? tabsH : 0), opacity: 1, backgroundColor: palette.tint } : { ...keptStyle(lastBrowse.current?.tabs ? tabsH : 0), ...(lastBrowse.current?.side && low && winW >= SIDEWAYS_MIN ? { marginLeft: SIDE_PANEL } : null) }}
          // (T716) …except while a lift's open waits for its click: a second tap (a double tap: MapLibre's zoom) must
          // still reach the map, or the detector, seeing none, confirms the first as a click and the water opens
          pointerEvents={!pageOpen || tapAwaiting || winOpen ? "auto" : "none"} aria-hidden={pageOpen && !pane.holding && !winOpen}>
      <MapTopContext.Provider value={onTop}>{browse}</MapTopContext.Provider>
      {winCovered && !pane.holding && <FactsWindowCover palette={palette} testID="browse-restore-cover" />}
    </View>
  );
  const waterView = water && (
    <View key="water" collapsable={false} style={pane.holding ? heldStyle(held?.tabs ? tabsH : 0) : { flex: 1 }} pointerEvents={pane.holding ? "none" : winOpen ? "box-none" : "auto"}
          aria-hidden={pane.holding}>
      <FactsWindowContext.Provider value={browseKept ? factsWin.store : null}>
        <MapLayerContext.Provider value={1}><PaneReadyContext.Provider value={pane.hold}>{water}</PaneReadyContext.Provider></MapLayerContext.Provider>
      </FactsWindowContext.Provider>
    </View>
  );
  // (T1194) a gauge's own page, over the kept Conditions map (`GaugeScreen`); Back returns to the map as it was
  const gaugeView = route.mode === "gauge" && (
    <View key="gauge" collapsable={false} style={{ flex: 1 }}>
      {screen("gauge", route.station, <GaugeScreen key={route.station} station={route.station} source={source} loader={loader} palette={palette} theme={theme} feed={feed}
                onBack={back} onOpenWater={(item) => void nav.opener.served(route.station, item as ItemId)}
                // (T1560, T1683) its water's card, at the stretch it stands on, this gauge chosen; the gauge page left first, so Back is the map
                onOpenHome={() => nav.opener.gauge(route.station)} />, back)}
    </View>
  );
  const topLeft = railOver ? NAV_RAIL.width : sideDrawn ? SIDE_PANEL : 0;
  const body = <View style={{ flex: 1 }}>{browseView}{waterView}{gaugeView}</View>;
  return layered(withInSeason(coached(<>
    {/* a regulations tab's "Report a problem with this page" reads the menu from here (menu/ReportLink) */}
    <MenuContext.Provider value={menu}>
    <SharePortContext.Provider value={sharePorts}>
    <View style={{ flex: 1, backgroundColor: palette.card, flexDirection: tabsRail && !railOver ? "row" : "column" }}>
      {/* (T839) the desktop's left rail: the map and its bars start to its right; held with the rest while a pane is held */}
      {tabsRail && <View collapsable={false} pointerEvents={held ? "none" : "auto"} style={{ flexDirection: "row", ...(railOver ? { position: "absolute", left: 0, top: 0, bottom: 0, zIndex: 3 } as const : {}) }}>{chrome.tabs}</View>}
      <View style={{ flex: 1 }}>
      {/* (T1314, owner 2026-11-30 "A: strip under the search bar") the notices on the map's tabs are an OVERLAY under the search
          bar, taking no layout height: the map never resizes or jumps when one comes or goes. Anywhere else (a water's page, More)
          they stay a row above the screen. Two at once stack in the one strip. */}
      {!topBar && <View style={railOver ? { marginLeft: NAV_RAIL.width } : undefined}><PairBanner col={col} palette={palette} /></View>}
      {/* (T254) a slow or missing line, said once over everything: "Slow connection — showing what we have" */}
      {!topBar && <View style={railOver ? { marginLeft: NAV_RAIL.width } : undefined}><NetBanner palette={palette} onPress={() => nav.toTab("more")} /></View>}
      {/* (T1532) the map's area: its height under the credits' ceiling (`creditsCeiling`), measured on the browse screen only, as `footH` is */}
      <View style={{ flex: 1 }} onLayout={(e) => { if (!pageOpen) { setAreaH(Math.round(e.nativeEvent.layout.height)); setAreaW(Math.round(e.nativeEvent.layout.width)); } }}>
        {topBar && <MapNotices col={col} lapsed={regsLapsedMap(loader?.manifest?.regulations?.valid_until, clockNow())}
                                palette={palette} top={barBottom + NOTICES_BELOW_BAR} left={topLeft} onHeight={setNoticesH} onNet={() => nav.toTab("more")} />}
        <EdgeBack drag={nav.edge}>
          <WaterViewsContext.Provider value={nav.waterViews && share ? { ...nav.waterViews, share } : nav.waterViews}>
            {/* Regulations and Conditions take the swipe anywhere on them (the Conditions maps and chart shielded),
                Map from its header only (the canvas pans) — see `waterViews` */}
            {/* (T37) the regs sheet is a back layer too: back closes it before it leaves the water */}
            <BackLayerContext.Provider value={backLayers}>{body}</BackLayerContext.Provider>
          </WaterViewsContext.Provider>
        </EdgeBack>
        {/*
          * (T48) search over the SAME map: the sheet rises over it, and the field is drawn over both. The field comes
          * FIRST in the page (T69): Tab reaches the bar, then the results panel under it — the order the eye reads;
          * its zIndex keeps it painted over the sheet and the dim.
          */}
        {/* (T498) held, the frozen bars take no press (their handlers are the last browse render's); one wrapper always,
            so the hold neither mounts nor remounts them */}
        <View collapsable={false} style={{ position: "absolute", left: topLeft, right: 0, top: 0, bottom: 0, zIndex: 2 }}
              pointerEvents={held ? "none" : "box-none"}>
          <AreaWidthContext.Provider value={topLeft === SIDE_PANEL ? winW - SIDE_PANEL : null}>{chrome.top}</AreaWidthContext.Provider>
        </View>
        {/* (T275) THE FOOT OVERLAYS THE MAP: a block at the bottom of the map area that hangs up over the map. Its height
            changes with the mode (Standard / Salmon / Runs / Conditions) and as a flex sibling it resized the map each
            time; now the map keeps its size and camera, and only the block changes. (T397) It is INSIDE the map area,
            not hung from a zero-height row: Android delivers a native drag only within the parent's bounds, so the Runs
            species row (a native horizontal ScrollView) never scrolled, while taps (hit-tested in JS) still worked. */}
        <View testID="map-foot" pointerEvents="box-none"
              style={sideDrawn ? { position: "absolute", left: 0, width: SIDE_PANEL, top: 0, bottom: 0, zIndex: 1, backgroundColor: palette.card, borderRightWidth: 1, borderRightColor: palette.line2 }
                               : { position: "absolute", left: railOver ? NAV_RAIL.width : 0, right: 0, bottom: 0, zIndex: 1 }}
              // (T717) measured on the browse screen only: a water's page empties the foot, and a 0 kept from there put the
              // Conditions map's card at the bottom edge (and moved the kept map's insets) for a frame after Back
              onLayout={(e) => { if (!pageOpen) setFootH(Math.round(e.nativeEvent.layout.height)); }}>
          <SidePanelContext.Provider value={sideDrawn}>
            <AreaWidthContext.Provider value={sideDrawn ? SIDE_PANEL : null}>
              {/* what stands in the panel is laid out as on a phone that wide, however wide the window is */}
              <LayoutWidthContext.Provider value={sideDrawn ? SIDE_PANEL : layoutWidth}>
                <KeyRoomContext.Provider value={sideDrawn ? OWN_ROOM : keyRoom}>{chrome.foot}</KeyRoomContext.Provider>
              </LayoutWidthContext.Provider>
            </AreaWidthContext.Provider>
          </SidePanelContext.Provider>
        </View>
      </View>
      </View>
      {opening && <WaterOpening {...opening} onClose={stopOpening} palette={palette} />}
      {/* A tab change is a change of subject: the remembered reach goes with it. Hidden in water mode (P13/P14). */}
      {chrome.tabs && !tabsRail && <View collapsable={false} pointerEvents={held ? "none" : "auto"}
                            onLayout={(e) => setTabsH(Math.round(e.nativeEvent.layout.height))}>{chrome.tabs}</View>}
      {/* (T1164) every sheet and card over the screens is in ONE boundary: a fault in one shows a band at the foot (Try again,
          Close: every sheet put away) and leaves the map and the tab bar working; a menu page has its own, inside MenuHost */}
      {screen("sheet", "sheets", (<>
      {/* (T215) the synopsis PDF is loading / failed: progress, Cancel, Retry */}
      <SynopsisLoading palette={palette} floating />
      {/* (T354) the rule book itself, in the app (native; the web opens the browser's tab) */}
      <PdfViewer palette={palette} />
      {/*
        * (T49) The map's date sheet: its calendar button opens the SAME sheet the Regulations page's date pill does
        * (`regs/DaySheet`), on this one `mapDay` — and the days it offers are the data's calendar year, cut at the
        * release's last day (`dayRange`), the same range the page's sheet is handed by `WaterScreen`.
        */}
      <DaySheet open={dayOpen && route.mode === "browse"} onClose={() => setDayOpen(false)} palette={palette}
                day={mapDay} onDay={setMapDay} anchor="map-day-pick"
                range={dayRange(bcNow(), validUntil)} />
      {/* (T173) a tapped fish obstacle mark: what it is (Map tab, while browsing) */}
      <ObstacleSheet props={route.mode === "browse" ? obstacle : null} palette={palette} onClose={() => setObstacle(null)} />
      {/* (T166) a tap on tidal water: why the freshwater regulations stop here (Map tab, while browsing) */}
      {/* (T292) a tap on a sewage lagoon / tailings pond / dump: what it is, and that it is not a fishing water */}
      <NotFishingSheet kind={route.mode === "browse" ? notFishing : undefined} palette={palette}
                       onClose={() => setNotFishing(undefined)} />
      {menuSheets()}
      {/* (T230, T700) the bell's sheet: from the bell, and by itself once for an in-season notice not on the map yet */}
      {/* (`bellUp` above is this same expression: the popup's `bell`; spelled out here for tools/back-layers.test.ts) */}
      <InSeasonNotice open={(inbox.open && !firstRun.open && !guide.open && !guide.pending) || bellOpen} dfo={dfoNotice}
                      inbox={inbox} downloads={downloads} standing={col.standing.bell}
                      palette={palette} onClose={() => { setBellOpen(false); inbox.close(); }}
                      sync={{ failed: syncState.failed, checking: syncState.checking, onRetry: syncState.refresh }}
                      release={releaseVM ? { vm: releaseVM, onAction: onReleaseAction } : null}
                      app={appVM && appUpdate ? { vm: appVM, onUpdate: appUpdate.update } : null} />
      {/* (T236) not legal advice: once per device, before anything else */}
      {/* (T257) its "Sources and licences" opens that page: the notice steps aside while a page is up and is back after */}
      <FirstRunNotice state={{ ...firstRun, open: firstRun.open && menu.state.page === null }} palette={palette}
                      onSources={() => menu.show("sources")} />
      {!layersOpen && !(dropUp && guide.open) && guideCard}
      {/* (T888) a newer version, said once on opening: the coho, its bullets, Update / Not now (the bell keeps it) */}
      {appUpdate && <AppUpdatePopup popup={appUpdate.popup} palette={palette} onUpdate={appUpdate.popupUpdate}
                                    onDismiss={appUpdate.dismiss} />}
      {/* (T1330) new data downloaded: Apply now (the app restarts onto it) / Later (the bell keeps it) */}
      <DataUpdatePopup popup={dataPopup.popup} palette={palette} onApply={() => p.onApplyUpdate?.()} onDismiss={dataPopup.later} />
      {unfinished.offered && (
        <UnfinishedSpot draft={unfinished.offered} palette={palette} onLater={unfinished.later} onDiscard={() => void unfinished.discard()}
                        onKeep={() => unfinished.keepAdding((d) => go({ type: "addSpot", ...(d.visitOf !== null && !d.picked ? { visitOf: d.visitOf } : {}) }))} />
      )}
      {/* (T231) the sync icon's red badge: what could not be updated, when each last succeeded, Retry */}
      <SyncErrorSheet open={syncErrorOpen && syncState.failed.length > 0} failed={syncState.failed} palette={palette}
                      checking={syncState.checking} onRetry={syncState.refresh} onClose={() => setSyncErrorOpen(false)} />
      </>), closeSheets, "bottom")}
    </View>
    </SharePortContext.Provider>
    </MenuContext.Provider>
  </>)));
}
