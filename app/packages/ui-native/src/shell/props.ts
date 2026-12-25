/**
 * THE SHELL'S INPUTS: everything the app hands the Shell (T62 3.4: the props type, out of Shell.tsx unchanged).
 */
import type { Horizon, SharedSpot, UpdateEvent, WaterView } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import type { LayerStore, Locate, PairingInput, RegsStart, Route, SpotPhotos, StatusSource, SystemBack } from "@app/ui";
import type { DayFlowAnswer, HydatDaily, LikeStore, Spot, VisitSpot, WeatherSource } from "@app/data/spots";
import type { Camera, TileEndpoints } from "@app/map";
import type { MutableRefObject } from "react";
import type { MenuInfo } from "../menu/MenuHost";
import type { FishImages } from "../regs/types";
import type { Palette, ThemeName } from "../theme";

export interface ShellProps {
  source: WaterSource; palette: Palette;
  /**
   * Where the day's status comes from: the release's paint (P11). Absent -> the water is drawn plain.
   */
  status?: StatusSource | null;
  /** What says the data and the tiles are one pair (P11 `usePairing`). Absent -> not established: nothing coloured. */
  pairing?: PairingInput | null;
  /** Passed straight to the map. Every theme the style defines is a real map theme,
   *  so nothing has to be laundered into light/dark on the way. */
  theme: string; themeName: ThemeName; onTheme: (t: ThemeName) => void;
  /** Where the two pmtiles archives are served from. */
  tiles: TileEndpoints;
  /** The user's pins. Empty is the normal first-run state, not a failure. */
  spots?: readonly Spot[];
  /** Where a captured spot goes. Absent -> the Add button is inert and says nothing. */
  onSaveSpot?: (spot: Spot) => void | Promise<void>;
  /** (T1334) change one spot inside the store's queue (a move into a folder writes only its folder; a refresh made meanwhile is kept) */
  /** (T1334) change one stored spot in place. It must REPORT a failure itself and rethrow (useSpots().patch does):
   *  the folder move only shows its line, it does not report again. */
  onPatchSpot?: (id: string, change: (spot: Spot) => Spot) => Promise<void>;
  /** Weather at capture time. Absent -> the spot records that it does not know. */
  weather?: WeatherSource;
  /** Fill in what spots could not know when they were made. */
  onRefreshSpots?: () => void | Promise<void>;
  /**
   * T170: ask for one spot's visit-day flow from the day's record and save it (`fillDayFlow`); resolves to what was
   * learned (null: nothing to ask). Absent -> the spot sheet shows the record and offers no action.
   */
  onDayFlow?: (spot: VisitSpot) => Promise<DayFlowAnswer | null>;
  /** Q161: HYDAT's daily means, so a spot added for an earlier day reads that day's gauges. Absent: feed days only. */
  hydat?: HydatDaily;
  /** Awaited like a save: a rejection is shown and the spot stays open (P01). */
  onDeleteSpot?: (id: string) => void | Promise<void>;
  /** The spots could not be read (a corrupt file, set aside): said in the Spots menu, never an empty list (P01). */
  spotsError?: string | null;
  /**
   * The live gauge feed. Absent means the Conditions view colours nothing — which is the
   * honest rendering of "we could not check", and never a map of droughts.
   */
  feed?: import("@app/data").GaugeFeed;
  /** (T230) the provincial in-season changes + their curated links (`httpInSeason`). Absent: no banner, no notice. */
  inSeason?: import("@app/data").InSeasonSource | null;
  /** (T521) the live DFO feed (`httpSalmonFeed`, the one the release loader lays over its salmon): its rules on a water
   *  no curated binding knows are the bell's DFO section. Absent: no section. */
  salmonFeed?: import("@app/data").SalmonFeedSource | null;
  /** (T230) the in-season row ids this device has been shown in the notice (once per row per device). */
  inSeasonSeen?: import("@app/ui").InSeasonSeenStore | null;
  /** (T700) this device's history of in-season notices: the bell's inbox (per device, nothing sent). */
  inSeasonInbox?: import("@app/ui").InSeasonSeenStore | null;
  /**
   * (T390) the platform's way to a newer app (`apps/mobile` `appUpdater`: Play's in-app update, the App Store page, the
   * staging APK page) and where its once-a-day check is kept. Absent: no gentle prompt; a release refused for an old
   * app still says so (the strong prompt), with no button.
   */
  appUpdater?: import("@app/ui").AppUpdatePort | null;
  appUpdateStore?: import("@app/ui").AppUpdateStore | null;
  /** (T236) where the first-run notice's acceptance is kept (`openFirstRunStore`). Absent: the notice never opens. */
  firstRun?: import("../FirstRunNotice").FirstRunStore | null;
  /** (T247) where recent searches are kept (`openRecentSearchStore`, device-only). Absent: kept for this run. */
  recentSearches?: import("@app/ui").RecentStore | null;
  /** (T248) where the first-run walkthrough's "seen" is kept (`openWalkthroughStore`). Absent: it never opens by itself. */
  walkthrough?: import("../Walkthrough").WalkthroughStore | null;
  /** (T199) the run-timing feed (`httpRunTiming`; its own stream, not the release). Absent: no Run timing mode. */
  runTiming?: import("@app/data").RunTimingSource | null;
  /** (T200) the stocked fish of the Facts tab and the Facts map */
  stocking?: import("@app/data").StockingSource | null;
  /** (T1910) the Province's depth charts: the index and where its files are; read the first time a Facts page is in front */
  depthCharts?: import("@app/data").DepthChartSource | null;
  /** (T261) where the Runs tab's species are kept between visits (`openRunSpeciesStore`). Absent: kept for this run. */
  runSpeciesStore?: import("@app/ui").RunSpeciesStore | null;
  refreshing?: boolean;
  /** (T1732) why the last refresh of the spots got nothing (null: it did, or none was made) */
  refreshNone?: import("@app/ui").RefreshNone | null;
  attribution?: readonly string[];
  /** The fish pictures by species code, registered by the app (T20). Absent -> silhouettes. */
  fishImages?: FishImages;
  /** (T38) the hatch sheet's two drawings (Wild / Hatchery · clipped), registered by the app. */
  /** S1: a spot's photographs — the store and the platform's picker (the app's). Absent -> no photos offered. */
  photos?: SpotPhotos;
  /** G1: the platform's own back (Android `BackHandler`, the browser's history), from the app. Absent -> ‹ only. */
  systemBack?: SystemBack | null;
  /** T01: the release loader (P11), handed to the water screen for its Regulations page. null: none (a test). */
  loader?: ReleaseLoader | null;
  /** Where the app opens (a deep link, a test); the map tab when absent. Read once, on mount. */
  initialRoute?: Route;
  /**
   * (T234) Open a water's Conditions now — a notification's tap (a gauge alert): `item` its durable id, null an unnamed
   * reach's alert (the Conditions map); `n` counts taps, so the same water asked again opens again.
   */
  openRequest?: { item: string | null; n: number; view?: WaterView;
                  /** (T1034) a link's part of the water */
                  part?: number | null;
                  /** (T1698) a link's place on a stream: it says the part (`item` null: an unnamed reach); `resumed`: the app's own
                   *  note asked, so a place that is not there is no broken link and nothing is said */
                  place?: { readonly blk: number; readonly m: number };
                  resumed?: boolean;
                  /** (T605) a region page's link on the phone: the map framed on this box (`item` null) */
                  fit?: readonly [number, number, number, number];
                  /** (T1516) a water's Conditions link's gauge: its card's picker opens on it, when the water lists it */
                  pick?: string;
                  /** (T1698) the gauge of a tapped flow alert that was set on `item`: its own section of that water, else its own page */
                  rang?: string;
                  /** (T1194) a link's gauge page (`/?gauge=<station>`): the Conditions map with that gauge's own page over it (`item` null) */
                  gauge?: string;
                  /** (T1038) a link's day (the Shell's one day, null today), as `initialDay`; absent: left as it is */
                  day?: Date | null;
                  /** (T1038) a link's Conditions horizon, as `initialHorizon`; absent: left as it is */
                  horizon?: Horizon;
                  /** (T1038) where the linked water's Regulations page starts, as `regsStart` */
                  regs?: RegsStart;
                  /** (T1038) the linked water's Map framed on the whole water (`whole=1`) */
                  whole?: boolean;
                  /** (T1140) a plain link (no view, part or page start): a water of several parts opens on its Map, the list of parts open */
                  plain?: boolean;
                  /** (T1038) a link with a day and no water or box (`/?date=`): the map, as the web's browse start */
                  home?: boolean;
                  /** (T1572) a shared spot's link: the spot to ask "Add this spot to your spots?" about, null when the link could not be read (`item` null) */
                  spot?: SharedSpot | null;
                  } | null;
  /** (T1698) a link's place is not on this map, or could not be read: the line to say (`placeMissLine`) */
  onLinkNotice?: (line: string) => void;
  /** (T234 v1.1) a new-app-version notification was tapped (a count): the bell opens on its "App update", checked now */
  openUpdate?: number;
  /** (T50) every route the Shell moves to, for an app that must put the reader back after Android recreates the
   *  activity (a font-size or display change) — the JS outlives the React tree, so the app holds the last one. */
  onRoute?: (r: Route) => void;
  /** (T1658) the line to say over the app while a water is open that a searched place could not be found on; null: none */
  onPlaceNote?: (line: string | null) => void;
  /** (T41) the day it opens on (the web start link); today when absent. Read once, on mount. */
  initialDay?: Date | null;
  /** (T1674) told when a link's day was after the last day the regulations answer for, and today opened instead */
  onDayOutside?: () => void;
  /** (T369 D10) the Conditions forecast horizon it opens on (the address's; a recreated activity's). Read once. */
  initialHorizon?: Horizon | null;
  /** (T369 D10/D11) the day and horizon on screen, told on every change: the address keeps them, and an app whose
   *  activity Android recreates reopens on them. */
  onAddress?: (a: { day: Date | null; horizon: Horizon }) => void;
  /** (T1264) the browse map's camera at rest, told on every settle: the web keeps it in the address (`systemBack.web`); the phone has none. */
  onCamera?: (c: Camera) => void;
  /**
   * (T369 D12) THE CAMERAS, held by the app across a recreated activity: the Shell keeps the browse map's and the
   * water map's camera in these refs (made on first mount, then reused), so a reader put back on a water by Android
   * goes back to where the map was, not HOME. Absent: the Shell's own.
   */
  cameraHold?: { browse?: MutableRefObject<Camera>; water?: MutableRefObject<Camera | null> };
  /** (T41) where the first water's Regulations page starts (the web start link): handed to that page once. */
  regsStart?: RegsStart | null;
  /** (T269) the water the page started on or at (the web start link's `arrive`): the map comes back framed on it (nothing lit). Read once. */
  arriveAt?: ItemId | null;
  /** (T1010) the box the page started on (the web start link's `fit`, `?fit=w,s,e,n`): the map opens framed on it. Read once. */
  fitAt?: readonly [number, number, number, number] | null;
  /** The platform's location, for the Spots menu's "At my location" (the app's). Absent -> not offered. */
  locate?: Locate | null;
  /**
   * (T384) Where the first open's location ask is kept (`openLocationAskStore`): the app opens on the reader, asking once.
   * Absent: an open never asks by itself (a permission already given still centres it).
   */
  locationAsk?: import("@app/ui").LocationAskStore | null;
  /** (T385) The platform's share (the phone's sheet; the web's, else the clipboard) for the water header's Share. Absent: none. */
  share?: import("@app/ui").SharePort | null;
  /** The menu's build facts (app build, the one contact value), from the app's config. Absent -> neither stated. */
  menuInfo?: MenuInfo;
  /**
   * (The sync icon) Reads the data release the server names NOW (the manifest's `data_release`), to say when a newer
   * one is available. Absent: nothing to check. Its identity must be stable (the app's useCallback).
   */
  checkRelease?: (() => Promise<string | null>) | null;
  /**
   * (T129) The release the server named when this launch read its manifest, standing in for `checkRelease`'s first ask
   * (`useSync` `named`): the web's boot read it an instant before. Absent or null (the phone): the first check asks.
   */
  releaseNamed?: string | null;
  /**
   * (T231) THE UPDATE SERVICE (`@app/data` `createUpdateService`, the app's): the sync icon reads it — checking, a
   * download's progress, an update ready, a failure (red badge; the tap opens what failed and Retry) — and its tap is a
   * manual check. Given, `checkRelease`/`releaseNamed` are not used.
   */
  updates?: import("@app/data").UpdateService | null;
  /**
   * (T1330) The reader asked for the downloaded release ("Apply now": the popup's, the bell's): the app restarts onto it
   * and opens again where the reader was. Never asked by the Shell on its own (owner 2026-11-30: never while the reader
   * looks at the map); the app's other moment is its return from the background.
   */
  onApplyUpdate?: () => void;
  /**
   * (T186, Q164) Fetch ahead after first paint: the regs file of the region in view, and core + sql-wasm when the
   * browser is idle and not on Save-Data / a slow connection (`@app/ui` `useReleasePrefetch`). The WEB only (App passes
   * it there): a phone holds the release installed.
   */
  prefetch?: boolean;
  /**
   * (T253) Where the background prefetch (every file an unnamed-stream tap reads, the region in view first) tells each
   * step: the Updates log's `append` (T251, development and staging builds). Absent: not logged.
   */
  prefetchLog?: ((e: UpdateEvent) => void) | null;
  /**
   * Where the Layers sheet's choice is kept across a reload (`@app/data/spots` `openLayerStore`): the Spots switch and
   * every other (owner 2026-10-22). Absent: the defaults, kept for the session only.
   */
  layerStore?: LayerStore;
  /**
   * T51: where an open spot's last fetched "Like your visit?" forecast is kept (`@app/data/spots` `openLikeStore`), so
   * the strip works offline. Absent: fetched each time a spot opens, nothing kept.
   */
  likeStore?: LikeStore;
}
