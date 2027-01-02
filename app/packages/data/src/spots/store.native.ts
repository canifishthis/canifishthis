/**
 * Spots on a phone: ONE FILE, and not the bundle's.
 *
 * `model.ts` states the rule this exists to obey — the regulation bundle is replaced
 * wholesale on every update (staging, verify, atomic swap), and anything stored inside it
 * is destroyed by an update. A person's notes and photographs are the one thing in this
 * app that cannot be re-downloaded, so they get a file of their own that no update touches.
 *
 * Written whole rather than appended: the list is small (a keen angler might reach a few
 * hundred), and a whole-file write to a temp path plus a rename cannot leave a half-written
 * record behind. An append-log would be faster and would eventually lose the last entry to
 * a crash, which is the entry someone just made.
 */
import { Directory, File, Paths } from "expo-file-system";
import { now, reportFailure } from "@app/core";
import type { HistoryText } from "../feed/history";
import type { RiverStore } from "../feed/rivers";
import { openSpotsWith, type SpotsFs, type SpotsStore } from "./core";
import { openFoldersWith, type FolderStore } from "./folders";
import { openPhotos } from "./photoStore.native";
import { withRoom } from "./reportRoom";

/** (T1317) The spots, a spot with its visits each. */
const NAME = "spots-v2.spots";
/** The file every app before 0.11.0 wrote: read once to convert (`core.ts`), never changed (kept in the backup a release). */
const OLD_NAME = "spots.spots";
/** Written once the old file has been converted: from then on it is never read again (`core.ts`). */
const MARKER = "spots-v2.converted";

/** The file rules (atomic save, recovery, a corrupt file kept aside, one write at a time) are `core.ts`'s; this only
 *  says how to touch a file on the phone. */
export function openSpots(): SpotsStore {
  const dir = new Directory(Paths.document, "spots");
  const at = (n: string) => new File(dir, n);
  const fs: SpotsFs = {
    exists: (n) => at(n).exists,
    read: (n) => at(n).textSync(),
    notText: (n) => {
      try { at(n).bytesSync(); } catch { return false; }
      try { at(n).textSync(); return false; } catch { return true; }   // readable again by now: not damaged, only slow to come
    },
    write: (n, t) => { if (!dir.exists) dir.create({ intermediates: true }); at(n).writeSync(t); },
    // expo-file-system's move refuses an existing destination: replace it explicitly. (T446) The SYNC calls: since SDK 58
    // `write`/`move` return a promise, and `core.ts`'s save (write, then rename) moved the file before its bytes were in it
    rename: (a, b) => { const to = at(b); if (to.exists) to.delete(); at(a).moveSync(to); },
    remove: (n) => { const f = at(n); if (f.exists) f.delete(); },
  };
  // a spot deleted takes its photos with it (S1)
  return openSpotsWith(fs, NAME, Date.now, openPhotos(), { name: OLD_NAME, marker: MARKER });
}

/**
 * (T1334) The spot folders, `spots/folders.json` beside the spots file (in the backup's include list). Written atomically
 * as `fileStore` is; a read that fails THROWS (`./folders`), never "no folders".
 */
export function openFolders(): FolderStore {
  const dir = new Directory(Paths.document, "spots");
  const file = () => new File(dir, "folders.json");
  return openFoldersWith({
    read: () => readOwn(dir, "folders.json"),
    write: (t) => {
      if (!dir.exists) dir.create({ intermediates: true });
      const part = new File(dir, "folders.json.part");
      part.writeSync(t);
      const to = file();
      if (to.exists) to.delete();
      part.moveSync(to);
    },
  });
}

/**
 * THE LAYERS SHEET'S CHOICE (owner 2026-10-22: the Spots switch, and every other, kept across a launch): a small file
 * of its own beside the spots file, never inside it. Unreadable reads as nothing stored; a failed write throws for
 * `@app/ui` `useLayerChoice` to shrug off — it is a preference, not a record.
 */
export function openLayerStore(): { read(): string | null; write(text: string): void } {
  return fileStore("layers.json");
}

const LIKE_FILE = "like-visit.json";
/** T51: the last fetched "Like your visit?" forecasts, a small file of their own — a cache, never inside the spots. */
export function openLikeStore(): { read(): string | null; write(text: string): void } {
  return fileStore(LIKE_FILE);
}

/** (T211) The last captured DFO salmon feed (owner 2026-10-27: offline, the last feed captured) — a file of its own. */
export function openSalmonFeedStore(): { read(): string | null; write(text: string): void } {
  return fileStore("dfo-feed.json");
}

/** (T315) The gauges' last week, kept for offline (`@app/data` `gaugeHistory`) — a cache file of its own. */
export function openGaugeHistoryStore(): HistoryText {
  return fileStore("gauge-history.json");
}

/** (T230) The last captured in-season feed + links, and the in-season ids this device has been shown — files of their own. */
export function openInSeasonStore(): { read(): string | null; write(text: string): void } {
  return fileStore("inseason-feed.json");
}
/** (T2165) the river lists the gauge feed gave (`feed/rivers.ts`), used from the next start */
export function openRiverStore(): RiverStore {
  const file = fileStore("river-lists.json");
  return { read: async () => file.read(), write: async (text) => { file.write(text); } };
}
/** (T2181) the rivers' clarity (`feed/clarity.ts`): the last file, for a reader with no signal */
export function openClarityStore(): RiverStore {
  const file = fileStore("river-clarity.json");
  return { read: async () => file.read(), write: async (text) => { file.write(text); } };
}
/** (T2198) where its stretches are */
export function openClarityPlacesStore(): RiverStore {
  const file = fileStore("clarity-places.json");
  return { read: async () => file.read(), write: async (text) => { file.write(text); } };
}
/** (T200) the last captured stocking feed */
export function openStockingStore(): { read(): string | null; write(text: string): void } {
  return fileStore("stocking-feed.json");
}
/** (T1910) the last index of the depth charts */
export function openDepthChartStore(): { read(): string | null; write(text: string): void } | null {
  return fileStore("depth-charts.json");
}
export function openInSeasonSeenStore(): { read(): string | null; write(text: string): void } {
  return fileStore("inseason-seen.json");
}
/** (T700) this device's in-season notification history (`@app/core` `inboxText`) — a file of its own. */
export function openInSeasonInboxStore(): { read(): string | null; write(text: string): void } {
  return fileStore("inseason-inbox.json");
}


/** (T231) The update service's small state (`@app/data` `UpdateStore`): validators, times, the metered setting. */
export function openUpdateStore(): { read(): string | null; write(text: string): void } {
  return fileStore("updates.json");
}

/** (T251) The Updates log's ring buffer (development and staging builds only), as whole text. */
export function openUpdateLogStore(): { read(): string | null; write(text: string): void } {
  return fileStore("update-log.json");
}

/** (T237) Problem reports waiting to be sent (offline), as whole text (a JSON list). */
export function openReportOutboxStore(): { read(): string | null; write(text: string): void } {
  // with what a write cut short by a full phone left beside it (`fileStore` writes the `.part` first)
  const drop = (name: string) => () => {
    for (const n of [name, `${name}.part`]) { const f = new File(new Directory(Paths.document, "spots"), n); if (f.exists) f.delete(); }
  };
  return withRoom(fileStore("report-outbox.json"), { ...fileStore("report-room.txt"), drop: drop("report-room.txt") }, [{ drop: drop(LIKE_FILE) }]);
}

/** (T558 item 4) Queued problem reports the endpoint refused for good, kept for the reader, a file of its own. */
export function openReportRefusedStore(): { read(): string | null; write(text: string): void } {
  return fileStore("report-refused.json");
}

/** (T2171) Clarity answers waiting to be sent, and those refused for good, a file each. */
export function openClarityOutboxStore(): { read(): string | null; write(text: string): void } {
  return fileStore("clarity-outbox.json");
}
export function openClarityRefusedStore(): { read(): string | null; write(text: string): void } {
  return fileStore("clarity-refused.json");
}

/** (T242) The "Send crash reports" switch ("on" | "off"; nothing stored = on), a small file of its own. */
export function openCrashSettingStore(): { read(): string | null; write(text: string): void } {
  return fileStore("crash-reports.txt");
}

/** (T1214) The "Zoom buttons" switch ("on" | "off"; nothing stored = off), a small file of its own. */
export function openZoomButtonsStore(): { read(): string | null; write(text: string): void } {
  return fileStore("zoom-buttons.txt");
}

/** (T1695) The Settings "Colours" choice (a theme's name; nothing stored = the phone's own light or dark), a small file of its own. */
export function openThemeStore(): { read(): string | null; write(text: string): void } {
  return fileStore("theme.txt");
}

/** (T1458) The "Units" choice ("metric" | "imperial"; nothing stored = metric), a small file of its own: T1397's Depth units file, so an older "feet" reads as imperial. */
export function openUnitsStore(): { read(): string | null; write(text: string): void } {
  return fileStore("depth-unit.txt");
}

/** (T2169) The river forecast picked in "Forecast from" (a model's name; nothing stored = the B.C. mix), a small file of its own. */
export function openForecastModelStore(): { read(): string | null; write(text: string): void } {
  return fileStore("forecast-model.txt");
}

/** (T2120) Where the map stood when the app was last open (`@app/ui` `lastPlace`), a small file of its own: never sent, and not in Android's backup set. */
export function openLastPlaceStore(): { read(): string | null; write(text: string): void } {
  return fileStore("last-place.txt");
}

/** (T2039) The unfinished spot kept when the app sends the reader to the phone's Settings (`@app/ui` `spotDraft`), one of its own. */
export function openSpotDraftStore(): { read(): string | null; write(text: string): void } {
  // (T2121) a failed read THROWS (`keepDraft` then writes nothing over the other notes), and one cut between its two steps is read from `.part`
  const name = "spot-draft.json", dir = new Directory(Paths.document, "spots");
  return { read: () => readOwn(dir, name), write: fileStore(name).write };
}

/** (T1584) Which one-time clear of Mapbox's map cache ran on this phone (`@app/map/map-cache`), a small file of its own. */
export function openMapCacheStore(): { read(): string | null; write(text: string): void } {
  return fileStore("map-cache-cleared.txt");
}

/** (T1584 step 2) Whether the one sweep of satellite pictures left by areas removed before T1581 ran, a small file of its own. */
export function openSatelliteSweepStore(): { read(): string | null; write(text: string): void } {
  return fileStore("satellite-swept.txt");
}

/** (T242) The newest Android exit record already looked at (epoch ms as text), a small file of its own. */
export function openCrashExitStore(): { read(): string | null; write(text: string): void } {
  return fileStore("crash-exit-seen.txt");
}

/** (T242) A fatal error kept for the next start (one JSON payload, or empty), a small file of its own. */
export function openCrashPendingStore(): { read(): string | null; write(text: string): void } {
  return fileStore("crash-pending.json");
}

/** (T352) The random install id crash and problem reports carry (16 hex characters, made once), one key of its own. */
export function openInstallIdStore(): { read(): string | null; write(text: string): void } {
  return fileStore("install-id.txt");
}

/** (T236) The first-run notice's accepted version (`FIRST_RUN_VERSION`), a small file of its own. */
export function openFirstRunStore(): { read(): string | null; write(text: string): void } {
  return fileStore("first-run.txt");
}

/** (T248) The first-run walkthrough's seen version (`WALKTHROUGH_VERSION`), a small file of its own. */
export function openWalkthroughStore(): { read(): string | null; write(text: string): void } {
  return fileStore("walkthrough.txt");
}

/** (T384) Whether the first open has asked for the reader's location ("asked"), a small file of its own: asked once. */
export function openLocationAskStore(): { read(): string | null; write(text: string): void } {
  return fileStore("location-ask.txt");
}

/** (T390) The once-a-day newer-app check: the device day it was asked and the answer (`@app/core` `AppUpdateSaved`). */
export function openAppUpdateStore(): { read(): string | null; write(text: string): void } {
  return fileStore("app-update.json");
}

/** (T247) The recent searches (a JSON list), a small file of its own; device-only. */
export function openRecentSearchStore(): { read(): string | null; write(text: string): void } {
  return fileStore("recent-searches.json");
}

/** (T261) The species the Runs tab paints (a JSON list of names), kept between visits; device-only. */
export function openRunSpeciesStore(): { read(): string | null; write(text: string): void } {
  return fileStore("run-species.json");
}

/** (T234) The notification settings, alert rules and background-check log (`@app/data` `NotifySettings`), as whole text. */
export function openNotifyStore(): { read(): string | null; write(text: string): void; keepAside(text: string): void } {
  const dir = new Directory(Paths.document, "spots");
  return {
    // (T1694) a read that fails THROWS here, so `createNotifySettings` never writes "no alerts" over the reader's own
    read: () => readOwn(dir, "notify.json"),
    write: fileStore("notify.json").write,
    // (T554 item 2) an unreadable notify.json is copied aside before anything writes over it
    keepAside: (t) => { if (!dir.exists) dir.create({ intermediates: true }); new File(dir, `notify.json.corrupt-${now()}`).writeSync(t); },
  };
}

/** (T739) The push token last sent to our worker ({platform, token, env, url}, or empty), a small file of its own. */
export function openPushStore(): { read(): string | null; write(text: string): void } {
  return fileStore("push-token.json");
}

/**
 * (T1603) Whether a new install has answered the first download's page ("pending" | "yes"), a small file of its own. Its reads THROW
 * (`fileStore`'s answer null): a file that is there and cannot be read must not look like an install that never answered.
 */
export function openFirstStartStore(): { read(): string | null; write(text: string): void; hadInstall(): boolean } {
  const at = (n: string) => new File(new Directory(Paths.document, "spots"), n);
  return {
    read: () => { const f = at("first-start.txt"); return f.exists ? f.textSync() : null; },
    write: fileStore("first-start.txt").write,
    hadInstall: () => at("install-id.txt").exists,
  };
}

/** (T1386) The Mapbox usage switch's last answer from our worker ({step, admitted, at}), a small file of its own: an offline phone keeps it. */
export function openMapGuardStore(): { read(): string | null; write(text: string): void } {
  return fileStore("map-guard.json");
}

/** (T254) The Data setting for low-bandwidth mode ("auto" | "on" | "off"), a small file of its own. */
export function openDataModeStore(): { read(): string | null; write(text: string): void } {
  return fileStore("low-data.txt");
}

/**
 * (T741) The background check's last copy of a file it reads (`obs.json`, the release manifest, the version file) and its ETag (`fetchObs`'s `held`, `conditionalJson`): in the CACHE directory,
 * not with the spots — a copy the origin can always send again, so not backed up, and the OS emptying it costs one whole
 * read. Atomic like `fileStore`; a failed read is reported and answers null (a whole read follows).
 */
export function openHeldCopyStore(what: "obs" | "manifest" | "version" | "stocking"): { read(): string | null; write(text: string): void; drop(): void } {
  const name = `${what}-held.json`;
  const file = () => new File(Paths.cache, name);
  return {
    read: () => {
      try { const f = file(); return f.exists ? f.textSync() : null; }
      catch (e) { reportFailure(new Error(`${name} could not be read: ${e instanceof Error ? e.message : String(e)}`)); return null; }
    },
    write: (t) => {
      const part = new File(Paths.cache, `${name}.part`);
      part.writeSync(t);
      const to = file();
      if (to.exists) to.delete();
      part.moveSync(to);
    },
    // (T1694) the copy and a half-written one, gone: room on a full phone for the reader's own small files
    drop: () => {
      for (const f of [file(), new File(Paths.cache, `${name}.part`)])
        try { if (f.exists) f.delete(); } catch (e) { reportFailure(e); }
    },
  };
}

/**
 * (T1694) THE READER'S OWN FILE (alerts, folders), or null when there is none. Read errors throw. The replace is two
 * steps (delete, move), so an app killed between them leaves only the whole new text in `.part`: that one is read. A
 * `.part` cut short (a first write that never finished) is no file.
 */
function readOwn(dir: Directory, name: string): string | null {
  const f = new File(dir, name);
  if (f.exists) return f.textSync();
  const part = new File(dir, `${name}.part`);
  if (!part.exists) return null;
  const text = part.textSync();
  try { JSON.parse(text); } catch (e) {
    reportFailure(new Error(`${name}.part is cut short and there is no ${name}: ${e instanceof Error ? e.message : String(e)}`));
    return null;
  }
  return text;
}

/**
 * A small file of its own. (T554 item 2) THE WRITE IS ATOMIC: the text goes to `<name>.part`, which is then moved over
 * the file (as the spots file's save, core.ts), so a write cut short leaves the old file whole, never a torn one. A read
 * that fails is REPORTED (it once was swallowed into "nothing stored") and answers null.
 */
function fileStore(name: string): { read(): string | null; write(text: string): void } {
  const dir = new Directory(Paths.document, "spots");
  const file = () => new File(dir, name);
  return {
    read: () => {
      try { const f = file(); return f.exists ? f.textSync() : null; }
      catch (e) { reportFailure(new Error(`${name} could not be read: ${e instanceof Error ? e.message : String(e)}`)); return null; }
    },
    write: (t) => {
      if (!dir.exists) dir.create({ intermediates: true });
      const part = new File(dir, `${name}.part`);
      part.writeSync(t);
      const to = file();
      if (to.exists) to.delete();
      part.moveSync(to);
    },
  };
}
