/**
 * THE BROWSE TABS' BODIES: the Map and Conditions tabs' ONE map, the Spots tab and the More tab (T62 3.4: out of the
 * Shell, unchanged). The top bar, the search sheet, the legend and the tab bar are the Shell's, drawn over these.
 */
import { CHARTS_NEAR_Z, dayLabel, OBSTACLE_Z, PRIVATE_LAND_Z, RIVER_PLACE_Z, STOCKED_ALL_Z, STOCKED_NEAR_Z, type NotFishingKind, type SectionKey, type SyncVM, now as clockNow, horizonDay, weekdayAbbr } from "@app/core";
import { useNarrowWindow } from "../NameValue";
import { useCallback, useContext, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { openProbe, type StationId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { folderPage, mapPointTap, placedSpots, routeWhere, spotsMenu, type FolderBook, tapOpensWater, useCueLit, type PressCueStore, type TapAhead, type MyLocation, type MapRail, type MenuControls, type RegsPrefetch,
         mapError, gaugeTapOn, LatestTap, GAUGE_LIT_MS, useGaugeLit, litGaugeJSON, type GaugeLitStore, InSeasonContext, type HeldLookStore, type SpotPhotos, type SyncState, tabView , useUnits } from "@app/ui";
import type { Spot } from "@app/data/spots";
import { searchCover } from "../SearchSheet";
import type { Camera, MapSpots, TileEndpoints } from "@app/map";
import { hiddenLayers, shownLayers } from "@app/map/colours";
import { MapDayStrip } from "../DayCalendar";
import { NAV_RAIL } from "../NavRail";
import type { MenuInfo } from "../menu/MenuHost";
import type { Palette, ThemeName, ThemePick } from "../theme";
import { HANDOVER_Z, HOME, type MapColouring } from "./useMapColouring";
import { noteSeen, useConditionsLookState } from "./conditionsLook";
import type { ShellNav } from "./useShellNav";
import type { ShellSearch } from "./useShellSearch";
import { part } from "../part";
import { TabLoading } from "../WaterPageLoading";
import { pickMark } from "../corridors/pickMark";
import { PICK_SAVE } from "../corridors/pickWait";

// (T910) the map is the first screen of every start but a water's page, and maplibre-gl is in the first script anyway
// (`@app/map`): MapScreen's own few KiB are too, so a start on the map no longer waits for the later chunk — that chunk
// (the Regulations page since T910, More, Spots, Conditions…) then comes once the line is quiet and the browser idle
import { MapScreen } from "../MapScreen";
import { nextRestoreHold, type FactsWindowState, type RestoreHold } from "./useFactsWindow";
import { noteMapTap } from "./MapKey";

// (T282) loaded later on the web (`part`): not on the first screen's path
const SpotsScreen = part(() => import("../later").then((m) => m.SpotsScreen), undefined, TabLoading);
const MoreScreen = part(() => import("../later").then((m) => m.MoreScreen), undefined, TabLoading);

/** No highlight — one frozen empty list, so the map's effect is not re-run every render. */
const NONE: readonly SectionKey[] = [];
const NONE_PINS: readonly never[] = [];

export function BrowseHost({ nav, col, search, rail, palette, theme, themeName, themePicked, onTheme, tiles, camera, onCamera, insetTop, insetBottom, creditsBottom,
                             spots, spotsShown, spotLayer, spotsError, onRefreshSpots, refreshing, refreshNone = null, me = null,
                             photos, folderBook = null, loader, syncState, dfoCheckedAt = null, sync = null, appLine = null, onSync, menu, menuInfo, mapDay, onSaveSpot, onLayers, onRegion,
                             onDay, onOpenDay, onObstacle, onNotFishing, onGauge, regsPrefetch = null,
                             lookKey, look, railOver = false, cue, gaugeLit, tap, factsWin = null, onRestoreDrawn }: {
  nav: ShellNav; col: MapColouring; search: ShellSearch; rail: MapRail; palette: Palette; theme: string;
  themeName: ThemeName; themePicked?: ThemePick; onTheme: (t: ThemePick) => void; tiles: TileEndpoints; camera: MutableRefObject<Camera>; onCamera?: (c: Camera) => void;
  insetTop: number; insetBottom: number;
  /** (T1532) the foot's height under its floating line: the map's credits row stands above it */
  creditsBottom: number;
  spots: readonly Spot[]; spotsShown: boolean; spotLayer: MapSpots | undefined;
  spotsError?: string | null; onRefreshSpots?: () => void | Promise<void>; refreshing?: boolean; refreshNone?: import("@app/ui").RefreshNone | null;
  /** (T303) my location on the map (the rail's button and the dot) */
  me?: MyLocation | null;
  photos?: SpotPhotos; loader: ReleaseLoader | null; syncState: SyncState;
  /** (T1334) the spot folders (the Shell holds it, so an open folder stays open under a spot's page); null: no folders on this build */
  folderBook?: FolderBook | null;
  /** (T526) when the feeds worker last checked DFO (the feed's `at`); null: unknown, reported by the hook */
  dfoCheckedAt?: string | null;
  /** (T300) the top bar's sync icon state and tap, for the More tab's button */
  sync?: SyncVM | null; onSync?: () => void;
  /** (T1698) the bell's sentence while this app is too old for new data: More says the same */
  appLine?: string | null;
  menu: MenuControls; menuInfo?: MenuInfo; mapDay: Date | null;
  onSaveSpot?: (spot: Spot) => void | Promise<void>;
  /** Open the Layers sheet (the Shell's). */
  onLayers: () => void;
  /** (T293) where a tour step sends the camera (the Conditions tour: out to a watershed, in to its gauge); first of all */
  /** (T213, T1212) The map's day chip: set THE day (its ✕ goes back to today), open the date sheet (which offers the days). */
  onDay: (d: Date | null) => void;
  onOpenDay: () => void;
  /** (T173) A fish obstacle mark tapped on the Map tab: the Shell raises its sheet. */
  onObstacle?: (props: Readonly<Record<string, unknown>>) => void;
  /** (T166) A tap on tidal water (no water under it) on the Map tab: the Shell raises the tidal sheet. */
  /** (T292) A tap on a sewage lagoon / tailings pond / dump (no water under it): its kind, for the not-fishing sheet. */
  onNotFishing?: (kind: NotFishingKind | null) => void;
  /** (T1794) A gauge's dot tapped: its own page, opened as a link to it is (the Shell's one reader). */
  onGauge: (station: StationId) => void;
  /** (T186) The region under the map's centre, for the web prefetch (`useReleasePrefetch`); absent on a phone. */
  onRegion?: (regionId: string | null, from?: "tap") => void;
  /** (T286) The regulations of the waters on screen, read while the map is still (`useRegsPrefetch`); null: none. */
  regsPrefetch?: RegsPrefetch | null;
  /** (T566) the colouring asked of the map (`MapProps.lookKey`) and the key held until the map says it drew it */
  lookKey?: string; look?: HeldLookStore<unknown>;
  /** (T856) the desktop's see-through nav rail floats over this map's left edge (the Shell's): its corner clears it */
  railOver?: boolean;
  /** (T716) the tap's cue, the Shell's (`@app/ui` pressCue.ts): lit here, put out by the Shell when the map is back */
  cue: PressCueStore;
  /** (T1556) the tapped gauge dot, the Shell's: ringed here, put out by the Shell when the gauge page closes */
  gaugeLit: GaugeLitStore;
  /** (T716) a tap's open, started at the lift and shown at the click (the Shell's, `@app/ui` pressCue.ts `tapAhead`) */
  tap: TapAhead;
  /**
   * (T1506) the card's Facts slot is a window onto this map (`shell/factsWindow.ts`): the fit, the marks and the lock it asks
   * for, while `open`; after it closes, once, the camera this map had (`open: false`). Null: as before.
   */
  factsWin?: FactsWindowState | null;
  /** (T1629) Back's restore not yet drawn (the Shell covers this map): this map's `onDrawn` says the reader's camera is drawn */
  onRestoreDrawn?: () => void;
}) {
  const { route, go, tab, back } = nav;
  const { flowParam, mm, layers, imagery, cond, gauges, lakeFeed, salmonFeed, methodFeed, issueFeed, halvesFeed, closedPartsFeed, parked, mapStatus, noteVisible, noteDepthFine, setZoomedOut, setLandFar, setObstaclesFar, setRiverPlacesFar, setStockedFar,
          vintage } = col;
  const { searching, session, arrive, wideSearch, closeSearch } = search;
  const railAway = useNarrowWindow() && searching;   // (T2125) the open search takes the whole row of a very narrow window
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  /**
   * Tapping a map. A tile carries a `section_id`, and a section is not something a person asked about — they tapped a
   * river. `opener.tap` resolves it to the water and opens the water screen (`@app/ui` openWater.ts): with Regulations
   * in front from the Map tab, Conditions in front from the Conditions map. An unnamed reach (T53) opens the same way:
   * its frame offers Regulations (the store answers its section) and Conditions; only the water Map is a named water's.
   *
   * NOTHING IS TAPPABLE ON THE CONDITIONS MAP BELOW THE HANDOVER. Down there it is catchments, and the only thing under
   * a finger is a shape the size of a valley — a reach panel for it would answer a question about one river with a
   * number about a region. The rivers come back at the handover and they are what you tap (`tapOpensWater`).
   */
  /**
   * (T716) THE TAP'S CUE (`@app/ui` pressCue.ts): the tapped section is lit on this map the moment the finger lifts
   * (`onPressStart`), held through the open, and put out when nothing opens or (the Shell's) the map is back in front. Only where a
   * tap opens a water — not on Runs, not below the handover on Conditions.
   */
  const tapLit = useCueLit(cue);
  const litStation = useGaugeLit(gaugeLit);
  const gaugesLit = useMemo(() => litGaugeJSON(gauges, litStation), [gauges, litStation]);
  // TRIAL: the Conditions map's new look (web only)
  const units = useUnits();
  const lookNow = useConditionsLookState();
  const conditionsLook = useMemo(() => {
    if (tab !== "conditions" || flowParam === "temperature" || !col.bigChanges) return undefined;
    return JSON.stringify({ day: typeof col.horizon === "number" ? col.horizon : 0, only: lookNow.only, cover: lookNow.cover, scale: 100, temps: col.gaugeTemps ?? [], unit: units,
                            signs: col.bigChanges.map((c) => ({ ...c, chip: weekdayAbbr(horizonDay(new Date(), c.day).getDay()) })) });
  }, [tab, flowParam, col.gaugeTemps, units, col.bigChanges, col.horizon, lookNow.only, lookNow.cover]);
  // (T1189) the Info (runs) map opens a water too, on its Info view (it was a runs sheet): at or above the handover, with the feed drawn
  // (T1189 lane ii) on the Info map's Depth segment no field is drawn (lakes tinted, rivers plain): a tap opens a water at any zoom, as on the Rules map
  const infoDepth = tab === "runs" && (mm.modes.lake === "surveyed" || col.infoStocked);
  // (T1506) the window onto this map: a tap, a press and a pan on it open or save nothing (the Facts map's own did nothing)
  const winOpen = factsWin?.open === true;
  // WHERE THE CAMERA IS SENT, one subject at a time: the window's frame while it stands; then Back's restore, HELD until the shell's own subject
  // changes (a new fly or search pick or arrival): the map re-fits whenever the fit's key differs from the last one sent, so dropping to the
  // shell's `rail.fly` / `arrive` (its key unchanged since before the card) would send the map back to the old box, and so would the restore
  // going out after its 3 s (T1506)
  const shellFit = rail.fly ? { key: rail.fly.key, bbox: rail.fly.bbox }
    : searching && session.focus ? { key: session.focus.key, bbox: session.focus.bbox, refine: session.focus.refine,
                                      // (T1735, T2031) the results list stands over the map: the pick is framed above it, or beside it
                                      cover: searchCover(insetTop, screenWidth, screenHeight) }
    // (T2144) "Show the nearest" stocked lake; the next fly, pick, arrival or tab drops it (below)
    : col.stockedGo ?? arrive;
  const goArrive = arrive?.key ?? null, dropGo = col.dropStockedGo;
  // the reader goes on (a tab, a water: `route`, as `arrive` is dropped): the next map opens where they left it, not at that lake again
  useEffect(() => { dropGo(); }, [rail.fly?.key, searching, goArrive, route, dropGo]);
  const shellKey = shellFit?.key ?? null;
  const restored = useRef<RestoreHold | null>(null);
  restored.current = nextRestoreHold(restored.current, { winOpen, win: factsWin ?? null, shellKey });
  const fit = winOpen && factsWin ? factsWin.fit : restored.current ? restored.current.fit : shellFit;
  const opensWater = () => winOpen ? false : (tab === "runs" && !infoDepth
    ? !!col.runsFeed && (camera.current?.zoom ?? HOME.zoom) >= HANDOVER_Z
    : tapOpensWater({ tab, flowParam, zoom: camera.current?.zoom ?? HOME.zoom, handover: HANDOVER_Z, infoDepth }));
  /** the view a tap on this map puts in front: the Info map's tap says Info, the Conditions map's Conditions, the Rules map's Rules */
  const tapView = tabView(tab);
  const where = (lat?: number, lon?: number) => (lat !== undefined && lon !== undefined ? { lat, lon } : null);
  // (T1211) any tap on the map closes the open Map key (`noteMapTap`), then does what a tap does
  const pointTap = mapPointTap(rail, wideSearch ? closeSearch : null);
  const onMapPoint = useCallback((lat: number, lon: number) => { if (winOpen) return; noteMapTap(); pointTap?.(lat, lon); }, [pointTap, winOpen]);
  // (T1556) the latest tap wins: a water tapped while a gauge tap reads the release drops the gauge's late answer
  const gaugeTap = useMemo(() => new LatestTap(), []);
  // (T716) and the open starts here, behind the map, while MapLibre waits out a double tap (`tapAhead`)
  const onPressStart = useCallback((_layer: string, featureId: SectionKey, lat?: number, lon?: number) => {
    if (PICK_SAVE.waiting()) return;   // (T1545) picking: the tap's lift opens nothing
    if (!opensWater()) return;
    gaugeTap.cancel();
    regsPrefetch?.stop();
    tap.lift(featureId, where(lat, lon), tapView);
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `opensWater` reads exactly these
    [tab, flowParam, tap, regsPrefetch, col.runsFeed, infoDepth, winOpen]);
  // (T1556, owner 2026-12-13: "It opens gauge not river. It should highlight the gauge dot not a river line") a gauge tap rings
  // the tapped DOT (`gaugeLit`, the dot's own feature), the page opens a beat later (`GAUGE_LIT_MS`); the dot stays ringed till the page
  // closes (the Shell puts it out). A water tapped in that beat wins: the gauge's page does not open (`LatestTap`)
  const onPressGauge = useCallback((station: string) => {
    regsPrefetch?.stop();
    const token = gaugeTap.begin();
    gaugeLit.light(station);
    setTimeout(() => { if (gaugeTap.live(token)) onGauge(station as StationId); else gaugeLit.drop(); }, GAUGE_LIT_MS);
  }, [onGauge, regsPrefetch, gaugeLit, gaugeTap]);
  const onPressFeature = useCallback(async (_layer: string, featureId: SectionKey, lat?: number, lon?: number) => {
    // (T199, T261) on Info (Runs) a tap answers "which runs, when" for the section — since T1189 on the water's own card, on its
    // Info view; below the handover it is the watershed groups, where nothing is tapped (as on Conditions)
    if (!opensWater()) return;
    pickMark("tap");
    // (T1545, owner 2026-12-13) picking: the tap is found as a plain tap is (this press, named or not), then its save window opens at once: no card
    if (PICK_SAVE.tap(Number(featureId), where(lat, lon))) return;
    gaugeTap.cancel();
    // The tile's feature id IS the section handle — converted, not cast (see noteVisible).
    openProbe.start(`sid ${featureId}`);
    regsPrefetch?.stop();
    // (T716) the lift's open shown, or (no lift) opened now — through the one opener either way; nothing
    // opened (overtaken, stale) puts the cue out (`tapAhead`)
    await tap.click(featureId, where(lat, lon), tapView);
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `opensWater` reads exactly these
    [tab, flowParam, tap, regsPrefetch, col.runsFeed, infoDepth, winOpen]);
  /** What More's Data block reads (T167: the only place a source's date and freshness are drawn): the release's dates, the pair, the feed's age. */
  const inseasonFetchedAt = useContext(InSeasonContext).data?.feed.fetchedAt ?? null;
  const dataFacts = {
    sources: loader?.manifest?.sources ?? null, validUntil: loader?.manifest?.regulations?.valid_until ?? null,
    tiles: vintage.tiles ?? null, tilesPaired: vintage.ok, feedFetchedAt: syncState.feedFetchedAt, dfoCheckedAt, now: clockNow(),
    // (T548) when the feeds worker last wrote the in-season feed this device holds: its Data row's age
    inseasonFetchedAt,
    // the feed's word on HYDAT (its maintenance notice), read with the sync state; never handed to the sync icon
    hydatNotice: syncState.hydatNotice,
    // (T68) the feed index's newest forecast run, for the Forecasts line
    forecastIssuedAt: syncState.forecastIssuedAt,
  };
  const { onConditions, modes, activeGroups } = mm;
  /*
   * (T213, owner 2026-10-28) THE MAP TAB'S OWN SWITCH, on the map: the day in the corner Conditions keeps its horizons
   * in, while the day's regulations are what the map draws, and not while search's sheet is over it. (T1189) Trout & char | Salmon
   * is the floating line's picker at the foot (`RulesFoot`), no longer on the rail or in this row.
   */
  const regsDrawn = tab === "map" && !searching && col.statusOk && layers.water.drawn === "regulations";
  // the day alone: Trout & char | Salmon is the picker of the floating line at the foot, with the key and the © (T1189, `RulesFoot`)
  const corner = regsDrawn
    ? <View testID="map-corner-row" pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "flex-start" }}>
        <MapDayStrip palette={palette} day={mapDay} onDay={onDay} onOpen={onOpenDay} />
      </View>
    // (T367) the Runs tab's species moved into its bar at the foot (`RunsLegend`), with the rest of run timing
    : undefined;

  return tab === "spots"
    // (T48) THE SPOTS TAB: the list, open one, Show it on the map, add one — the long press on the maps stays
    ? <SpotsScreen palette={palette} contact={menuInfo?.contact ?? null}
                   onReport={(ask) => menu.report({ ...routeWhere(route, mapDay ? dayLabel(mapDay) : null), ask })}
                   vm={spotsMenu(spots, { error: spotsError, canAdd: !!onSaveSpot, canRefresh: !!onRefreshSpots, refreshNone,
                                          ...(folderBook && !folderBook.error ? { folders: folderBook.folders } : {}) })}
                   // (T1334) folders above the spots, and an open folder's page
                   book={folderBook}
                   // (T1838) the spots at one place, tapped on the map: over the folders, so the page last open never hides them
                   placed={spotsError ? null : placedSpots(spots, rail.placed)} onLeavePlaced={rail.leavePlaced}
                   page={folderBook?.open ? folderPage(spots, folderBook.folders, folderBook.open) : null}
                   onOpen={(id) => go({ type: "openSpot", id })}
                   onShow={(id) => { const s = spots.find((x) => x.id === id); if (s) rail.show(s); }}
                   // (T1315) Add opens the add page: where (my location, the map, coordinates), the spot, the visit
                   onAdd={rail.add}
                   onRefresh={onRefreshSpots} refreshing={refreshing}
                   photoStore={photos?.store} backupLine={photos?.backupLine ?? null} />
    : tab === "more"
      // (T48) THE MORE TAB: the data's freshness, the display options, the pages (each opens over it: MenuHost, a back
      // layer) and Contact; its plain ‹ Back returns to the tab it was opened from (the route's `prev`, T897) — the one back
      ? <MoreScreen palette={palette}
                    data={{ ...dataFacts, newRelease: syncState.newRelease,
                            // (T231) the update service's sources and download, for the Updates row
                            updates: syncState.updates
                              ? { sources: syncState.sources, release: syncState.updates.release,
                                  needsApp: syncState.updates.needsApp ?? null, appLine } : null,
                          }}
                    // (T231, T298) a phone downloads whole sets: the mobile-data setting (Always / Ask / Wi-Fi only)
                    metered={syncState.updates && syncState.setMobileData && Platform.OS !== "web"
                      ? { value: syncState.updates.mobileData, set: syncState.setMobileData } : null}
                    onBack={back}
                    contact={menuInfo?.contact ?? null} sync={sync} onSync={onSync} settingsAsked={menu.state.settingsAsked}
                    theme={themePicked ?? themeName} onTheme={onTheme}
                    onPick={(k) => (k === "report" ? menu.report(routeWhere(route, mapDay ? dayLabel(mapDay) : null), "more")
                                    : menu.show(k, "more"))} />
      : tab === "map" || tab === "conditions" || tab === "runs"
        ? <MapScreen at={tiles} palette={palette} insetLeft={railOver ? NAV_RAIL.width : 0} theme={theme} me={railAway ? null : me} lookKey={lookKey} onLookDrawn={look?.drawn}
                     camera={camera.current}
                     // (T48) the top bar over the map: the corner's chips, the rail and the web map's controls go under it
                     insetTop={insetTop} insetBottom={insetBottom} creditsBottom={winOpen ? factsWin.creditsBottom : creditsBottom} creditsWindow={winOpen}
                     // the provisional pin a long press dropped, else the spot "Show" sent the map to — unless the
                     // spots are drawn, when that spot's own (selected) pin marks it (T131)
                     marker={rail.marker(spotsShown)}
                     // a searched town's pin, in the town's colour (its row's), so pin and row read as one thing
                     pins={searching && session.focus?.marker
                       ? [{ ...session.focus.marker, tone: palette.place }] : NONE_PINS}
                     // (T131) the saved spots, while the Layers sheet's Spots switch is on: each opens its spot
                     spots={spotLayer}
                     basemap={mm.basemap} onImageryError={imagery.tileFailed}
                     // (T1411) a phone's saved satellite corridors (none on the web)
                     corridors={col.corridors.draw}
                     // WHERE THE CAMERA IS SENT, one subject at a time: a spot "Show" asked for (the rail forgets it
                     // whenever the route moves), else what search has picked (a water framed, a town flown to), else
                     // a searched water's arrival; closing search sends nothing — the map stays where search moved it (T730)
                     info={factsWin?.info} lockTo={factsWin?.lockTo}
                     // (T1629) the window's fit drawn whole: the card's slot stops covering it
                     // (T1629) and Back's restore drawn: the Shell's cover over this map lifts
                     onDrawn={winOpen ? factsWin.drawn ?? undefined : onRestoreDrawn}
                     fit={fit}
                     // WHAT SEARCH LIGHTS, whole, while search is open — on either map; closed, nothing (the Conditions
                     // view lights a gauge's route with the same feature-state and must not inherit a search)
                     // (T716) and closed, the section a tap is opening (the tap's cue), else nothing
                     highlight={winOpen && factsWin?.look ? factsWin.look.sections : searching ? session.focus?.highlight ?? NONE : tapLit}
                     focus={winOpen && !!factsWin?.look}
                     selection={winOpen && factsWin?.look ? "dim" : undefined}
                     // (T1742) the open water, or the searched one, is read from the atlas file, so its line shows however far out it is framed
                     waterLine={winOpen && factsWin?.look ? { sections: factsWin.look.sections, box: factsWin.box }
                       : searching && session.focus?.outline ? { sections: session.focus.highlight, box: session.focus.outline } : undefined}
                     standing={cond.standing} temps={col.temps}
                     lakes={lakeFeed} stocked={col.stockedMarks} charts={col.chartMarks}
                     salmon={salmonFeed}
                     method={methodFeed}
                     issue={issueFeed}
                     halves={halvesFeed}
                     closedParts={closedPartsFeed}
                     parked={parked}
                     runs={col.runsFeed}
                     status={mapStatus}
                     // The dots belong to the Conditions tab — AND to the temperature
                     // choice, which is a question about the stations themselves and so
                     // must be answerable from the map without changing tab.
                     gauges={onConditions ? gaugesLit ?? undefined : undefined}
                     conditionsLook={conditionsLook}
                     onConditionsSeen={tab === "conditions" ? noteSeen : undefined}
                     onVisible={mm.asksVisible ? noteVisible
                       // (T286) the Map tab, zoomed in to where taps open waters: the waters on screen read ahead (a
                       // phone: every file is on it; the web fetches region files, and prefetches them its own way, T186)
                       : Platform.OS !== "web" && tab === "map" && !col.zoomedOut && !searching && regsPrefetch
                         ? regsPrefetch.onVisible : undefined}
                     // (T1296) the Info map on Depth asks whether it draws a very shallow lake's bands: the key's shallow line
                     onDepthFine={mm.modes.lake === "surveyed" ? noteDepthFine : undefined}
                     onRegion={onRegion}
                     developer={menuInfo ? { info: menuInfo, release: loader?.release ?? null } : undefined}
                     onMoved={(at) => {
                       if (winOpen) return;   // (T1506) the window's camera is the card's, not the reader's: Back restores the reader's
                       camera.current = at;
                       onCamera?.(at);   // (T1264) the web's address keeps it
                       // (T376, T417) the group most on screen, asked at rest by the map's bounds (on Conditions
                       // only; a ref otherwise)
                       col.noteView(at);
                       col.noteStocked(at);
                       // (T1411) and the corridors' key and plain ground, by the camera at rest
                       col.corridors.noteCamera("browse", at);
                       // The ref is deliberate — see the Shell's camera — but ONE BIT of the camera is
                       // render state: which side of the handover we are on decides whether
                       // the field is drawn and whether a tap does anything. Set only when
                       // it changes, so panning still costs no renders.
                       setZoomedOut((was) => (at.zoom < HANDOVER_Z) === was
                         ? was : at.zoom < HANDOVER_Z);
                       setLandFar(at.zoom < PRIVATE_LAND_Z);
                       setObstaclesFar(at.zoom < OBSTACLE_Z);
                       setRiverPlacesFar(at.zoom < RIVER_PLACE_Z);
                       setStockedFar(at.zoom < STOCKED_NEAR_Z);
                       col.setStockedAll(at.zoom >= STOCKED_ALL_Z);
                       col.setChartsFar(at.zoom < CHARTS_NEAR_Z);
                     }}
                     view="plain" modes={winOpen && factsWin?.look ? factsWin.look.modes : modes}
                     /*
                      * NOT `groups`. Which layers the Conditions view draws is stated in
                      * the style (`views[].hide`), because that is a property of the view
                      * rather than of a screen. This tried `{...activeGroups, admin: false}`
                      * and `admin` is deliberately not toggleable — the adapter refused the
                      * call, the boundaries kept drawing, and the console filled up.
                      */
                     groups={winOpen && factsWin?.look ? factsWin.look.groups : activeGroups}
                     // The list is the style's; the trigger is this screen's, because the
                     // app drives by mode and never renders the named view.
                     hide={tab === "conditions" ? hiddenLayers("conditions") : []}
                     // And the layers only that view draws (the flow arrows), while their switch is on
                     show={tab === "conditions"
                       ? shownLayers("conditions").filter((l) => layers.effective.layers[l] !== false) : []}
                     corner={corner}
                     // LAYERS ON EVERY MAP TAB (owner 2026-10-22; T1372 item 10): on Conditions the sheet is that map's own —
                     // Show (Flow · Level · Temperature), the ground, gauges and arrows — never the Map tab's; on Info (Runs, Depth)
                     // it holds the ground (the basemap) alone, never an empty sheet
                     onLayers={railAway ? undefined : onLayers}
                     // press and hold: a provisional pin, and the sheet that asks before anything is made
                     onLongPress={onSaveSpot && !winOpen ? rail.pressLong : undefined}
                     // either map's tap opens the ONE water screen (see onPressFeature): only the view in front differs
                     // — except in pick mode, where a tap is the spot's place and nothing else
                     // — and on a WIDE screen while search is open, a click on the map beside the panel closes search
                     // and does nothing else (owner 2026-10-22 late): no water opens under it, no pin drops
                     onPressFeature={wideSearch ? undefined : onPressFeature}
                     onPressStart={wideSearch ? undefined : onPressStart}
                     // (T173) a fish obstacle mark (drawn only while its Layers switch is on): its sheet, and no water opens
                     // under it. (T1681) On every map tab, since the switch is offered on each
                     onPressObstacle={wideSearch || winOpen ? undefined : onObstacle}
                     // (T1194) a gauge dot (Conditions tab only; the dots on the Map tab's Temperature choice stay as they were):
                     // that gauge's own screen, asked before the water
                     onPressGauge={gaugeTapOn({ tab, wideSearch }) && !winOpen ? onPressGauge : undefined}
                     // (T166) tidal water, asked last (Map tab only): its sheet
                     // (T292) a sewage lagoon / tailings pond / dump (Map tab only): what it is, never regulations
                     onPressNotFishing={wideSearch || winOpen || tab !== "map" ? undefined : onNotFishing}
                     // and anywhere off a spot, a tap clears the selected spot's pin (T145, `mapPointTap`)
                     onMapPoint={onMapPoint}
                     onError={mapError} />
        : null;
}
