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
import { AppState, Platform, Share, StatusBar, Text, View, useColorScheme, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
// (T741, T910) the faces per platform: the phone's TTF, each from its own weight's folder (`fonts.native.ts`); the web's
// WOFF2 from our own /assets/fonts/ (`fonts.web.ts`). `tools/font-imports.test.ts` holds both to the faces drawn.
import { FONT_SOURCES } from "./fonts";
import "./highContrast";
import { applyLine, DOWNLOAD_NOTE_WORDS, downloadFraction, failedStartLine, restartsByItself, INSTALL_WORDS, WEB_RELOAD_WORDS, stillLine, MAP_CREDITS, MOBILE_DATA_WORDS, mobileDataDecision, installLine, SETUP_WORDS, setupFraction, setupLine, netBanner, progressWords, rolledBackLine, splashLineFor, startStage, updatedToast, UPDATE_LOG_WORDS, UPDATE_WORDS, versionHeaders,
         versionLine, duringExternalFlow, failuresSent, inExternalFlow, now as clockNow } from "@app/core";
import { tilesHandles, createNet, shareFetch, timedFetch, loadManifest, createReportOutbox, createUpdateLog, createUpdateService, phoneNetwork, versionedFetch, httpFeed, gaugeHistory, httpInSeason, httpRunTiming, httpStocking, httpDepthCharts, httpSalmonFeed, manifestDate, noteHeld, openRunTimingStore,
         type Manifest, type UpdateService, type WaterSource } from "@app/data";
import { AppTooOldError, bootSaid, type MobileDataGate, type ReleaseLoader } from "@app/data/release";
import * as platform from "@app/data/release/platform";
import { storedHydat, openLayerStore, openLikeStore, openSalmonFeedStore, openGaugeHistoryStore, openInSeasonStore, openStockingStore, openDepthChartStore, openInSeasonSeenStore, openInSeasonInboxStore, openFirstRunStore, openDataModeStore, openWalkthroughStore, openLocationAskStore, openAppUpdateStore, openRecentSearchStore, openRunSpeciesStore, openUpdateStore, openUpdateLogStore, openReportOutboxStore, openReportRefusedStore, openCrashSettingStore, openZoomButtonsStore, openThemeStore, openUnitsStore, openCrashPendingStore, openCrashExitStore, openInstallIdStore, openFirstStartStore, openMeteo } from "@app/data/spots";
import { Button, DepthUnitMapRoot, CAPPED_SCALE, COHO_WIDTH, cohoHeight, connectivity, ErrorState, LoadingState, LoaderLine, loaderLineText, SayingLine, TYPE, setSynopsisNet, setSynopsisSource, Shell, StageBar, FirstDownload, THEMES, UpdateToast, ReplacedBanner, LinkFailedBar, setLinkFailedSink, setCorridorService, setChartHasher, type ThemeName,
         platformLine, drawPhoneScreensOnWeb, type ShellProps, type UpdatesLogControls } from "@app/ui-native";
import { LayoutWidthContext, liveFetch, NetRoot, useNet, useNetActivity, releaseMapInput, releaseStatus, setAnglerProfile, teeConsoleErrors, createCrashReporter, createCrashSetting, CrashSettingRoot, createFirstStart, createZoomButtonsSetting, ZoomButtonsRoot, createUnitsSetting, UnitsRoot, NotifyRoot, AlertLinesRefresh, installCrashHandlers, installId, reportPastExits, crashWhere, createReplacedState, useReplacedNotice, useLinkFail, useDownloadStill, useReleaseBoot, useBootTries, useRetryByItself, retriesByItselfNow, type MapTiles, type ReplacedRaised,
         loadRegsStore, reportFailure, resumeNoteOf, resumeNoteText, START_NOTICE_WORDS, startNeedsRelease, startNoticeLine, takeResumeNote,
         type AddressState, type PairingInput, type Route, type StartLink, type StatusSource,
         draftOpen, feedMoved, useAppUpdate } from "@app/ui";
import { onAppLink } from "./appLink";
import { keepTheme, readTheme } from "./themeChoice";
import { applyAppLink, nextAsk, shownNotice, stockedRequest, tapRequest, type OpenRequest } from "./appLinkOpen";
import { useSpotsApp } from "./spotsApp";
import { routeAddress, routeCamera, routeLinks, routeUrl, systemBack } from "./systemBack";
import { locate } from "./locate";
import { returnedFromBackground } from "./returnedFromBackground";
import { share } from "./share";
// (T390) the platform's way to a newer app: Play's in-app update, the App Store page, the staging APK page; none on the web
import { makeAppUpdater } from "./appUpdater";
import { resolveStart, startCamera, startLink } from "./startLink";
import { exitSource } from "./exitInfo";
import { trimOnPressure } from "./memoryTrim";
import { autoReload, dataReload, installReplaced, reloadPage } from "./replaced";
// (T1330) a downloaded release is put in use by restarting the app; where the reader was is kept across it
import { restart } from "./envStore";
import { setRestartStuckSink } from "./restartStuck";
import { RESUME_OPENS, resumePlace, resumeStore } from "./resumeNote";
import { backgroundDownloads, excludeFromBackup } from "./bgDownload";
import { corridorService } from "./corridorService";
import { clearMapCacheOnce } from "./mapCache";
import { releaseSplash } from "./splash";
import { addPrintStyle } from "./printStyle";
// (T234) the phone's local notifications (gauge alerts, new data ready) and their background check; none on the web
import { notifications, onTap, setWakeUpdates } from "./notify";

import { MapGuardRoot } from "./mapGuardRoot";
import { appFeedGate, bootGate } from "./gates";
import { APP_ENV, APP_VERSION, MAP_GUARD_URL, ENDPOINTS, IMAGERY_TILES, MENU_INFO, CRASH_URL, TEST_REPORTS, pickChannel, storedChannel, REPORT_URL, STORE_SHOTS, UPDATE_CHANNEL, UPDATES_LOG } from "./config";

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
const place: { route: Route | null; address: AddressState | null; cameras: NonNullable<ShellProps["cameraHold"]> } =
  { route: null, address: null, cameras: START_CAMERA ? { browse: { current: START_CAMERA } } : {} };
if (START_CAMERA) routeCamera(START_CAMERA);
// (T221) and on the web the address bar follows it, so a refresh opens where the reader was
const holdPlace = (r: Route) => { place.route = r; routeUrl(r); };
// (T369 D10/D12) the day and the Conditions horizon: the address keeps them, and so does a recreated activity
const holdAddress = (a: AddressState) => { place.address = a; routeAddress(a); };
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
const SHARED_FETCH = shareFetch((u, i) => fetch(u, i));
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
let resumeBefore = RESUME ? { before: RESUME.before, at: RESUME.at } : null;
/** (T251) the Updates log's "simulate offline": the update service is told the network is down while on */
const devOffline = { on: false };
// (T1549) Android: a satellite download goes on after the app is closed (a foreground service); null elsewhere
setCorridorService(corridorService);
setChartHasher(backgroundDownloads);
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

/** (T254) Under the start spinner on a slow or missing line: said, and how far the map's first file has come. */
function BootNetLine({ colour }: { colour: string }) {
  const { mode } = useNet();
  const now = useNetActivity(NET);
  const said = netBanner(mode);
  if (!said && !now.downloads.length) return null;
  const loaded = now.downloads.reduce((a, d) => a + d.loaded, 0);
  const total = now.downloads.every((d) => d.total !== null) ? now.downloads.reduce((a, d) => a + (d.total ?? 0), 0) : null;
  return (
    <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-slow" style={{ color: colour, fontSize: 12, textAlign: "center", paddingHorizontal: 24 }}>
      {[said, progressWords(loaded, total)].filter(Boolean).join(" · ")}
    </Text>
  );
}

/**
 * (T760) Under the first install's bar: said once the byte count has not moved for a minute (`useDownloadStill`), gone
 * when it moves. `bytes` null: not downloading (no line). (T738) The count is the bytes had as they are (`Progress.had`),
 * not the bar's held-up figure: a file queued again from zero is moving while the bar holds.
 */
function BootStillLine({ bytes, colour }: { bytes: number | null; colour: string }) {
  const { mode } = useNet();
  if (!useDownloadStill(bytes)) return null;
  return (
    <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-still" style={{ color: colour, fontSize: 13, textAlign: "center", paddingHorizontal: 24 }}>
      {stillLine(mode.offline)}
    </Text>
  );
}

/** The loader's height (its width is `COHO_WIDTH`): what the words hang below. */
const BOOT_LOADER_H = cohoHeight(COHO_WIDTH);
/** (T1603) the coho over the first download's page: smaller, so the page fits a small phone */
const FIRST_ASK_FISH = 120;
/**
 * (T244) THE LOADING SCREEN: the loader at the centre of the WINDOW, its pun beneath, then the step and the progress.
 * (T814, owner 2026-11-17) the loader is the owner's linocut coho (`LoadingState coho`, `COHO_WIDTH` wide), no longer the
 * circling fish; (T843) the native splash picture (`pnpm splash`) is the coho's first frame at this size, so the hand-off
 * is the same picture. The loader is drawn at once (`immediate`: no 300 ms hold) at the
 * centre of the window, not of the safe area (the native splash is centred in the window), so the insets' difference is
 * taken back out. Everything else hangs below it, so what arrives late (the step, a download bar) never moves it. The
 * native splash is let go once the loader is laid out.
 */
function BootScreen({ palette, line, words, saying = false, children }: {
  palette: (typeof THEMES)[ThemeName]; line: string; words: string; saying?: boolean; children?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onLayout = useCallback(() => {
    // two frames: the loader's sheet is drawn on the first one after layout
    requestAnimationFrame(() => requestAnimationFrame(releaseSplash));
  }, []);
  return (
    <View testID="boot-screen" style={{ flex: 1, transform: [{ translateY: (insets.bottom - insets.top) / 2 }] }}>
      <View style={{ position: "absolute", top: "50%", marginTop: -BOOT_LOADER_H / 2, left: 0, right: 0, alignItems: "center" }}
            onLayout={onLayout}>
        <LoadingState palette={palette} size={COHO_WIDTH} label={words} immediate coho />
      </View>
      <View style={{ position: "absolute", top: "50%", marginTop: BOOT_LOADER_H / 2 + 8, left: 0, right: 0, alignItems: "center", gap: 10 }}>
        {/* (T852) the line under the coho: the red rule, then the line small and muted */}
        <LoaderLine palette={palette}>
          {saying
            ? <SayingLine style={{ ...loaderLineText(palette), paddingHorizontal: 24 }} />
            : <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-line" style={{ ...loaderLineText(palette), paddingHorizontal: 24 }}>{line}</Text>}
        </LoaderLine>
        {/* (T852) the step beneath, a step quieter than the line above it (as in the owner's pick B) */}
        <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-words" style={{ ...TYPE.small, color: palette.sub, textAlign: "center", paddingHorizontal: 24 }}>{words}</Text>
        {children}
      </View>
    </View>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeName | null>(() => START?.theme ?? readTheme(themeStore));
  const chooseTheme = useCallback((t: ThemeName) => { setTheme(t); keepTheme(themeStore, t); }, []);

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
  const feed = useMemo(() => httpFeed(FEED, liveFetch(SHARED_FETCH), {
    indexHeld: true, history: gaugeHistory(openGaugeHistoryStore()),
    online: () => !devOffline.on && connectivity.online(), gate: feedGate }), []);
  useEffect(() => { void feed.syncObservations?.(); }, [feed]);
  // T211: the live DFO salmon rules, the last capture kept on the device for offline
  const salmonFeed = useMemo(() => httpSalmonFeed(ENDPOINTS.dfoFeed, openSalmonFeedStore(), timedFetch(fetch), { gate: feedGate }), []);
  // (T1671) DFO's not-yet-placed list came on a later try: the open page and the bell read it in place
  useEffect(() => salmonFeed.onMore?.(() => feedMoved("dfo")), [salmonFeed]);
  // T230: the provincial in-season changes and where each applies, the last capture kept for offline; the ids shown
  const inSeason = useMemo(() => httpInSeason(ENDPOINTS.inSeason, openInSeasonStore(), timedFetch(fetch), { gate: feedGate }), []);
  // T200: the stocked fish, read when a Facts page or the Facts map asks; the last capture kept for offline
  const depthCharts = useMemo(() => httpDepthCharts(ENDPOINTS.charts, openDepthChartStore(), timedFetch(fetch), { gate: feedGate }), []);
  const stocking = useMemo(() => httpStocking(ENDPOINTS.stocking, openStockingStore(), timedFetch(fetch), { gate: feedGate }), []);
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
  const runTiming = useMemo(() => httpRunTiming(`${ENDPOINTS.base}/runtiming`, openRunTimingStore(), timedFetch(fetch),
                                                { handles: () => drawnHandles.current, gate: feedGate }), []);

  // THE RELEASE: manifest → (native: install / update) → paint, then the Shell. (T231) The phone's background install
  // is the update service's (`deferUpdate`: it holds a large set for Wi-Fi); (T1330) a staged update is opened by the
  // launch after the app's restart (`restartForUpdate`).
  // (T262) a failed first start is tried again: twice by itself (a DNS miss, a dropped line), then on the reader's Retry;
  // (T760) one try at a time, and a connection's failure also once a minute by itself behind its words (`useBootTries`)
  const tries = useBootTries();
  const [autoTries, setAutoTries] = useState(0);
  /*
   * (T1603) A NEW INSTALL is asked on its own page (`firstAsk`), on Wi-Fi too; on mobile data its answer is the setting below.
   * (T298) A LARGE DOWNLOAD ON MOBILE DATA after that (the phone left Wi-Fi, or a set this app cannot read): the reader's setting (the update service keeps it: Always / Ask / Wi-Fi
   * only) decides; on Ask the boot screen asks once — "Download now" / "Wait for Wi-Fi" — and the answer is SAVED as
   * the setting (owner 2026-10-29), said in one line with where to change it. Held for Wi-Fi, the screen offers
   * "Download now" (this time only); the system's downloader starts by itself on Wi-Fi, the app open or not.
   */
  const updatesRef = useRef<UpdateService | null>(null);
  const [mobileAsk, setMobileAsk] = useState<{ bytes: number; answer: (a: "now" | "wifi") => void } | null>(null);
  // (T1603) a new install: the download asked for with its size, on Wi-Fi too, and what the app sends said first
  const [firstAsk, setFirstAsk] = useState<{ bytes: number; metered: boolean; answer: (a: "now" | "wifi") => void } | null>(null);
  useEffect(() => { firstStart.reportLoadFailure(); }, []);
  const [mobileSaved, setMobileSaved] = useState(false);
  const [wifiWait, setWifiWait] = useState<(() => void) | null>(null);
  // (T298) Android 13+: the system's download notification needs the app's leave to notify — asked once, with why
  const [askingNotify, setAskingNotify] = useState(false);
  const beforeBackground = useCallback(async () => {
    const bg = backgroundDownloads;
    if (!bg?.notificationsAllowed || !bg.askNotifications || await bg.notificationsAllowed()) return;
    setAskingNotify(true);
    try { await duringExternalFlow(() => bg.askNotifications!()); } finally { setAskingNotify(false); }
  }, []);
  const mobileGate = useMemo((): MobileDataGate | null => WEB ? null : {
    decide: async (bytes) => {
      const u = updatesRef.current;
      let metered = (await connectivity.meteredNow?.()) ?? false;
      if (!firstStart.answered()) {
        const a = await new Promise<"now" | "wifi">((answer) => setFirstAsk({ bytes, metered, answer }));
        setFirstAsk(null);
        firstStart.answer();
        if (metered) {   // the page said so: its answer is the mobile-data one too
          u?.setMobileData(a === "now" ? "always" : "wifi");
          setMobileSaved(true);
          return a === "now" ? "go" : "wifi";
        }
        metered = (await connectivity.meteredNow?.()) ?? false;   // asked on Wi-Fi: has the phone left it since?
      }
      const d = mobileDataDecision(u?.snapshot().mobileData ?? "ask", metered, bytes);
      if (d !== "ask") return d === "go" ? "go" : "wifi";
      const a = await new Promise<"now" | "wifi">((answer) => setMobileAsk({ bytes, answer }));
      setMobileAsk(null);
      u?.setMobileData(a === "now" ? "always" : "wifi");
      setMobileSaved(true);
      return a === "now" ? "go" : "wifi";
    },
    untilAllowed: async () => {
      if (!((await connectivity.meteredNow?.()) ?? false)) return "wifi";
      return new Promise<"wifi" | "now">((resolve) => {
        let off: (() => void) | undefined;
        const end = (r: "wifi" | "now") => { off?.(); setWifiWait(null); resolve(r); };
        off = connectivity.watchMetered?.((m) => { if (!m) end("wifi"); });
        setWifiWait(() => () => end("now"));
      });
    },
  }, []);
  const boot = useReleaseBoot(useMemo(() => ({
    manifestUrl: ENDPOINTS.manifest, releaseBase: ENDPOINTS.release, wasmBase: ENDPOINTS.sqlWasm, platform, feed,
    salmonFeed, deferUpdate: true, net: NET, background: backgroundDownloads, mobileData: mobileGate, beforeBackground,
    // (T722 F6) iOS: the release is kept out of the device's backup (null on Android and the web)
    noBackup: excludeFromBackup,
    // (T251) a phone's requests name the app; the first install, and the web's boot (T1465: the data can be ahead of the
    // site), are gated by the release's minAppVersion
    ...bootGate(APP_VERSION, WEB ? null : DATA_FETCH),
  }), [feed, salmonFeed, mobileGate, beforeBackground]), tries.attempt, tries.quiet);
  const settleTries = tries.settle;
  useEffect(() => settleTries(boot), [boot, settleTries]);
  const booted = boot.state === "ready" ? boot.booted : null;
  const bootedRef = useRef(booted);
  bootedRef.current = booted;
  if (booted) crashContext.release = booted.manifest.data_release;
  useEffect(() => { if (booted) firstStart.opened(); }, [booted]);
  // (T234) the background check's "new data ready" compares against the release in use: noted on every open
  const heldRelease = booted?.manifest.data_release ?? null;
  useEffect(() => {
    if (!heldRelease || !notifications) return;
    try { notifications.settings.update(noteHeld(heldRelease)); } catch (e) { reportFailure(e); }
  }, [heldRelease]);
  // (T234) a notification's tap: a gauge alert opens its water's Conditions (the one that started the app too)
  const [openRequest, setOpenRequest] = useState<OpenRequest | null>(null);
  // (T234 v1.1) a new-app-version tap: the bell opens on its App update, the version asked now
  const [openUpdate, setOpenUpdate] = useState(0);
  useEffect(() => onTap((d) => {
    if (d.kind === "gauge") setOpenRequest(tapRequest(d, nextAsk()));
    if (d.kind === "app") setOpenUpdate(nextAsk());
    if (d.kind === "stocking") setOpenRequest((was) => stockedRequest(d, nextAsk()) ?? was);
  }), []);
  // (T625) a tapped share link (Android App Links) opens its water through the same request, on the view the link names
  // (T605) and a region page's `/?fit=` opens the map framed on its box
  // (T1035) the link's `theme` is applied as the web's start link's is; (T1034) its `part` opens that part
  // (T1038) its day, horizon, page start, angler and `whole` as the web's start link hands them; a past day is said
  const [noticeShut, setNoticeShut] = useState(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [dayNotice, setDayNotice] = useState<string | null>(null);   // (T1674) the link's day was past the regulations' last one
  // (T1658) a dam or bridge picked in search that could not be found on its water: said in the same line
  const [placeNote, setPlaceNote] = useState<string | null>(null);
  const showPlaceNote = useCallback((l: string | null) => { setPlaceNote(l); if (l) setNoticeShut(false); }, []);
  // (T1925) a link that did not open is said over the map, with Try again, until it opens or the reader moves on
  const linkFail = useLinkFail(holdPlace);
  useEffect(() => onAppLink((o) => applyAppLink(o, { setTheme, setOpenRequest, setWho: setAnglerProfile,
                                                     setNotice: (l) => { setLinkNotice(l); setDayNotice(null); setNoticeShut(false); } }),
                             { resumed: RESUME !== null, onFail: linkFail.onFail }), []);
  // (T1330) the place the restart left from (the resume note): opened once, through the same link path
  useEffect(() => {
    const o = resumeOpen;
    resumeOpen = null;
    if (o) applyAppLink(o, { setTheme, setOpenRequest, setWho: setAnglerProfile,
                             setNotice: (l) => { setLinkNotice(l); setDayNotice(null); setNoticeShut(false); } });
  }, []);

  /*
   * (T231) THE UPDATE SERVICE (owner 2026-10-28: "check the data origin for new updates and download them"): the three
   * feeds and the release, checked on start, on the way back to the foreground, on an interval and on the sync icon;
   * an unchanged object costs a 304. A changed feed is handed to its loader whole; a newer release is staged beside the
   * one in use (verified) and (T1330) put in use by restarting the app, asked or on a return from the background, with
   * "Updated to …" on the launch that opens it.
   */
  // (T251) the Updates log: development and staging builds keep the last 200 events on the device
  const updateLog = useMemo(() => (UPDATES_LOG ? createUpdateLog({ store: openUpdateLogStore() }) : null), []);
  // (T237) problem reports: POSTed to the report endpoint, or kept on the device and sent with the service's retry
  const reportOutbox = useMemo(() => (REPORT_URL ? createReportOutbox({
    url: REPORT_URL, test: TEST_REPORTS, store: openReportOutboxStore(), refusedStore: openReportRefusedStore(), online: () => !devOffline.on && connectivity.online() }) : null), []);
  const updates = useMemo(() => createUpdateService({
    // (T1692) a check that never gets an answer would hold every later one; the release's own files keep no time limit
    fetch: CHECK_FETCH,
    outbox: reportOutbox,
    onEvent: updateLog ? updateLog.append : undefined,
    // (T251, T1064) a build can lag behind the data: a release asking for a newer app is not applied, on the web too (an
    // open tab keeps its old code until it reloads)
    appVersion: APP_VERSION,
    feedGate,
    feeds: [
      { id: "gauges", url: ENDPOINTS.checks.gauges,
        apply: (text) => { feed.offer!(JSON.parse(text)); void feed.syncObservations?.(); } },
      { id: "dfo", url: ENDPOINTS.checks.dfo, apply: (text) => salmonFeed.offer!(text) },
      // (T548) a feed this app cannot read throws: shown and reported, never recorded as updated
      { id: "inseason", url: ENDPOINTS.checks.inseason, apply: (text) => inSeason.offer!(text) },
    ],
    release: {
      manifestUrl: ENDPOINTS.manifest,
      held: () => bootedRef.current?.held ?? null,
      // (T912) the service's mobile-data rule goes with the download: a phone's system downloader carries it on closed
      stage: async (m, on, o) => {
        const b = bootedRef.current;
        if (!b) throw new Error(UPDATE_WORDS.sheet.notOpen);
        return b.stage(m, (p) => on(p.bytes, p.of), o);
      },
      // (T1310) Download now / Always while the update waits on Wi-Fi-only system downloads: handed over again with
      // mobile data (no boot: nothing in flight, nothing to hand over)
      remeter: async (metered) => { await bootedRef.current?.remeter?.(metered); },
      // (T1310) the stage's downloads are the system's: a big update on mobile data is queued Wi-Fi-only at once
      system: () => !!bootedRef.current?.remeter,
    },
    store: openUpdateStore(),
    // (T254) a slow line holds a LARGE update the way mobile data does (the setting for mobile data still lets it go):
    // a release set on one bar would starve every answer the reader asks for; (T265) the slow mode clearing looks again
    network: phoneNetwork(connectivity, NET, { offline: () => devOffline.on }),
    lifecycle: {
      subscribe: (on) => {
        let was = AppState.currentState;
        const sub = AppState.addEventListener("change", (st) => { if (st === "active" && was !== "active") on(); was = st; });
        return () => sub.remove();
      },
    },
  }), [feed, salmonFeed, inSeason, updateLog, reportOutbox]);
  updatesRef.current = updates;
  // started once the release is open (the service compares against the set in use); the boot's manifest read seeds it
  const started = useRef(false);
  useEffect(() => {
    if (!booted || started.current) return;
    started.current = true;
    if (booted.latest) updates.seedRelease(booted.latest);
    updates.start();
  }, [booted, updates]);
  useEffect(() => () => updates.stop(), [updates]);
  // (T739) a push wake-up checks through this service (it starts a newer release's download when the setting allows)
  useEffect(() => { setWakeUpdates(updates); return () => setWakeUpdates(null); }, [updates]);
  const [toast, setToast] = useState<string | null>(null);
  // (T1330 review) a restart that did not happen, asked from outside React (the development switches), said on the toast
  useEffect(() => setRestartStuckSink(setToast), []);
  /**
   * (T1330) THE ONE RESTART. Where the reader is (the Shell's last word: `place`) and the set in use go in the resume
   * note, written only once the restart is really asked (`asked`: past its foreground check), then the app starts again
   * (`restart`, watched). A restart refused or still not made (`stuck`, reported by it) says "close and reopen" on the
   * toast, and its note is taken back, so a later cold start never reads a stale `before`. A note that cannot be
   * written or taken back is reported (the app then opens on the map, or as any launch).
   */
  const restartNow = useCallback(() => { void (async () => {
    // (T1698) the open part as a place on its river, read before the restart: the new release may number the parts another way
    let from = place.route, at = await resumePlace(bootedRef.current?.loader ?? null, from);
    // the reader may open another water during those reads: its place is asked once more, then it goes without one
    if (place.route !== from) { from = place.route; at = await resumePlace(bootedRef.current?.loader ?? null, from); }
    const note = resumeNoteText(resumeNoteOf(RESUME_OPENS ? place.route : null, RESUME_OPENS ? place.address : null,
                                             bootedRef.current?.held ?? null, clockNow(), place.route === from ? at : "unread"));
    restart({
      asked: () => { try { resumeStore.put(note); } catch (e) { reportFailure(e); } },
      stuck: () => {
        try { resumeStore.take(); } catch (e) { reportFailure(e); }
        setToast(UPDATE_WORDS.restartStuck);
      },
    });
  })().catch(reportFailure); }, []);
  /** (T1330) A staged update put in use: only while the update service holds one ready. */
  const restartForUpdate = useCallback(() => {
    if (updates.snapshot().release?.phase !== "ready") return;
    restartNow();
  }, [updates, restartNow]);
  // (T1330, owner 2026-11-30) back from the background with an update ready: restarted onto it (the other way in is
  // "Apply now"; never while the reader looks at the map)
  useEffect(() => {
    let was = AppState.currentState;
    // (T723 G2) from the BACKGROUND only: iOS's "inactive" (Control Center, a permission alert) is not a return
    // (T1330 review) and never from one of the phone's own flows (a permission dialog, the camera or the photo picker,
    // the share chooser): Android puts the app in the background for those too (core `inExternalFlow`)
    // (T1698) nor while a spot, a visit, an alert or a report is being written (`draftOpen`): on a return after it is done
    const sub = AppState.addEventListener("change", (st) => {
      if (returnedFromBackground(was, st) && !inExternalFlow() && !draftOpen()) restartForUpdate();
      was = st;
    });
    return () => sub.remove();
  }, [restartForUpdate]);
  // THE LAUNCH THAT APPLIED A SET: told to the service, and said ("Updated to …") — one rule (`bootSaid`) for every
  // launch. (T585 F12) A cold start that opens a set staged earlier applies it too; (T1330) the web's restart is told by
  // the resume note's set; a rollback names the refused release, which this session then never offers again.
  const said = useRef(false);
  useEffect(() => {
    if (boot.state !== "ready" || said.current) return;
    said.current = true;
    const r = resumeBefore;
    resumeBefore = null;
    const out = bootSaid({ booted: boot.booted, before: r?.before ?? null });
    // (T555) the launch went back to the set it had (the release was refused or is being retried): nothing was applied —
    // the banner (`rolledBackLine`) says so; the service names the refused release and never toasts "Updated to …"
    if (out.kind === "not-applied") { updates.notApplied(out.refused, out.reason); return; }
    if (out.kind !== "applied") return;
    // (T1330) the time from the restart's ask to the new map, for the Updates log
    updates.applied(out.release, { from: out.from, ...(r ? { ms: clockNow() - r.at } : {}) });
    setToast(updatedToast(manifestDate(boot.booted.manifest)));
  }, [boot, updates]);
  const clearToast = useCallback(() => setToast(null), []);
  // (T723 G9) a link the phone would not open is said on the same toast (and was reported by `openLink`)
  useEffect(() => setLinkFailedSink(setToast), []);
  // (T1016) a page older than what the server serves (a web tab across releases or a site deploy): a 404 of a set the
  // live pointer no longer names, or a chunk gone after a deploy, is reported as expected and (owner 2026-11-24, "Always
  // auto refresh") refreshes the page by itself once its report is on the line: data, the app's one restart, once per
  // release (replaced.web.ts `dataReload`, T1330); code, a reload once per page code (`autoReload`). Only a refresh that
  // could not be made shows the notice (its action the same refresh by hand) and is reported as a defect.
  // set on every render, before any effect: a verdict (raised from a failure's report) always meets this render's closures
  const refreshRef = useRef<(r: ReplacedRaised) => Promise<string | null>>(null!);
  refreshRef.current = (r) => Promise.resolve(r.kind === "code" ? autoReload() : dataReload(r.release, restartNow));
  const heldRef = useRef(heldRelease);
  heldRef.current = heldRelease;
  const replacedState = useMemo(() => createReplacedState({ refresh: (r) => refreshRef.current(r), sent: failuresSent,
                                                            inUse: () => heldRef.current }), []);
  // every set this page has opened (T1330: one, an update restarts the page), the one in use last
  const openedSets = useRef<Manifest[]>([]);
  if (booted && openedSets.current[openedSets.current.length - 1] !== booted.manifest) openedSets.current.push(booted.manifest);
  useEffect(() => installReplaced({ state: replacedState, manifestUrl: ENDPOINTS.manifest, releaseBase: ENDPOINTS.release,
                                    opened: () => openedSets.current, fetch: DATA_FETCH }), [replacedState]);
  const replacedNotice = useReplacedNotice(replacedState, heldRelease, useMemo(() => ({
    data: restartNow, code: reloadPage }), [restartNow]));

  // (T251, T476) the Updates log's levers (development and staging builds): the Developer card (a long press on More → About → the version row) draws them
  const releaseNow = boot.state === "ready" ? boot.booted.manifest.data_release : null;
  const releaseRef = useRef(releaseNow);
  releaseRef.current = releaseNow;
  const updatesLog = useMemo((): UpdatesLogControls | null => updateLog && ({
    log: updateLog, updates,
    header: () => ({ version: versionLine(APP_VERSION), platform: platformLine(),
                     env: APP_ENV.env, origin: APP_ENV.origin, channel: UPDATE_CHANNEL, release: releaseRef.current }),
    channel: APP_ENV.switchable ? { current: UPDATE_CHANNEL, stored: storedChannel(), pick: pickChannel } : null,
    offline: { get: () => devOffline.on,
               set: (on) => { devOffline.on = on; updateLog.append({ at: clockNow(), source: "app", kind: "action",
                                                                       note: UPDATE_LOG_WORDS.notes.offline(on) }); } },
    forceRedownload: async () => { updates.forget(); await updates.check({ manual: true }); },
    clearCache: async () => {
      updates.forget();
      // the web's release files (Cache Storage); a phone's installed set is the data in use and is never dropped here
      const caches = (globalThis as { caches?: CacheStorage }).caches;
      const dropped = caches ? await caches.delete("release-v1").catch(() => false) : false;
      updateLog.append({ at: clockNow(), source: "app", kind: "action",
                         note: UPDATE_LOG_WORDS.notes.cache(WEB, dropped) });
      await updates.check({ manual: true });
    },
    apply: restartForUpdate,
    copy: async (text) => {
      try {
        const clip = (globalThis as { navigator?: { clipboard?: { writeText(t: string): Promise<void> } } }).navigator?.clipboard;
        if (WEB && clip) { await clip.writeText(text); return true; }
        await Share.share({ message: text });
        return true;
      } catch { return false; }
    },
    // (T242) the crash test bed's levers, in a tool's build only (never a store build): each goes the way a real one would,
    // a throw outside React (the global handler: fatal, kept, the app ends) and a rejection nobody handles (Hermes' tracker)
    crashTest: TEST_REPORTS ? {
      js: () => { setTimeout(() => { throw new Error("T242 test bed: JS error"); }, 0); },
      promise: () => { void Promise.reject(new Error("T242 test bed: unhandled rejection")); },
    } : null,
  }), [updateLog, updates, restartForUpdate]);
  const menuInfo = useMemo(() => ({ ...MENU_INFO, updatesLog, report: reportOutbox, install: INSTALL.id }), [updatesLog, reportOutbox]);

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

  // (T369) THE START LINK, resolved in the release now open (web-only: `./startLink` `resolveStart`: a place → the section of the
  // stream that spans it → its water and part HERE; a water of one part named alone → that part) before the Shell
  // opens on it, so the first frame drawn is the resolved one; and the address bar makes its places from the same
  // release (`routeLinks`)
  const [start, setStart] = useState<StartLink | null | undefined>(() => (startNeedsRelease(START) ? undefined : START));
  useEffect(() => {
    if (!data) return;
    let live = true;
    // the regs store opens when the address first needs a place (a water on screen), never on a first paint of the map
    routeLinks(() => loadRegsStore(data.loader), data.loader);
    if (START && startNeedsRelease(START)) {
      const link = START;
      loadRegsStore(data.loader).then((st) => resolveStart(link, st, data.loader, data.source))
        .then((l) => { if (live) setStart(l); },
              // (T369 D9) a place that could not be READ (offline, a failed fetch) is said as that, never "not on this map"
              (e: unknown) => { reportFailure(e); if (live) setStart({ ...link, place: null, tap: null, notice: link.place ? "place-unread" : link.notice }); });
    }
    return () => { live = false; };
  }, [data]);
  // (T360) Android asking for memory back: the maps drop what they do not draw (native), the databases their page caches
  useEffect(() => (data ? trimOnPressure(data.loader, reportFailure) : undefined), [data]);
  // (T1038) a phone link's notice (the web's start notice, same words) is said in the same line
  const startNotice = shownNotice(placeNote ?? startNoticeLine(start ?? null), linkNotice, noticeShut, dayNotice);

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
  const failed = boot.state === "failed" && (tooOld || shownAtOnce || autoTries >= 2) && !firstAsk && !mobileAsk && !askingNotify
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
  // (T272) a first install's second stage: everything is down, and it is being set up on the device
  const setup = progress?.setup ?? null;
  // T215: our copy of the synopsis PDF (the release names it; fetched on the first highlighted open, from the release
  // base on web and phone alike — it is not part of the installed set). None: "open the PDF" stays the plain link.
  const synopsis = boot.state === "ready" ? boot.booted.manifest.synopsis : null;
  useEffect(() => {
    setSynopsisSource(synopsis?.sha256 && synopsis.bytes
      ? { url: `${ENDPOINTS.release}${synopsis.url}`, sha256: synopsis.sha256, bytes: synopsis.bytes, append: synopsis.append ?? null,
          // (T285) this release's files may be gone (404): the live manifest names the same synopsis under the live release
          alternate: async () => {
            const live = (await loadManifest(ENDPOINTS.manifest, undefined, timedFetch(fetch))).synopsis;
            return live?.sha256 === synopsis.sha256 && live?.url ? `${ENDPOINTS.release}${live.url}` : null;
          } } : null);
  }, [synopsis]);

  // a phone whose newest set would not open went back to the one it replaced: said, above the map
  const rolledBack = boot.state === "ready" ? boot.booted.rolledBack : null;

  // (T244) one pun per opening, under the loading fish
  const splashLine = useMemo(() => splashLineFor(Math.random() * 1e6), []);
  const name: ThemeName = theme ?? (scheme === "dark" ? "dark" : "light");
  const palette = THEMES[name];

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
  const bootWords = setup ? SETUP_WORDS.title : (stage === "apply" ? applyLine(boot.state === "loading" ? boot.release : null) : startStage(!ready && data ? "fonts" : stage));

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
    <UnitsRoot setting={units}>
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
              {failed} {INSTALL_WORDS.serve}
            </Text>
          )}
        </View>
      ) : ready && data && start !== undefined ? (
        <View style={{ flex: 1 }}>
        {/* (T369) a start that opened less than its link named says so (a place this release does not hold) */}
        {startNotice && (
          <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="start-notice" accessibilityRole="button" onPress={() => setNoticeShut(true)}
                style={{ color: palette.sub, fontSize: 12, paddingVertical: 6, paddingHorizontal: 12 }}>
            {startNotice}
          </Text>
        )}
        <LinkFailedBar palette={palette} fail={linkFail.fail} />
        {/* (T1016) the page is older than what the server serves: one line, one action */}
        <ReplacedBanner palette={palette} notice={replacedNotice} />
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
               theme={name} themeName={name}
               onTheme={chooseTheme} tiles={data.tiles}
               status={data.status} pairing={data.pairing}
               spots={spotsApp.spots}
               fishImages={FISH_IMAGES}
               systemBack={systemBack}
               initialRoute={place.route ?? start?.route} onRoute={linkFail.onRoute} onPlaceNote={showPlaceNote} openRequest={openRequest} onLinkNotice={(l) => { setLinkNotice(l); setNoticeShut(false); }} openUpdate={openUpdate}
               initialDay={place.address ? place.address.day : start?.day ?? null}
               // (T1674) a link's day after the regulations' last one opened as today: said in the start notice's line
               onDayOutside={() => { setDayNotice(START_NOTICE_WORDS["day-outside"]); setNoticeShut(false); }}
               initialHorizon={place.address ? place.address.horizon : start?.horizon ?? null} onAddress={holdAddress}
               cameraHold={place.cameras} onCamera={routeCamera} regsStart={start?.regs ?? null} arriveAt={start?.arrive ?? null} fitAt={start?.fit ?? null}
               locate={locate} locationAsk={locationAsk} share={share}
               appUpdater={appUpdater} appUpdateStore={appUpdateStore}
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
      ) : firstAsk ? (
        <FirstDownload palette={palette} bytes={firstAsk.bytes} metered={firstAsk.metered} onAnswer={firstAsk.answer}
                       fish={<LoadingState palette={palette} size={FIRST_ASK_FISH} label="" immediate coho />} />
      ) : (
        // THE LOADING SCREEN, and on a phone's first run the download screen: which step, and how much is down
        <BootScreen palette={palette} line={splashLine} words={bootWords}
                    // (T298) the fish sayings take turns while the first install downloads or waits
                    saying={(stage === "install" || stage === "wifi") && !setup}>
          {/* (T298) on mobile data, asked once before the first download; the answer is kept as the setting */}
          {mobileAsk && (
            <View testID="boot-mobile-ask" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
              <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.ink, fontSize: 15, textAlign: "center" }}>{MOBILE_DATA_WORDS.prompt(mobileAsk.bytes)}</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button palette={palette} label={MOBILE_DATA_WORDS.now} testID="boot-mobile-now" grow={false}
                        onPress={() => mobileAsk.answer("now")} />
                <Button palette={palette} label={MOBILE_DATA_WORDS.wait} kind="ghost" testID="boot-mobile-wait" grow={false}
                        onPress={() => mobileAsk.answer("wifi")} />
              </View>
            </View>
          )}
          {askingNotify && (
            <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-notify-why" style={{ color: palette.sub, fontSize: 13, textAlign: "center", paddingHorizontal: 24 }}>
              {DOWNLOAD_NOTE_WORDS.why}</Text>
          )}
          {stage === "wifi" && (
            <View testID="boot-wifi-wait" style={{ alignItems: "center", gap: 10, paddingHorizontal: 24 }}>
              <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13, textAlign: "center" }}>{
                Platform.select({ ios: MOBILE_DATA_WORDS.waitingIos, default: MOBILE_DATA_WORDS.waiting })}</Text>
              {wifiWait && <Button palette={palette} label={MOBILE_DATA_WORDS.now} kind="ghost" grow={false}
                                   testID="boot-wifi-now" onPress={wifiWait} />}
            </View>
          )}
          {mobileSaved && !setup && (
            <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-mobile-saved" style={{ color: palette.faint, fontSize: 12, textAlign: "center" }}>{MOBILE_DATA_WORDS.saved}</Text>
          )}
          {/* (T254) on a slow or missing line: said, and how far the map's first file has come */}
          {stage !== "install" && !setup && <BootNetLine colour={palette.faint} />}
          {/* (T272) the first bar: the download; it stays (full) under the second stage's bar */}
          {(stage === "install" || setup) && progress && progress.of > 0 && (
            <>
              <StageBar palette={palette} value={downloadFraction(progress)} testID="boot-download-bar" />
              <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13 }}>{installLine(progress)}</Text>
              {/* (T298) with the system's downloader the download carries on with the app closed: said; (T722) iOS
                  says what its background session does not survive (a swipe away in the app switcher) */}
              {!setup && <Text maxFontSizeMultiplier={CAPPED_SCALE} testID="boot-close-ok" style={{ color: palette.faint, fontSize: 12, textAlign: "center", paddingHorizontal: 24 }}>
                {backgroundDownloads ? Platform.select({ ios: MOBILE_DATA_WORDS.closeOkIos, default: MOBILE_DATA_WORDS.closeOk })
                  : INSTALL_WORDS.wifi}</Text>}
            </>
          )}
          {/* (T760) the download not moving for a minute: said (a start that never reported counts from 0 bytes) */}
          <BootStillLine bytes={stage === "install" && !setup ? progress?.had ?? progress?.bytes ?? 0 : null} colour={palette.sub} />
          {setup && (
            <>
              <StageBar palette={palette} value={setupFraction(setup)} testID="boot-setup-bar" />
              <Text maxFontSizeMultiplier={CAPPED_SCALE} style={{ color: palette.sub, fontSize: 13 }}>{setupLine(setup)}</Text>
            </>
          )}
        </BootScreen>
      )}
    </SafeAreaView>
    </NotifyRoot>
    </DepthUnitMapRoot>
    </UnitsRoot>
    </ZoomButtonsRoot>
    </CrashSettingRoot>
    </MapGuardRoot>
    </NetRoot>
    </SafeAreaProvider>
    </LayoutWidthContext.Provider>
  );
}
