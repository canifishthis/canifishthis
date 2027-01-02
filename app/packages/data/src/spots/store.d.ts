/**
 * The shared declaration for `./store`.
 *
 * `store.native.ts` writes a `.spots` file; `store.web.ts` uses browser storage. Bundlers
 * pick by platform extension, TypeScript does not — so both are checked against one
 * signature. A store that exports something the other does not is how a feature ships on
 * one platform only.
 */
import type { SpotsStore } from "./core";
import type { FolderStore } from "./folders";
import type { HistoryText } from "../feed/history";
import type { RiverStore } from "../feed/rivers";

export declare function openSpots(): SpotsStore;

/** (T1334) The spot folders' names and order: `spots/folders.json` on a phone, one key in a browser. */
export declare function openFolders(): FolderStore;

/** The Layers sheet's choice, as whole text under one name (`@app/ui` `LayerStore`). */
export declare function openLayerStore(): { read(): string | null; write(text: string): void };

/** T51: the last fetched "Like your visit?" forecasts, as whole text under one name (`./likeVisit` `LikeStore`). */
export declare function openLikeStore(): { read(): string | null; write(text: string): void };

/** (T211) The last captured DFO salmon feed, as whole text under one name (`../feed/salmon` `SalmonFeedStore`). */
export declare function openSalmonFeedStore(): { read(): string | null; write(text: string): void };
/**
 * (T315, T633 item 6) The gauges' kept week (`../feed/history` `gaugeHistory`), as whole text: a file on a phone (read
 * at once), IndexedDB in a browser (read later: `HistoryText.load`). Both keep it across a launch.
 */
export declare function openGaugeHistoryStore(): HistoryText;

/** (T230) The last captured in-season feed + links (`../feed/inseason`), as whole text under one name. */
export declare function openInSeasonStore(): { read(): string | null; write(text: string): void };
/** (T2165) The river lists the gauge feed gave (`feed/rivers.ts`), as whole text: on the web in the Cache API, on a phone in a file; null: this browser keeps none. */
export declare function openRiverStore(): RiverStore | null;
/** (T2181) The rivers' clarity (`feed/clarity.ts`), and (T2198) where its stretches are: the last of each, for a reader with no signal. */
export declare function openClarityStore(): RiverStore | null;
export declare function openClarityPlacesStore(): RiverStore | null;
/** (T200) The last captured stocking feed (`../feed/stocking`), as whole text. */
export declare function openStockingStore(): { read(): string | null; write(text: string): void };
/** (T1910) The last index of the depth charts (`../feed/depthCharts`), as whole text; null: this platform keeps none. */
export declare function openDepthChartStore(): { read(): string | null; write(text: string): void } | null;
/** (T230) The in-season row ids this device has been shown in the notice (a JSON list). */
export declare function openInSeasonSeenStore(): { read(): string | null; write(text: string): void };
/** (T700) This device's in-season notification history (`@app/core` `inboxText`), as whole text under one name. */
export declare function openInSeasonInboxStore(): { read(): string | null; write(text: string): void };
/** (T231) The update service's small state (`@app/data` `UpdateStore`), as whole text under one name. */
export declare function openUpdateStore(): { read(): string | null; write(text: string): void };
/** (T251) The Updates log's ring buffer (development and staging builds only), as whole text. */
export declare function openUpdateLogStore(): { read(): string | null; write(text: string): void };
/** (T236) The first-run notice's accepted version (`@app/core` `FIRST_RUN_VERSION`), as whole text. */
export declare function openFirstRunStore(): { read(): string | null; write(text: string): void };
/** (T248) The first-run walkthrough's seen version (`@app/core` `WALKTHROUGH_VERSION`), as whole text. */
export declare function openWalkthroughStore(): { read(): string | null; write(text: string): void };
/** (T384) Whether the first open has asked for the reader's location ("asked"), as whole text. */
export declare function openLocationAskStore(): { read(): string | null; write(text: string): void };
/** (T390) The once-a-day newer-app check (`@app/core` `AppUpdateSaved`), a small file of its own. */
export declare function openAppUpdateStore(): { read(): string | null; write(text: string): void };
/** (T247) The recent searches, a JSON list as whole text; device-only. */
export declare function openRecentSearchStore(): { read(): string | null; write(text: string): void };
/** (T237) Problem reports waiting to be sent (offline), as whole text (a JSON list). */
export declare function openReportOutboxStore(): { read(): string | null; write(text: string): void };
/** (T558 item 4) Queued problem reports the endpoint refused for good, kept for the reader, as whole text. */
export declare function openReportRefusedStore(): { read(): string | null; write(text: string): void };
/** (T2171) Clarity answers waiting to be sent, and those refused for good, as whole text. */
export declare function openClarityOutboxStore(): { read(): string | null; write(text: string): void };
export declare function openClarityRefusedStore(): { read(): string | null; write(text: string): void };
/** (T242) The "Send crash reports" switch ("on" | "off"; nothing stored = on), as whole text. */
export declare function openCrashSettingStore(): { read(): string | null; write(text: string): void };
/** (T1214) The "Zoom buttons" switch ("on" | "off"; nothing stored = off), as whole text. */
export declare function openZoomButtonsStore(): { read(): string | null; write(text: string): void };
export declare function openThemeStore(): { read(): string | null; write(text: string): void };
/** (T1458) The "Units" choice ("metric" | "imperial"; an older "feet" is imperial), as whole text. */
export declare function openUnitsStore(): { read(): string | null; write(text: string): void };
/** (T2169) The river forecast picked in "Forecast from" (a model's name; nothing stored = the B.C. mix). */
export declare function openForecastModelStore(): { read(): string | null; write(text: string): void };
/** (T2120) Where the map stood when the app was last open (`@app/ui` `lastPlace`), as whole text. */
export declare function openLastPlaceStore(): { read(): string | null; write(text: string): void };
/** (T2039) The unfinished spot (`@app/ui` `spotDraft`), as whole text; empty: none. */
export declare function openSpotDraftStore(): { read(): string | null; write(text: string): void };
/** (T1584) Which one-time clear of Mapbox's map cache ran on this phone, as whole text. */
export declare function openMapCacheStore(): { read(): string | null; write(text: string): void };
/** (T1584 step 2) Whether the one sweep of satellite pictures left by removed areas ran on this phone, as whole text. */
export declare function openSatelliteSweepStore(): { read(): string | null; write(text: string): void };
/** (T242) The newest Android exit record already looked at (epoch ms as text), as whole text. */
export declare function openCrashExitStore(): { read(): string | null; write(text: string): void };
/** (T242) A fatal error kept for the next start (one JSON payload, or empty), as whole text. */
export declare function openCrashPendingStore(): { read(): string | null; write(text: string): void };
/** (T352) The random install id crash and problem reports carry (16 hex characters, made once), as whole text. */
export declare function openInstallIdStore(): { read(): string | null; write(text: string): void };
/** (T739) The push token last sent to our worker ({platform, token, env, url}, or empty), as whole text; device-only. */
export declare function openPushStore(): { read(): string | null; write(text: string): void };
/** (T1603) whether a new install has answered the first download's page; on a phone `read` and `hadInstall` throw when the file cannot be read */
export declare function openFirstStartStore(): { read(): string | null; write(text: string): void; hadInstall(): boolean };
/** (T1386) the Mapbox usage switch's last answer */
export declare function openMapGuardStore(): { read(): string | null; write(text: string): void };
/** (T254) The Data setting for low-bandwidth mode ("auto" | "on" | "off"), as whole text. */
export declare function openDataModeStore(): { read(): string | null; write(text: string): void };
/** (T261) The species the Runs tab paints (a JSON list of names), as whole text; device-only. */
export declare function openRunSpeciesStore(): { read(): string | null; write(text: string): void };
/** (T234) The notification settings, alert rules and background-check log, as whole text; device-only. */
export declare function openNotifyStore(): { read(): string | null; write(text: string): void; keepAside(text: string): void };
/** (T741) The background check's last copy of `obs.json`, the release manifest or the version file, with its ETag
 *  (`fetchObs`'s `held`, `conditionalJson`): a cache file on a phone. */
export declare function openHeldCopyStore(what: "obs" | "manifest" | "version" | "stocking"): { read(): string | null; write(text: string): void; drop(): void };
