/**
 * The app shell. Views only — no domain logic ever lands here (layers.json).
 *
 * ONE tree for all three targets: expo start --web renders this through react-native-web,
 * expo run:android / run:ios render the same file natively. Every screen lives in
 * @app/ui-native, so mobile web and the native app cannot show different things.
 *
 * THE DATA IS THE RELEASE (P11): the manifest, then paint, then the Shell (`useReleaseBoot` → `bootRelease`). On the
 * phone the first run downloads the whole release with progress and every later launch opens it from disk, checking for
 * a newer one in the background; on the web each file is fetched on first need into Cache Storage. It is the only data
 * path (the development bundle path was retired, T61). `atlas.meta.json` is read only while the manifest names no tile
 * set: the map then draws the development tiles, and their stamped `tile_version` is what proves the pair (`pairingOf`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform, StatusBar, Text, View, useColorScheme, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
// (T741, T910) the faces per platform: the phone's TTF, each from its own weight's folder (`fonts.native.ts`); the web's
// WOFF2 from our own /assets/fonts/ (`fonts.web.ts`). `tools/font-imports.test.ts` holds both to the faces drawn.
import { FONT_SOURCES } from "./fonts";
import { useBrowserLook } from "./browserLook";
import "./highContrast";
import { CLARITY_BIG, type ClarityAnswer, applyLine, failedStartLine, restartsByItself, INSTALL_WORDS, WEB_RELOAD_WORDS, MAP_CREDITS, SETUP_WORDS, rolledBackLine, splashLineFor, startStage, versionHeaders } from "@app/core";
import { tilesHandles, createNet, shareFetch, freshFetch, timedFetch, loadManifest, createReportOutbox, versionedFetch, forecastModels, httpFeed, httpRivers, httpClarity, gaugeHistory, httpInSeason, httpRunTiming, httpStocking, httpDepthCharts, httpSalmonFeed, noteHeld, openRunTimingStore,
         type UpdateService, type WaterSource } from "@app/data";
import { AppTooOldError, type DownloadControls, type ReleaseLoader } from "@app/data/release";
import * as platform from "@app/data/release/platform";
import { storedHydat, openLayerStore, openLikeStore, openSalmonFeedStore, openGaugeHistoryStore, openInSeasonStore, openRiverStore, openClarityStore, openClarityPlacesStore, openStockingStore, openDepthChartStore, openInSeasonSeenStore, openInSeasonInboxStore, openFirstRunStore, openDataModeStore, openWalkthroughStore, openLocationAskStore, openAppUpdateStore, openRecentSearchStore, openRunSpeciesStore, openReportOutboxStore, openReportRefusedStore, openClarityOutboxStore, openClarityRefusedStore, openCrashSettingStore, openZoomButtonsStore, openThemeStore, openUnitsStore, openForecastModelStore, openLastPlaceStore, openCrashPendingStore, openCrashExitStore, openInstallIdStore, openFirstStartStore, openMeteo } from "@app/data/spots";
import { DepthUnitMapRoot, CAPPED_SCALE, connectivity, KeptRulesBar, ErrorState, setSynopsisNet, setSynopsisSource, Shell, THEMES, type ThemePick, UpdateToast, ReplacedBanner, LinkFailedBar, setCorridorService, setChartHasher, setNetworkCost, type ThemeName,
         platformLine, drawPhoneScreensOnWeb, type ShellProps } from "@app/ui-native";
import { LayoutWidthContext, liveFetch, NetRoot, releaseMapInput, releaseStatus, setAnglerProfile, teeConsoleErrors, createCrashReporter, createCrashSetting, CrashSettingRoot, createFirstStart, createZoomButtonsSetting, ZoomButtonsRoot, createUnitsSetting, UnitsRoot, createForecastModelSetting, ForecastModelRoot, NotifyRoot, AlertLinesRefresh, installCrashHandlers, installId, reportPastExits, crashWhere, useReleaseBoot, useBootTries, useRetryByItself, retriesByItselfNow, type MapTiles, 
         reportFailure, takeResumeNote,
         type AddressState, type PairingInput, type Route, type StatusSource,
         feedMoved, useGaugesBackOnline, useAppUpdate, createAddressHold, createLastPlace } from "@app/ui";
import { keepTheme, readTheme } from "./themeChoice";
import { useLinks } from "./useLinks";
import { useFirstDownload } from "./useFirstDownload";
import { LoadingScreen } from "./loadingScreen";
import { useUpdates } from "./useUpdates";
import { useSpotsApp } from "./spotsApp";
import { routeAddress, routeCamera, routeUrl, systemBack } from "./systemBack";
import { locate } from "./locate";
import { share } from "./share";
// (T390) the platform's way to a newer app: Play's in-app update, the App Store page, the staging APK page; none on the web
import { makeAppUpdater } from "./appUpdater";
import { startCamera, startLink } from "./startLink";
import { exitSource } from "./exitInfo";
import { trimOnPressure } from "./memoryTrim";
import { reloadPage } from "./replaced";
// (T1330) a downloaded release is put in use by restarting the app; where the reader was is kept across it
import { resumeStore } from "./resumeNote";
import { backgroundDownloads, excludeFromBackup, networkCost } from "./bgDownload";
import { corridorService } from "./corridorService";
import { clearMapCacheOnce } from "./mapCache";
import { releaseSplash } from "./splash";
import { addPrintStyle } from "./printStyle";
// (T234) the phone's local notifications (gauge alerts, new data ready) and their background check; none on the web
import { notifications } from "./notify";

import { MapGuardRoot } from "./mapGuardRoot";
import { appFeedGate, bootGate } from "./gates";
import { takeClarityPhoto } from "./clarityPhoto";
import { APP_ENV, APP_VERSION, MAP_GUARD_URL, ENDPOINTS, IMAGERY_TILES, MENU_INFO, CLARITY_URL, CRASH_URL, TEST_REPORTS, REPORT_URL, STORE_SHOTS } from "./config";

/*
 * THE RECENT ERROR LOG (menu: Report a problem): every console.error the app already logs is also kept in a small
 * in-memory ring, which a reader sees — and can switch off — in a report before sending it. The ring itself is never
 * stored or sent; uncaught errors go separately, scrubbed, under the Data switch (T242, below).
 */
teeConsoleErrors(console);
import { FISH_IMAGES } from "./fishImages.generated";

addPrintStyle();   // (T1674) the web only: a printed water prints whole
// (T319) a store-shots web build (never deployed) draws the phone's Spots and Help lines
if (STORE_SHOTS) drawPhoneScreensOnWeb(true);   // only the web reads it: the phone draws its own screens anyway

/**
 * (T41) THE WEB START LINK, read once (a test affordance; null on native and on a plain visit): the water, part, day,
 * tab, sheet, angler and palette the browser tools put on screen. The angler is the session's profile (D8), set here.
 */
const START = startLink();
// (T1264) and the map's spot (`?lat=&lon=&z=`): the page's own, unless a water link opens; held as the camera the map opens on
const START_CAMERA = startCamera(START);
/**
 * (T50) WHERE THE READER WAS, outside React. Android recreates the activity on a configuration change the manifest does
 * not take in place (the system font size, the display size): the JS runtime lives on but the React tree is mounted
 * again, and it opened on the Map, the water the reader had open gone. The Shell tells every move here; a remount opens
 * where it was. (Declaring `fontScale` handled instead left text laid out at the old size: Fabric's text measurements
 * do not hear the change.) A cold start begins empty, from the start link.
 */
const address = createAddressHold();   // (T2092) read as of today: a day picked ahead may have come since
const place: { route: Route | null; readonly address: AddressState | null; cameras: NonNullable<ShellProps["cameraHold"]> } =
  { route: null, get address() { return address.read(); }, cameras: START_CAMERA ? { browse: { current: START_CAMERA } } : {} };
if (START_CAMERA) routeCamera(START_CAMERA);
// (T221) and on the web the address bar follows it, so a refresh opens where the reader was
const holdPlace = (r: Route) => { place.route = r; routeUrl(r); };
// (T369 D10/D12) the day and the Conditions horizon: the address keeps them, and so does a recreated activity
const holdAddress = (a: AddressState) => { address.hold(a); routeAddress(a); };
if (START?.who) setAnglerProfile(START.who);

/**
 * Where everything is served from: ONE base, in `config.ts` (P10). In production these are R2 URLs and nothing else
 * changes.
 */
const FEED = ENDPOINTS.feed;

/**
 * (T251) EVERY DATA REQUEST SAYS WHICH APP ASKED, so the data worker's logs can tell versions apart: on a phone the
 * `X-App-Version` header and a User-Agent of our own on every request (the boot's and the update service's); on the web
 * the header on the update service's checks only (a custom header is a CORS preflight; the staging and production data
 * workers allow it, the local dev server's `serve-tiles` too once restarted), and the browser's own User-Agent.
 */
const WEB = Platform.OS === "web";
const VERSION_HEADERS = WEB
  ? (APP_ENV.env === "local" ? {} : versionHeaders(APP_VERSION, { platform: "web", ua: false }))
  : versionHeaders(APP_VERSION, { platform: platformLine(), ua: true });
// (T265) one request per URL in the air: the update service's check and the feed loader's read of the same index share it
// (T2129) on a phone "no kept copy" goes as a header too: its fetch drops the `cache` option
const FRESH_FETCH: typeof fetch = WEB ? (u, i) => fetch(u, i) : freshFetch((u, i) => fetch(u, i));
const SHARED_FETCH = shareFetch(FRESH_FETCH);
const DATA_FETCH: typeof fetch = Object.keys(VERSION_HEADERS).length
  ? versionedFetch(SHARED_FETCH, VERSION_HEADERS) : SHARED_FETCH;
const CHECK_FETCH = timedFetch(DATA_FETCH);
/**
 * (T242) APP ERRORS to our own server (the feeds worker's `POST /crash`; no third-party service): the Data switch "Send
 * crash reports" (default on), the uncaught-error catchers, and a fatal error kept from the last run, sent now.
 * The screen is reported as a KIND, with (T352) the open water's id and its pane, all read from the route the Shell
 * last told (`crashWhere(place.route)`), and the install id; nothing is sent offline or when the switch is off.
 */
const crashSetting = createCrashSetting(openCrashSettingStore());
/** (T1214) the "Zoom buttons" switch: off by default, kept on the device */
const zoomButtons = createZoomButtonsSetting(openZoomButtonsStore());
/** (T1458) the "Units" choice: Metric by default, kept on the device (T1397's stored "feet" reads as Imperial) */
const units = createUnitsSetting(openUnitsStore());
/** (T2169) "Forecast from": the river forecast the reader picked, kept on the device; the gauge feed reads it, so a new pick moves that feed */
const forecastModel = createForecastModelSetting(openForecastModelStore(), () => feedMoved("gauges"));
/** (T2120) where the map was left, on this device only: a fresh start opens there (a link's spot, the reader's location and a held camera first) */
const lastPlace = createLastPlace(openLastPlaceStore());
const LAST_CAMERA = lastPlace.read();
const holdCamera = (c: Parameters<typeof routeCamera>[0]) => { lastPlace.keep(c); routeCamera(c); };
/** (T1695) the Settings "Colours" choice, kept on the device */
const themeStore = openThemeStore();
const crashContext = { release: "none" };
/** (T1603) read before the id is made: a phone with an id already is an install from before the first download's page */
const firstStart = createFirstStart(WEB ? null : openFirstStartStore());
/** (T352) the random install id, made once on this device: crash reports and problem reports carry the same one */
const INSTALL = installId(openInstallIdStore());
if (!INSTALL.kept) console.warn("[crash-reports] the install id could not be stored; this run has its own");
/** (T1603) no error report leaves a new install before it has answered the first download's page, where the switch is: until then it is as
 *  offline (an error that ended the app is kept on the phone, and goes or is forgotten at a later start as the switch says) */
const crashOnline = () => firstStart.answered() && connectivity.online();
if (CRASH_URL) {
  const reporter = createCrashReporter({
    url: CRASH_URL, test: TEST_REPORTS, setting: crashSetting, online: crashOnline, store: openCrashPendingStore(),
    context: () => ({ app: MENU_INFO.appBuild, env: APP_ENV.env, platform: platformLine(),
                     release: crashContext.release, install: INSTALL.id, ...crashWhere(place.route) }),
  });
  installCrashHandlers(reporter);
  // a kept JS fatal error first, then why earlier runs ended (Android: native crashes, ANRs, low-memory kills)
  void reporter.flush().then((jsFatalSent) => reportPastExits({
    reporter, source: exitSource, seen: openCrashExitStore(), setting: crashSetting, online: crashOnline, jsFatalSent }));
}
/**
 * (T1330) THE RESUME NOTE the restart before this launch kept (`@app/ui` `resume.ts`), taken once, before anything
 * renders (a corrupt one is reported): the place it left from is opened once through the link path, and the set that
 * was in use tells the first boot whether the restart applied its release (`bootSaid`). Each is consumed at its first
 * use, so a remount of the tree (an Android configuration change) neither reopens it nor says "Updated to" again.
 */
const RESUME = takeResumeNote(resumeStore);
let resumeOpen = RESUME?.open ?? null;
const takeResume = () => { const o = resumeOpen; resumeOpen = null; return o; };
let resumeBefore = RESUME ? { before: RESUME.before, at: RESUME.at } : null;
const takeRestarted = () => { const r = resumeBefore; resumeBefore = null; return r; };
/** (T251) the Updates log's "simulate offline": the update service is told the network is down while on */
const devOffline = { on: false };
// (T1549) Android: a satellite download goes on after the app is closed (a foreground service); null elsewhere
setCorridorService(corridorService);
setChartHasher(backgroundDownloads);
setNetworkCost(networkCost);
// (T1584) the phone: Mapbox's copies of the app's own tiles dropped once, before the map is drawn (nothing on the web).
// Owner 2026-12-15: "report only no toast but make sure the app will try again behind the scenes": a failure is
// reported, nothing is marked, and the next launch tries again (`@app/map/map-cache`)
void clearMapCacheOnce(reportFailure);

/**
 * (T254) THE APP'S LINE: one `Net` — the low-bandwidth mode (set by `useNetState` below from the Data setting, the
 * platform's word and the app's own meter), the order a poor line takes the release files in, the resilient download
 * and what is downloading now. The boot's web source, the rule book and every screen share it.
 */
const NET = createNet({ online: { online: () => !devOffline.on && connectivity.online(),
                                  subscribe: (on) => connectivity.subscribe(on) } });
setSynopsisNet({ low: () => NET.mode().low, bps: () => NET.meter.bps(), meter: NET.meter, online: NET.online,
                 waitOnline: NET.waitOnline });

/** (T254) How long the app, its data open, waits for its type faces before it draws in the system face. */
const FONT_WAIT_MS = 4000;

export default function App() {
  const scheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeName | null>(() => START?.theme ?? readTheme(themeStore));
  const chooseTheme = useCallback((t: ThemePick) => { setTheme(t === "auto" ? null : t); keepTheme(themeStore, t); }, []);

  // The Layers sheet's choice (the Spots switch and the rest), kept beside the spots so a reload opens the maps as left
  const layerStore = useMemo(() => openLayerStore(), []);
  // T51: the last fetched "Like your visit?" forecast per spot, so a spot opened offline still compares (a cache)
  const likeStore = useMemo(() => openLikeStore(), []);
  // Open-Meteo: no key, and it has an archive endpoint — which is what lets a spot pinned
  // with no signal be filled in later from the day it was actually made.
  // (T298) live data counts as loading (the phone's slow-line banner is said only while it does)
  const weather = useMemo(() => openMeteo(liveFetch(timedFetch(fetch))), []);
  // T170/T274: HYDAT's daily means from our data host, for a spot's visit day older than the feed's record (one small file per station)
  const hydat = useMemo(() => storedHydat(ENDPOINTS.hydat, timedFetch(fetch)), []);
  // (T231) the gauge index is the update service's to renew: once read it is held until the service offers a newer one
  // (T315) and every station's last week kept on the phone (each station file read, and the publisher's feed-wide
  // newest rows on each feed update): offline, a Conditions chart still draws its measured line, "as of" its age
  // (T676 item 2) ONE FEED GATE, the release gate's version rule: an index stamped for a newer app is refused by its
  // reader (the capture answers) and raises the update prompt (`updates.needsApp`). The web is gated the same (T1465):
  // a tab left open across a site deploy runs old code against newer feeds
  const feedGate = useMemo(() => appFeedGate(APP_VERSION), []);
  // (T2165) which gauges answer a stretch of river, where the gauge feed says so; nothing gives it yet, and then nothing is asked for
  const rivers = useMemo(() => httpRivers(FEED, openRiverStore(), fetch, { onPoints: () => feedMoved("gauges") }), []);
  // (T2181) how clear the rivers are, where the gauge feed gives it; nothing gives it yet, and then nothing is asked for
  const clarity = useMemo(() => httpClarity(FEED, openClarityStore(), fetch, { places: openClarityPlacesStore() }), []);
  const feed = useMemo(() => httpFeed(FEED, liveFetch(SHARED_FETCH), {
    rivers, clarity, indexHeld: true, history: gaugeHistory(openGaugeHistoryStore()),
    online: () => !devOffline.on && connectivity.online(), gate: feedGate, models: forecastModels(forecastModel.get),
    onLate: () => feedMoved("gauges") }), []);   // (T1951) the saved copy stood in on a weak line; the feed's own is in now
  useEffect(() => { void feed.syncObservations?.(); }, [feed]);
  useGaugesBackOnline(connectivity, feed);
  // T211: the live DFO salmon rules, the last capture kept on the device for offline
  const salmonFeed = useMemo(() => httpSalmonFeed(ENDPOINTS.dfoFeed, openSalmonFeedStore(), timedFetch(FRESH_FETCH), { gate: feedGate }), []);
  // (T1671) DFO's not-yet-placed list came on a later try: the open page and the bell read it in place
  useEffect(() => salmonFeed.onMore?.(() => feedMoved("dfo")), [salmonFeed]);
  // T230: the provincial in-season changes and where each applies, the last capture kept for offline; the ids shown
  const inSeason = useMemo(() => httpInSeason(ENDPOINTS.inSeason, openInSeasonStore(), timedFetch(FRESH_FETCH), { gate: feedGate }), []);
  // T200: the stocked fish, read when a Facts page or the Facts map asks; the last capture kept for offline
  const depthCharts = useMemo(() => httpDepthCharts(ENDPOINTS.charts, openDepthChartStore(), timedFetch(FRESH_FETCH), { gate: feedGate }), []);
  const stocking = useMemo(() => httpStocking(ENDPOINTS.stocking, openStockingStore(), timedFetch(FRESH_FETCH), { gate: feedGate }), []);
  const inSeasonSeen = useMemo(() => openInSeasonSeenStore(), []);
  const inSeasonInbox = useMemo(() => openInSeasonInboxStore(), []);
  // T236: the first-run notice (not legal advice), once per device
  const firstRun = useMemo(() => openFirstRunStore(), []);
  const walkthrough = useMemo(() => openWalkthroughStore(), []);
  // (T384) the first open asks for the reader's location once; this keeps that it has
  const locationAsk = useMemo(() => openLocationAskStore(), []);
  // (T390) a newer app, asked at most once a device day (the bell's "App update" section)
  const appUpdater = useMemo(() => makeAppUpdater(APP_VERSION), []);
  const appUpdateStore = useMemo(() => (appUpdater ? openAppUpdateStore() : null), [appUpdater]);
  const recentSearches = useMemo(() => openRecentSearchStore(), []);
  // (T261) the species the Runs tab paints, kept between visits
  const runSpeciesStore = useMemo(() => openRunSpeciesStore(), []);
  // (T254) low-bandwidth mode: the More → Data setting (kept on the device), the platform's word, the meter → one mode
  const dataModeStore = useMemo(() => openDataModeStore(), []);
  // T199: the run timing (its own feed, `runtiming/` on the data origin) — read the first time Run timing is chosen
  // (T552 item 6) the section handles of the tiles this device draws: a capture bound to them is never overwritten by
  // a run-timing set published for another atlas (set from the booted release below)
  const drawnHandles = useRef<string | null>(null);
  const runTiming = useMemo(() => httpRunTiming(`${ENDPOINTS.base}/runtiming`, openRunTimingStore(), fetch,
                                                { handles: () => drawnHandles.current, gate: feedGate }), []);

  // THE RELEASE: manifest → (native: install / update) → paint, then the Shell. (T231) The phone's background install
  // is the update service's (`deferUpdate`: it holds a large set for Wi-Fi); (T1330) a staged update is opened by the
  // launch after the app's restart (`restartForUpdate`).
  // (T262) a failed first start is tried again: twice by itself (a DNS miss, a dropped line), then on the reader's Retry;
  // (T760) one try at a time, and a connection's failure also once a minute by itself behind its words (`useBootTries`)
  const tries = useBootTries();
  const [autoTries, setAutoTries] = useState(0);
  const updatesRef = useRef<UpdateService | null>(null);
  // (T1109) the download screen's buttons, while an install before the map runs
  const [controls, setControls] = useState<DownloadControls | null>(null);
  const download = useFirstDownload({ phone: !WEB, firstStart, updates: updatesRef });
  useEffect(() => { firstStart.reportLoadFailure(); }, []);
  const boot = useReleaseBoot(useMemo(() => ({
    manifestUrl: ENDPOINTS.manifest, releaseBase: ENDPOINTS.release, wasmBase: ENDPOINTS.sqlWasm, platform, feed, rivers,
    salmonFeed, deferUpdate: true, net: NET, background: backgroundDownloads, mobileData: download.gate, beforeBackground: download.beforeBackground, onControls: setControls,
    // (T722 F6) iOS: the release is kept out of the device's backup (null on Android and the web)
    noBackup: excludeFromBackup,
    // (T251) a phone's requests name the app; the first install, and the web's boot (T1465: the data can be ahead of the
    // site), are gated by the release's minAppVersion
    ...bootGate(APP_VERSION, WEB ? null : DATA_FETCH),
  }), [feed, salmonFeed, download.gate, download.beforeBackground]), tries.attempt, tries.quiet);
  const settleTries = tries.settle;
  useEffect(() => settleTries(boot), [boot, settleTries]);
  const booted = boot.state === "ready" ? boot.booted : null;
  if (booted) crashContext.release = booted.manifest.data_release;
  useEffect(() => { if (booted) firstStart.opened(); }, [booted]);
  // (T234) the background check's "new data ready" compares against the release in use: noted on every open
  const heldRelease = booted?.manifest.data_release ?? null;
  useEffect(() => {
    if (!heldRelease || !notifications) return;
    try { notifications.settings.update(noteHeld(heldRelease)); } catch (e) { reportFailure(e); }
  }, [heldRelease]);
  // (T237) problem reports: POSTed to the report endpoint, or kept on the device and sent with the service's retry
  const reportOutbox = useMemo(() => (REPORT_URL ? createReportOutbox({
    url: REPORT_URL, test: TEST_REPORTS, store: openReportOutboxStore(), refusedStore: openReportRefusedStore(), online: () => !devOffline.on && connectivity.online() }) : null), []);
  // (T2171) clarity answers: an outbox of their own, sent with the same retry; one with a photo goes after the rest
  const clarityOutbox = useMemo(() => (CLARITY_URL ? createReportOutbox<ClarityAnswer>({
    what: "clarity", url: CLARITY_URL, big: CLARITY_BIG, test: TEST_REPORTS, store: openClarityOutboxStore(), refusedStore: openClarityRefusedStore(), online: () => !devOffline.on && connectivity.online() }) : null), []);
  // (T231, T1330) the data's updates while the app is open, the restart that puts one in use, and the lines both say
  const { updates, updateLog, updatesLog, restartForUpdate, toast, clearToast, replacedNotice, keptRules, appUpdater: shellUpdater, appUpdateStarted } = useUpdates({
    web: WEB, boot, feed, salmonFeed, inSeason, reportOutbox, clarityOutbox, net: NET, feedGate, checkFetch: CHECK_FETCH, dataFetch: DATA_FETCH,
    place, takeRestarted, devOffline, appUpdater, updatesRef });
  const menuInfo = useMemo(() => ({ ...MENU_INFO, updatesLog, report: reportOutbox, clarity: clarityOutbox, clarityPhoto: takeClarityPhoto, install: INSTALL.id }), [updatesLog, reportOutbox, clarityOutbox]);

  const data = useMemo((): { source: WaterSource; status: StatusSource; pairing: PairingInput;
                             tiles: MapTiles & { imagery: string }; loader: ReleaseLoader } | null => {
    if (boot.state !== "ready") return null;
    const b = boot.booted;
    // the tiles, mask, basemap and map assets from the release when it names them, else the dev server's; the pair
    // is proven against the tiles DRAWN (`releaseMapInput`, tested in ui/release.test.ts)
    // T01: the loader goes to the water screen too — the Regulations page reads water / regs-<region> / regs-sid
    // through it (no regs store file of its own)
    // the satellite imagery is the provider in use's (`IMAGERY`: Esri's), online (never in a release): `IMAGERY_TILES`
    const m = releaseMapInput(b, ENDPOINTS.tiles);
    return { source: b.source, status: releaseStatus(b.loader), ...m,
             tiles: { ...m.tiles, imagery: IMAGERY_TILES },
             loader: b.loader };
  }, [boot]);
  useEffect(() => { const t = data?.pairing.manifest.tiles.current?.id; drawnHandles.current = t ? tilesHandles(data!.pairing.manifest, t) : null; }, [data]);

  // the web's start link, tapped links and notifications, the place a restart left, and the line they say (`useLinks.ts`)
  const links = useLinks({ startLink: START, data, setTheme, resumed: RESUME !== null, takeResume, onRoute: holdPlace, onStockingAlert: stocking.look });
  const start = links.start;
  // (T360) Android asking for memory back: the maps drop what they do not draw (native), the databases their page caches
  useEffect(() => (data ? trimOnPressure(data.loader, reportFailure) : undefined), [data]);

  const dataSource = data?.source ?? null;
  // (T1423) the spots (phone only; the web's is empty): store, photos, writes, refresh, follow, the day's flow
  const spotsApp = useSpotsApp({ dataSource, weather, feed, hydat, online: () => !devOffline.on && connectivity.online() });

  // (T262) what a failed start says: the reader's words (an app too old to read this release says so); the exception
  // and the dev server hint only in a local build
  const tooOld = boot.state === "failed" && boot.error instanceof AppTooOldError;
  // (T760) a failure the app does not start over from by itself (a stuck download was already queued again): shown at once
  const shownAtOnce = boot.state === "failed" && !restartsByItself(boot.error.message);
  useEffect(() => {
    if (boot.state !== "failed" || tooOld || shownAtOnce || autoTries >= 2) return;
    const t = setTimeout(() => { setAutoTries((n) => n + 1); tries.again(false); }, 2000 * (autoTries + 1));
    return () => clearTimeout(t);
  }, [boot, tooOld, shownAtOnce, autoTries, tries.again]);
  // (T760) the reader is asked something by a try of the app's own (the first download, mobile data, the notification's leave): the loading
  // screen shows the question; the failure would hide it
  const failed = boot.state === "failed" && (tooOld || shownAtOnce || autoTries >= 2) && !download.asking
    ? boot.error.message : null;
  // (T760, owner 2026-11-15 "keep trying by itself") a failure that is the connection's, on screen with its words and Try
  // again, is also tried again by the app once a minute (in the foreground, one try at a time), so the install finishes
  // without a tap when the line is back; the try stays behind the words until the line answers (`useReleaseBoot` quiet)
  // ("unknown" before the first event on some starts counts as the foreground; only "background" stops the clock)
  const [appActive, setAppActive] = useState(AppState.currentState !== "background");
  /** (T1175) bumped on each return to the app: the too-old start's store check asks again, as the Shell's does */
  const [bootResumed, setBootResumed] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      setAppActive(st !== "background");
      if (st === "active") setBootResumed((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  useRetryByItself(retriesByItselfNow(boot, failed !== null, appActive), () => tries.again(true));
  // (T390) a first start refused for an old app: the strong prompt and the same Update button as the bell's
  // (T1175) and the version the release asks for: Update only for a store build that reaches it
  const bootNeeds = boot.state === "failed" && boot.error instanceof AppTooOldError ? boot.error.needsApp : null;
  const bootUpdate = useAppUpdate(tooOld ? appUpdater : null, appUpdateStore, { offline: false, tooOld, needs: bootNeeds, resume: bootResumed });
  const bootUpdateVM = tooOld ? bootUpdate?.vm ?? null : null;
  const firstRunOffline = boot.state === "failed" && boot.firstRunOffline;
  // (T722 F9) a download that will not fit says how much space it needs (not "Check the connection")
  const bootSaidWords = boot.state === "failed" ? boot.said : null;
  const retryBoot = tries.tap;
  const stage = boot.state === "loading" ? boot.stage : boot.state === "failed" ? "manifest" : "paint";
  const progress = boot.state === "loading" ? boot.progress : null;
  // T215: our copy of the synopsis PDF (the release names it; fetched on the first highlighted open, from the release
  // base on web and phone alike — it is not part of the installed set). None: "open the PDF" stays the plain link.
  const synopsis = boot.state === "ready" ? boot.booted.manifest.synopsis : null;
  useEffect(() => {
    setSynopsisSource(synopsis?.sha256 && synopsis.bytes
      ? { url: `${ENDPOINTS.release}${synopsis.url}`, sha256: synopsis.sha256, bytes: synopsis.bytes, append: synopsis.append ?? null,
          // (T285) this release's files may be gone (404): the live manifest names the same synopsis under the live release
          alternate: async () => {
            const live = (await loadManifest(ENDPOINTS.manifest, undefined, timedFetch(FRESH_FETCH))).synopsis;
            return live?.sha256 === synopsis.sha256 && live?.url ? `${ENDPOINTS.release}${live.url}` : null;
          } } : null);
  }, [synopsis]);

  // a phone whose newest set would not open went back to the one it replaced: said, above the map
  const rolledBack = boot.state === "ready" ? boot.booted.rolledBack : null;

  // (T244) one pun per opening, under the loading fish
  const splashLine = useMemo(() => splashLineFor(Math.random() * 1e6), []);
  const name: ThemeName = theme ?? (scheme === "dark" ? "dark" : "light");
  const palette = THEMES[name];
  useBrowserLook(name === "dark", palette.page);

  // The faces are named in @app/ui-native/type.ts and loaded here, so that package stays
  // free of platform imports. Until they land, hold the splash rather than paint the whole
  // app in the system face and reflow it a beat later.
  const [fontsIn, fontError] = useFonts(FONT_SOURCES);
  // (T254) BUT NEVER FOREVER: on a slow line the web's font check gives up after 12 s (expo-font's FontObserver) and
  // `useFonts` reports an error, never ready — the app sat on "Loading type…" for good (measured: Slow 3G, a local
  // build). A failed check, or FONT_WAIT_MS with the data already open, draws the app in the system face; the faces swap
  // in when their files land (the @font-face rules are injected either way).
  const [fontWaitOver, setFontWaitOver] = useState(false);
  useEffect(() => {
    if (fontsIn || !data) return;
    const t = setTimeout(() => setFontWaitOver(true), FONT_WAIT_MS);
    return () => clearTimeout(t);
  }, [fontsIn, data]);
  const ready = fontsIn || !!fontError || fontWaitOver;
  // (T244) the native splash is let go when the boot screen's fish is up (BootScreen); a start that skips that screen lets it go here
  useEffect(() => { if (failed || (ready && data)) releaseSplash(); }, [failed, ready, data]);
  const bootWords = progress?.setup ? SETUP_WORDS.title : (stage === "apply" ? applyLine(boot.state === "loading" ? boot.release : null) : startStage(!ready && data ? "fonts" : stage));

  // (T45) THE WINDOW'S WIDTH, read here and nowhere else in the app: every screen takes its layout class from it
  // (@app/ui `useLayoutClass`), so a component arranges itself for a phone, a tablet or a desktop without reading the window
  const { width } = useWindowDimensions();

  return (
    <LayoutWidthContext.Provider value={width}>
    {/* THE SYSTEM BARS' INSETS, read here and nowhere else (T50): Android draws edge-to-edge (API 35), so without them the
        status bar sat over the top bar, the back links and Close (and swallowed their taps), and the gesture handle over
        the tab bar. RN's own SafeAreaView padded iOS only; react-native-safe-area-context pads every edge on both. */}
    <SafeAreaProvider>
    <NetRoot net={NET} connectivity={connectivity} store={dataModeStore}>
    <MapGuardRoot url={WEB ? null : MAP_GUARD_URL} firstStart={firstStart}>
    <CrashSettingRoot setting={CRASH_URL ? crashSetting : null}>
    <ZoomButtonsRoot setting={zoomButtons}>
    <UnitsRoot setting={units}><ForecastModelRoot setting={forecastModel}>
    <DepthUnitMapRoot>
    <NotifyRoot controls={notifications}>
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.card }}>
      <StatusBar barStyle={name === "dark" ? "light-content" : "dark-content"} />
      {failed ? (
        <View testID="boot-failed" style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32,
                       gap: 8 }}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.ink, fontSize: 16, textAlign: "center" }}>
            {INSTALL_WORDS.failed}
          </Text>
          {WEB && tooOld ? (
            <ErrorState palette={palette} size="body" align="center" testID="boot-reload" message={WEB_RELOAD_WORDS.line}
                        onRetry={reloadPage}
                        retryLabel={WEB_RELOAD_WORDS.button} retryTestID="boot-reload-action" />
          ) : bootUpdateVM ? (
            <ErrorState palette={palette} size="body" align="center" testID="boot-app-update"
                        message={[bootUpdateVM.text, bootUpdateVM.said].filter(Boolean).join(" ")}
                        onRetry={bootUpdateVM.button ? bootUpdate!.update : undefined}
                        retryLabel={bootUpdateVM.button?.label} retryTestID="boot-app-update-action" />
          ) : (
            <ErrorState palette={palette} size="body" align="center"
                        message={tooOld ? failed : bootSaidWords ?? failedStartLine(failed, firstRunOffline)}
                        onRetry={tooOld ? undefined : retryBoot} retryLabel={INSTALL_WORDS.retry} retryTestID="boot-retry" />
          )}
          {APP_ENV.env === "local" && (
            <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.faint, fontSize: 12, textAlign: "center" }}>
              {`${failed} ${INSTALL_WORDS.serve}`}
            </Text>
          )}
        </View>
      ) : ready && data && start !== undefined ? (
        <View style={{ flex: 1 }}>
        {/* (T369) a start that opened less than its link named says so (a place this release does not hold) */}
        {links.notice && (
          <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="start-notice" accessibilityRole="button" onPress={links.shutNotice}
                style={{ color: palette.sub, fontSize: 12, paddingVertical: 6, paddingHorizontal: 12 }}>
            {links.notice}
          </Text>
        )}
        <LinkFailedBar palette={palette} fail={links.fail} />
        {/* (T1016) the page is older than what the server serves: one line, one action */}
        <ReplacedBanner palette={palette} notice={replacedNotice} />
        <KeptRulesBar palette={palette} notice={keptRules} onLoad={restartForUpdate} />
        {rolledBack && (
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 12, paddingVertical: 6, paddingHorizontal: 12 }}>
            {rolledBackLine(rolledBack)}
          </Text>
        )}
        <AlertLinesRefresh source={data.source} controls={notifications} />
        <Shell source={data.source} palette={palette} loader={data.loader} menuInfo={menuInfo}
               // (T231) the sync icon reads the update service; (T1330) "Apply now" restarts the app onto a ready update
               updates={updates} onApplyUpdate={restartForUpdate}
               // T129: the boot's manifest read seeds the service's first release check (`seedRelease`): no second request
               // (T186, Q164) the web fetches ahead after first paint; a phone holds the release installed
               prefetch={Platform.OS === "web"}
               // (T253) its background tier's steps go to the Updates log (development and staging builds)
               prefetchLog={updateLog ? updateLog.append : null}
               layerStore={layerStore} likeStore={likeStore}
               theme={name} themeName={name} themePicked={theme ?? "auto"}
               onTheme={chooseTheme} tiles={data.tiles}
               status={data.status} pairing={data.pairing}
               spots={spotsApp.spots} spotsReady={spotsApp.spotsReady}
               fishImages={FISH_IMAGES}
               systemBack={systemBack}
               initialRoute={place.route ?? start?.route} onRoute={links.onRoute} onPlaceNote={links.showPlaceNote} ask={links.ask} onLinkNotice={links.sayLinkNotice}
               initialDay={place.address ? place.address.day : start?.day ?? null}
               // (T1674) a link's day after the regulations' last one opened as today: said in the start notice's line
               onDayOutside={links.sayDayOutside}
               initialHorizon={place.address ? place.address.horizon : start?.horizon ?? null} onAddress={holdAddress}
               initialFacts={place.address ? place.address.facts : start?.facts ?? null}
               cameraHold={place.cameras} onCamera={holdCamera} lastCamera={LAST_CAMERA} regsStart={start?.regs ?? null} arriveAt={start?.arrive ?? null} fitAt={start?.fit ?? null}
               locate={locate} locationAsk={locationAsk} share={share}
               appUpdater={shellUpdater} appUpdateStore={appUpdateStore} onAppUpdateStarted={appUpdateStarted}
               weather={weather}
               photos={spotsApp.photos}
               onSaveSpot={spotsApp.onSaveSpot} onPatchSpot={spotsApp.onPatchSpot}
               spotsError={spotsApp.spotsError}
               feed={feed}
               inSeason={inSeason} inSeasonSeen={inSeasonSeen} inSeasonInbox={inSeasonInbox} salmonFeed={salmonFeed} firstRun={firstRun} walkthrough={walkthrough} recentSearches={recentSearches}
               runTiming={runTiming} stocking={stocking} depthCharts={depthCharts} runSpeciesStore={runSpeciesStore}
               refreshing={spotsApp.refreshing} refreshNone={spotsApp.refreshNone}
               onDeleteSpot={spotsApp.onDeleteSpot}
               onRefreshSpots={spotsApp.onRefreshSpots}
               hydat={hydat}
               onDayFlow={spotsApp.onDayFlow}
               // the map's credits name the publishers the Sources page names (`MAP_CREDITS`, @app/core menu/sources.ts)
               attribution={MAP_CREDITS} />
        {/* (T231) a downloaded update was put in use (T1330: by the restart before this launch): said */}
        <UpdateToast text={toast} palette={palette} onDone={clearToast} />
        </View>
      ) : (
        <LoadingScreen palette={palette} net={NET} line={splashLine} words={bootWords} stage={stage} progress={progress} download={download} controls={controls}
                       retry={WEB ? reloadPage : null} />
      )}
    </SafeAreaView>
    </NotifyRoot>
    </DepthUnitMapRoot>
    </ForecastModelRoot></UnitsRoot>
    </ZoomButtonsRoot>
    </CrashSettingRoot>
    </MapGuardRoot>
    </NetRoot>
    </SafeAreaProvider>
    </LayoutWidthContext.Provider>
  );
}
