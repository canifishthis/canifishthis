/**
 * Spots in a browser: local storage, for now.
 *
 * Deliberately the simplest thing that works, and deliberately NOT presented as durable.
 * Browser storage is per-origin, per-device, and a person clearing site data clears their
 * notes with it. That is acceptable while the web app is something you open to look at a
 * map, and it is not acceptable once anyone keeps a season's notes in it — at which point
 * this becomes IndexedDB plus the export/import that `model.ts` calls a requirement.
 *
 * The phone writes a real file (`store.native.ts`). Nothing above this line can tell.
 */
import { environmentError, now, reportOnce } from "@app/core";
import type { HistoryText } from "../feed/history";
import type { RiverStore } from "../feed/rivers";
import { openSpotsWith, type SpotsFs, type SpotsStore } from "./core";
import { openFoldersWith, type FolderStore } from "./folders";
import { done, keptConnection } from "./idbCleared";
import { openPhotos } from "./photoStore.web";
import { withRoom } from "./reportRoom";

/** (T1317) The spots, a spot with its visits each. */
const KEY = "canifishthis.spots.v2";
/** The key every app before 0.11.0 wrote: read once to convert (`core.ts`), never changed. */
const OLD_KEY = "canifishthis.spots.v1";

/** The store rules are `core.ts`'s. Here a "file" is a localStorage key. A write that the browser refuses (quota, or
 *  storage blocked in a private window) THROWS, so the save rejects and the reader is told (P01). It used to be
 *  swallowed. */
export function openSpots(): SpotsStore {
  const ls = (): Storage => {
    const s = globalThis.localStorage;
    if (!s) throw new Error("This browser is not letting the app store anything.");
    return s;
  };
  const fs: SpotsFs = {
    // (T368) storage refused is a failure, never "no spots file" (an empty list with no word)
    exists: (n) => ls().getItem(n) !== null,
    read: (n) => { const v = ls().getItem(n); if (v === null) throw new Error(`no ${n}`); return v; },
    write: (n, t) => { ls().setItem(n, t); },
    rename: (a, b) => { const s = ls(), v = s.getItem(a); if (v === null) throw new Error(`no ${a}`); s.setItem(b, v); s.removeItem(a); },
    remove: (n) => { ls().removeItem(n); },
  };
  // a spot deleted takes its photos with it (S1); the photos themselves are in IndexedDB
  return openSpotsWith(fs, KEY, Date.now, openPhotos(), { name: OLD_KEY, marker: `${KEY}.converted` });
}

/** (T1334) The spot folders, one key of their own; storage refused THROWS (`./folders`), never "no folders". */
export function openFolders(): FolderStore {
  const ls = (): Storage => {
    const s = globalThis.localStorage;
    if (!s) throw new Error("This browser is not letting the app store anything.");
    return s;
  };
  return openFoldersWith({
    read: () => ls().getItem("canifishthis.folders.v1"),
    write: (t) => { ls().setItem("canifishthis.folders.v1", t); },
  });
}

/**
 * THE LAYERS SHEET'S CHOICE (owner 2026-10-22: the Spots switch, and every other, kept across a reload): one key of
 * its own beside the spots, never inside their file. A browser that refuses storage reads as nothing stored, and a
 * refused write throws for `@app/ui` `useLayerChoice` to shrug off — it is a preference, not a record.
 */
export function openLayerStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.layers.v1");
}

const LIKE_KEY = "canifishthis.likeVisit.v1";
/** T51: the last fetched "Like your visit?" forecasts, one key of their own — a cache, never inside the spots. */
export function openLikeStore(): { read(): string | null; write(text: string): void } {
  return keyStore(LIKE_KEY);
}

/** (T211) The last captured DFO salmon feed (owner 2026-10-27: offline, the last feed captured) — a cache of its own. */
export function openSalmonFeedStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.dfoFeed.v1");
}

/**
 * (T315, T633 item 6 / T585 F14) THE GAUGES' KEPT WEEK IN A BROWSER: IndexedDB, as the photos are (a few MB of text
 * would crowd localStorage, which is why the web once kept the week for the session only and a page opened offline had
 * nothing where the phone had its week). One record of whole text, the same text a phone's file holds.
 *
 * IndexedDB is read later than a file, so the store has `load` (the kept text, asked once by `gaugeHistory`) and its
 * `read` answers nothing. A write goes out behind the call; one that fails is reported once (a cache: the next write
 * is the next one's to make). A browser with no IndexedDB at all (storage switched off) keeps the week for the session,
 * as before: the environment's, said by `load` and not reported.
 */
export function openGaugeHistoryStore(idb: IDBFactory | undefined = globalThis.indexedDB): HistoryText {
  const DB = "canifishthis.gaugeHistory", STORE = "kept", KEY = "week";
  const conn = keptConnection({ idb, name: DB, none: () => environmentError(new Error("This browser is not letting the app keep the gauges' week.")),
    setup: (d) => { if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE); } });
  return {
    read: () => null,
    load: async () => {
      const text = await conn.run((d) => done(d.transaction(STORE, "readonly").objectStore(STORE).get(KEY) as IDBRequest<unknown>));
      return typeof text === "string" ? text : null;
    },
    write: (text) => {
      void conn.run((d) => done(d.transaction(STORE, "readwrite").objectStore(STORE).put(text, KEY)), { quiet: true })
        .catch((e: unknown) => reportOnce("gauge-history-write", e));
    },
  };
}

/** (T230) The last captured in-season feed + links, and the in-season ids this device has been shown. */
export function openInSeasonStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.inseasonFeed.v1");
}
/** (T2165) the river lists the gauge feed gave (`feed/rivers.ts`), used from the next start */
export const openRiverStore = (): RiverStore | null => cachedText("canifishthis.rivers.v1", "/river-lists.json");
/** (T2181) the rivers' clarity (`feed/clarity.ts`): the last file, for a reader with no signal */
export const openClarityStore = (): RiverStore | null => cachedText("canifishthis.clarity.v1", "/river-clarity.json");
/** (T2198) where its stretches are */
export const openClarityPlacesStore = (): RiverStore | null => cachedText("canifishthis.clarityPlaces.v1", "/clarity-places.json");
function cachedText(CACHE: string, KEY: string): RiverStore | null {
  if (typeof caches === "undefined") return null;
  return {
    // asked by name, so a browser that keeps no lists is given no empty cache; one that refuses its cache is its own doing, not ours to be told of
    async read() { try { const r = await caches.match(KEY, { cacheName: CACHE }); return r ? await r.text() : null; } catch { throw environmentError(new Error("This browser is not letting the app keep the river lists.")); } },
    async write(text) { await (await caches.open(CACHE)).put(KEY, new Response(text, { headers: { "Content-Type": "application/json" } })); },
  };
}
/** (T200) the last captured stocking feed */
export function openStockingStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.stockingFeed.v1");
}
/** (T1910) none on the web: the index is some 400 KB, more than the browser's small store should hold; its own cache keeps the file */
export function openDepthChartStore(): { read(): string | null; write(text: string): void } | null {
  return null;
}
export function openInSeasonSeenStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.inseasonSeen.v1");
}
/** (T700) this device's in-season notification history (`@app/core` `inboxText`). */
export function openInSeasonInboxStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.inseasonInbox.v1");
}


/** (T231) The update service's small state (`@app/data` `UpdateStore`): validators, times, the metered setting. */
export function openUpdateStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.updates.v1");
}

/** (T251) The Updates log's ring buffer (development and staging builds only), as whole text. */
export function openUpdateLogStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.updateLog.v1");
}

/** (T237) Problem reports waiting to be sent (offline), as whole text (a JSON list). */
export function openReportOutboxStore(): { read(): string | null; write(text: string): void } {
  const drop = (k: string) => () => globalThis.localStorage?.removeItem(k);
  const ROOM = "canifishthis.reportRoom.v1";
  return withRoom(keyStore("canifishthis.reportOutbox.v1"), { ...keyStore(ROOM), drop: drop(ROOM) }, [{ drop: drop(LIKE_KEY) }]);
}

/** (T558 item 4) Queued problem reports the endpoint refused for good, kept for the reader, one key of its own. */
export function openReportRefusedStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.reportRefused.v1");
}

/** (T2171) Clarity answers waiting to be sent, and those refused for good, a key each. */
export function openClarityOutboxStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.clarityOutbox.v1");
}
export function openClarityRefusedStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.clarityRefused.v1");
}

/** (T242) The "Send crash reports" switch ("on" | "off"; nothing stored = on), one key of its own. */
export function openCrashSettingStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.crashReports.v1");
}

/** (T1214) The "Zoom buttons" switch ("on" | "off"; nothing stored = off), one key of its own. */
export function openZoomButtonsStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.zoomButtons.v1");
}

/** (T1695) The Settings "Colours" choice (a theme's name; nothing stored = the device's own light or dark), one key of its own. */
export function openThemeStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.theme.v1");
}

/** (T1458) The "Units" choice ("metric" | "imperial"; nothing stored = metric), one key of its own: T1397's Depth units key, so an older "feet" reads as imperial. */
export function openUnitsStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.depthUnit.v1");
}

/** (T2169) The river forecast picked in "Forecast from" (a model's name; nothing stored = the B.C. mix), one key of its own. */
export function openForecastModelStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.forecastModel.v1");
}

/** (T2120) Where the map stood at the last visit (`@app/ui` `lastPlace`), one key of its own: never sent. */
export function openLastPlaceStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.lastPlace.v1");
}

/** (T2039) The unfinished spot kept when the app sends the reader to the phone's Settings (`@app/ui` `spotDraft`), one of its own. */
export function openSpotDraftStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.spotDraft.v1");
}

/** (T1584) Which one-time clear of Mapbox's map cache ran (the web has no Mapbox cache: nothing reads it), one key of its own. */
export function openMapCacheStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.mapCacheCleared.v1");
}

/** (T1584 step 2) Whether the one satellite sweep ran (the web keeps no satellite area: nothing reads it), one key of its own. */
export function openSatelliteSweepStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.satelliteSwept.v1");
}

/** (T242) The newest Android exit record already looked at (epoch ms as text), one key of its own. */
export function openCrashExitStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.crashExitSeen.v1");
}

/** (T242) A fatal error kept for the next start (one JSON payload, or empty), one key of its own. */
export function openCrashPendingStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.crashPending.v1");
}

/** (T352) The random install id crash and problem reports carry (16 hex characters, made once), one key of its own. */
export function openInstallIdStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.installId.v1");
}

/** (T236) The first-run notice's accepted version (`FIRST_RUN_VERSION`), one key of its own. */
export function openFirstRunStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.firstRun.v1");
}

/** (T248) The first-run walkthrough's seen version (`WALKTHROUGH_VERSION`), one key of its own. */
export function openWalkthroughStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.walkthrough.v1");
}

/** (T384) Whether the first open has asked for the reader's location ("asked"), one key of its own: asked once. */
export function openLocationAskStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.locationAsk.v1");
}

/** (T390) The once-a-day newer-app check (the web has no channel today; kept for the identical export surface). */
export function openAppUpdateStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.appUpdate.v1");
}

/** (T247) The recent searches (a JSON list of what the reader looked for), one key of its own; a cache, device-only. */
export function openRecentSearchStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.recentSearches.v1");
}

/** (T261) The species the Runs tab paints (a JSON list of names), kept between visits; device-only. */
export function openRunSpeciesStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.runSpecies.v1");
}

/** (T234) The notification settings, alert rules and background-check log (`@app/data` `NotifySettings`), as whole text. */
export function openNotifyStore(): { read(): string | null; write(text: string): void; keepAside(text: string): void } {
  const KEY = "canifishthis.notify.v1";
  // (T554 item 2) an unreadable value is copied to a key of its own before anything writes over it
  return { ...keyStore(KEY), keepAside: (t) => {
    const s = globalThis.localStorage;
    if (!s) throw new Error("This browser is not letting the app store anything.");
    s.setItem(`${KEY}.corrupt-${now()}`, t);
  } };
}

/** (T739) The push token last sent (the web has none: kept for the identical export surface), one key of its own. */
export function openPushStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.pushToken.v1");
}

/** (T1603) Whether a new install has answered the first download's page ("pending" | "yes"), one key of its own. */
export function openFirstStartStore(): { read(): string | null; write(text: string): void; hadInstall(): boolean } {
  return { ...keyStore("canifishthis.firstStart.v1"), hadInstall: () => openInstallIdStore().read() !== null };
}

/** (T1386) The Mapbox usage switch's last answer (the web's map is MapLibre and is never held: kept for the identical export surface). */
export function openMapGuardStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.mapGuard.v1");
}

/** (T254) The Data setting for low-bandwidth mode ("auto" | "on" | "off"), one key of its own. */
export function openDataModeStore(): { read(): string | null; write(text: string): void } {
  return keyStore("canifishthis.lowData.v1");
}

/** (T741) The background check's last copy of a file and its ETag; the web runs no background check, so it is never
 *  written there — one key of its own per file, the same surface as the phone's. */
export function openHeldCopyStore(what: "obs" | "manifest" | "version" | "stocking"): { read(): string | null; write(text: string): void; drop(): void } {
  const s = keyStore(`canifishthis.held.${what}.v1`);
  return { ...s, drop: () => s.write("") };
}

function keyStore(LAYERS_KEY: string): { read(): string | null; write(text: string): void } {
  return {
    read: () => { try { return globalThis.localStorage?.getItem(LAYERS_KEY) ?? null; } catch { return null; } },
    write: (t) => {
      const s = globalThis.localStorage;
      if (!s) throw new Error("This browser is not letting the app store anything.");
      s.setItem(LAYERS_KEY, t);
    },
  };
}
