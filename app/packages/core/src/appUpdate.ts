/**
 * (T390, owner 2026-11-04) A NEWER APP, IN WORDS AND DECISIONS: the app notices a newer version of itself and offers ONE
 * Update button, in the bell's sheet. (T888, owner 2026-11-18: "When a user opens the app and a new app version is
 * available it should give a popup with the swimming fish and the new update list. That they need to dismiss (then it
 * goes to Bell) for both apple and android .") On a phone the version is ALSO said once in a popup (`updatePopupVM`): the
 * same view model, its own words (`APP_UPDATE_WORDS.popup`), once per version; the bell keeps it as before.
 *
 *   gentle   a newer version exists (Play's in-app update check, the App Store lookup, or the staging APK page's
 *            `latest.json`): "A new version of the app is available." — a flexible update on Play; it counts too
 *   strong   a data release was refused because it states a `minAppVersion` above this app (T251, the update service's
 *            `app-too-old`): "New data needs the latest app." — an immediate update on Play; it counts on the bell
 *
 * Where the button goes is the CHANNEL (`appUpdateChannel`): Play's in-app update for a Play install, the App Store page
 * on iOS (once the listing exists, T88), the staging APK page for a sideloaded test build; none on the web (the site is
 * always the latest) or a local build. The check runs on every opening and every return to the app (T390 2026-11-05: a
 * daily cap hid 0.6.1): the APK page's `latest.json`; on Play, Play's own check (owner 2026-11-06: only once Play offers
 * this phone the build — our `play.json`, written at upload, said 0.6.4 before Play had it; it gives the bullets), never
 * offline (`shouldCheckAppUpdate`); offline says nothing (`appUpdateVM`). A start that fails is shown here and reported by the hook; a STORE check that fails shows nothing (T1073) and is reported by the hook, the staging APK's own check says it failed
 * (`@app/ui` `useAppUpdate`, T368).
 */
import { compareSemver, parseSemver, releaseAllowed, type AppVersion } from "./appVersion";
import { trimTrailingSlashes } from "./trimSlash";
import { CHANGELOG, notesOn, type ChangelogEntry } from "./changelog";

export type AppUpdateChannel = "play" | "app-store" | "apk-page" | "none";

export const APP_UPDATE_WORDS = {
  title: "App update",
  /** the gentle prompt: a newer version exists */
  available: "A new version of the app is available.",
  availableVersion: (v: string) => `Version ${v} of the app is available.`,
  /** the strong prompt: a release was refused for an app older than it needs */
  needed: "New data needs the latest app.",
  neededSub: "The app keeps using the data it has until it is updated.",
  /** (T1073) the strong prompt once the STORE ANSWERED that it does not offer this phone the app (not yet on its
   *  track): it says what is so and promises no install; the app asks again each time it opens */
  neededNotOffered: "New data needs a newer app. It is not available for your phone yet.",
  neededNotOfferedSub: "The app keeps using the old data. The app checks the app store again each time you open the app.",
  /** (T1073) the strong prompt before the store has answered (not asked yet, offline, or the check failed): no claim
   *  about availability, and no install promised */
  neededUnasked: "New data needs a newer app.",
  /** (T595 + T1073) the strong prompt on a phone with no Google Play to ask: the noPlay words, no promise */
  neededNoPlay: "New data needs a newer app. This phone has no Google Play. The app cannot look for a new version.",
  /** the one button, everywhere */
  update: "Update",
  /** a sideloaded staging build: the button opens the test-build page */
  getBuild: "Get the new test build",
  /** after the button, by what happened */
  downloading: "Downloading the update. The app restarts when it is ready.",
  opened: "The store page is open.",
  notYet: "No newer version is available for this phone yet.",
  /** our version file names a newer build that Play does not offer this phone yet: the button opened the listing */
  playPreparing: "Play is still preparing this version for your phone. The Play listing is open.",
  working: "Starting the update…",
  /** failures, said under the button (the hook reports them; a failed store CHECK says nothing, T1073) */
  /** (T595) a phone with no Google Play to answer (an emulator, a de-Googled phone): a known state, not a failure */
  noPlay: "This phone has no Google Play to ask, so the app cannot check for a newer version.",
  /** a check of the staging APK's own version file that failed (a store check says nothing, T1073) */
  checkFailed: "Could not check for a newer version of the app.",
  startFailed: "The update could not start.",
  offline: "No connection. Try again when you are online.",
  /** the bell's label aloud */
  label: { available: "A new version of the app is available", needed: "New data needs the latest app",
           neededNotOffered: "New data needs a newer app, not available for your phone yet",
           neededUnasked: "New data needs a newer app", neededNoPlay: "New data needs a newer app, this phone has no Google Play to ask" },
  /** (T234 v1.1) the incoming version's bullets under the prompt */
  whatsNew: (v: string) => `What's new in ${v}`,
  whatsNewMissing: (v: string) => `No notes were published for version ${v}.`,
  /** (T888) the popup on opening: the version, its bullets, Update and Not now (then the bell keeps it) */
  popup: {
    title: (v: string) => `Version ${v} is out`,
    /** the strong prompt's title (a release this app is too old for), with or without a version named */
    neededTitle: "New data needs the latest app",
    /** (T1073) the same, while the store does not offer it to this phone */
    neededNotOfferedTitle: "New data needs a newer app",
    whatsNew: "What's new",
    notNow: "Not now",
    later: "If you wait, the notice stays in the bell.",
  },
} as const;

/** (T234 v1.1) The changelog page (More → About → What's new). */
export const CHANGELOG_WORDS = {
  title: "What's new",
  open: "What's new in each version",
  openHint: "Every version of the app, newest first",
  installed: "Installed",
  version: (v: string) => `Version ${v}`,
  date: (d: string) => d,
  notCut: "Coming next",
  noNotes: "No notes for this version.",
} as const;

/** (T234 v1.1) The new-app-version notification (opt-in, once per version). */
export const APP_VERSION_NOTE = {
  title: "A new version of the app is out",
  body: (v: string) => `Version ${v} is ready. Tap to see what's new and update.`,
} as const;

/** The bullets for a version: the version file's own (it travels with a version not installed yet), else the bundled
 *  changelog's; null when neither has any (shown as missing, never blank). (T888) The file's list is already its
 *  platform's own (the build scripts write it with `notesOn`: Android's in `latest.json` / `play.json`, the iPhone's in
 *  `appstore.json`), since a newer version is never in the bundled log; `os` filters the bundled fallback the same way. */
export function notesFor(version: string | null, fromFile: readonly string[] | null | undefined,
                         log: readonly ChangelogEntry[] = CHANGELOG, os?: "android" | "ios"): readonly string[] | null {
  const own = (fromFile ?? []).filter((n) => typeof n === "string" && n.trim());
  if (own.length) return own;
  const e = version ? log.find((x) => x.version === version) : undefined;
  const logged = e ? (os ? notesOn(e, os) : e.notes) : [];
  return logged.length ? logged : null;
}

/** (T888) The phone a channel serves: Play and the staging APK page are Android's, the App Store iOS's; none (the web, a
 *  local build) has no popup and no platform notes. */
export function appUpdateOs(channel: AppUpdateChannel): "android" | "ios" | null {
  return channel === "play" || channel === "apk-page" ? "android" : channel === "app-store" ? "ios" : null;
}

export interface ChangelogRowVM {
  readonly version: string;
  readonly title: string;
  /** the day it was cut, or "Coming next" */
  readonly when: string;
  readonly installed: boolean;
  readonly notes: readonly string[];
  /** said when a version has no notes (never a blank row) */
  readonly missing: string | null;
}

/** Every version, NEWEST FIRST (by semver, whatever order the file is in); the installed one marked. */
export function changelogVM(installed: string | null, log: readonly ChangelogEntry[] = CHANGELOG,
                            os: "android" | "ios" | "web" = "android"): readonly ChangelogRowVM[] {
  const W = CHANGELOG_WORDS;
  // (T723 G11) a note tagged for the other platform is not shown; a version whose every note was the other's is not listed
  const mine = (e: ChangelogEntry): readonly string[] => notesOn(e, os);
  return [...log].filter((e) => parseSemver(e.version) && (e.notes.length === 0 || mine(e).length > 0))
    .sort((a, b) => compareSemver(b.version, a.version)).map((e) => {
      const notes = mine(e);
      return {
        version: e.version, title: W.version(e.version), when: e.date ? W.date(e.date) : W.notCut,
        installed: installed !== null && compareSemver(e.version, installed) === 0,
        notes, missing: notes.length ? null : W.noNotes,
      };
    });
}

/**
 * (T234 v1.1) WHERE THIS BUILD LEARNS OF A NEWER VERSION OF ITSELF, ON OUR OWN SERVER (owner: self-host everything):
 *   apk-page  `latest.json` beside the staging APK page (build-apk.sh writes it with the APK)
 *   play      `<data origin>/app/android/play.json` (build-apk.sh --play writes it after the Play upload)
 *   app-store `<data origin>/app/ios/appstore.json` (T888: build-ios-testflight.sh writes it after the upload)
 *   none: no file (a local build, the web) — null.
 * The background check reads it for the new-version notice (the sideloaded APK only: the stores tell their own installs).
 * (T894) play.json / appstore.json name the LAST UPLOAD, on any track: a store build from 0.8.2 on reads the file of the
 * build the store offers instead (`storeVersionFileUrl`); the scripts still write these two for 0.8.1 / 0.8.2 installs.
 */
export function appVersionFileUrl(channel: AppUpdateChannel, i: { apkPage: string | null; dataBase: string }): string | null {
  if (channel === "apk-page" && i.apkPage) return new URL("latest.json", i.apkPage).toString();
  const base = trimTrailingSlashes(i.dataBase);
  if (channel === "play") return `${base}/app/android/play.json`;
  if (channel === "app-store") return `${base}/app/ios/appstore.json`;
  return null;
}

/** The version file our server publishes beside the app (`latest.json` sideload / `play.json` Play, build-apk.sh;
 *  `appstore.json` iPhone, build-ios-testflight.sh). */
export interface AppVersionFile extends ApkLatest { readonly notes?: readonly string[] | null }

/**
 * (T894) THE STORE BUILD'S OWN VERSION FILE, named by what the store OFFERS this phone — never "the last upload":
 *   play       `<data origin>/app/android/play/<versionCode>.json` (Play's `availableVersionCode`; build-apk.sh --play
 *              writes one per upload). A build uploaded to internal and promoted in Play Console keeps its code, so the
 *              file follows it to every track; a per-track file would not (the owner promotes, the script never knows).
 *   app-store  `<data origin>/app/ios/<version>.json` (the App Store lookup's version; build-ios-testflight.sh writes one
 *              per upload), so a TestFlight upload ahead of the store's version never hides the store version's notes.
 * Null when the store names nothing usable (Play's in-progress update reports no code; a code or version that is not
 * plain digits / x.y.z never becomes a path).
 */
export function storeVersionFileUrl(channel: "play" | "app-store", dataBase: string, offered: string | null | undefined): string | null {
  const base = trimTrailingSlashes(dataBase);
  const o = (offered ?? "").trim();
  if (channel === "play") return /^[1-9]\d{0,9}$/.test(o) ? `${base}/app/android/play/${o}.json` : null;
  return /^\d+\.\d+(\.\d+)?$/.test(o) ? `${base}/app/ios/${o}.json` : null;
}

/** What the store's own update check says (expo-in-app-updates `checkForUpdate`): on Android `storeVersion` is the
 *  versionCode Play offers, on iOS the App Store's version string. */
export interface StoreUpdateInfo {
  readonly updateAvailable: boolean;
  readonly storeVersion?: string | null;
  /** Android: an update started from this app was interrupted; Play names no code for it and asks the app to resume it */
  readonly updateInProgress?: boolean;
}

/**
 * (T894) THE STORE CHANNELS' CHECK: the store decides whether a newer build is there; the version file of THE BUILD IT
 * OFFERS gives the version said (Play: the file's version, only when its `build` is the offered code; the App Store: its
 * own version) and the bullets (only when the file names that build / version). The popup's once-key is this version,
 * so it is always the version Update installs. A failed read, or a file naming another build, is reported and the
 * notice still stands: on Play without a version (the bell only, no popup; the strong prompt has no Update until the
 * version is read, T1175), on the App Store with no notes.
 */
export async function storeUpdateCheck(channel: "play" | "app-store", u: StoreUpdateInfo,
                                       i: { dataBase: string; readJson: (url: string) => Promise<unknown>;
                                                /** core `reportFailure` (the app passes it; a test collects) */ reportFailure: (e: unknown) => void }):
  Promise<{ available: boolean; version: string | null; notes?: readonly string[] | null; resuming?: boolean }> {
  if (!u.updateAvailable) return { available: false, version: null };
  if (u.updateInProgress) return { available: true, version: null, resuming: true };
  const offered = (u.storeVersion ?? "").trim() || null;
  const said = channel === "app-store" ? offered : null;
  const url = storeVersionFileUrl(channel, i.dataBase, offered);
  if (!url) return { available: true, version: said };
  try {
    const l = await i.readJson(url) as Partial<AppVersionFile> | null;
    const v = l && typeof l.version === "string" && parseSemver(l.version) ? l.version : null;
    const notes = Array.isArray(l?.notes) ? l.notes : null;
    if (channel === "play") {
      if (v && typeof l?.build === "number" && String(l.build) === offered) return { available: true, version: v, notes };
      throw new Error(`${url} names build ${String(l?.build)} (version ${String(l?.version)}), not the offered ${offered}`);
    }
    if (v === offered) return { available: true, version: offered, notes };
    throw new Error(`${url} names version ${String(l?.version)}, not the App Store's ${offered}`);
  } catch (e) { i.reportFailure(e); }
  return { available: true, version: said };
}

/**
 * (T234 v1.1) THE NEW-APP-VERSION NOTICE: the key of a version to tell now, or null. Only with notifications and the
 * switch on, only a version newer than this install (`apkIsNewer`: semver, then build, then commit), once per version
 * (`told`). A file that names no version throws (the caller reports it).
 */
export function appVersionToTell(s: { on: boolean; appVersion: boolean; toldAppVersion: string | null },
                                 latest: unknown, own: AppVersion): string | null {
  if (!s.on || !s.appVersion) return null;
  if (!apkIsNewer(latest, own)) return null;
  const l = latest as AppVersionFile;
  const key = `${l.version}+${typeof l.build === "number" ? l.build : ""}`;
  return key === s.toldAppVersion ? null : key;
}

/**
 * Which way this build updates. `distribution` is the build's own word (`EXPO_PUBLIC_APP_DISTRIBUTION`: "play" for a
 * Play upload, "apk-page" for a sideloaded staging APK — `deploy/staging/build-apk.sh` sets it); a production Android
 * build without one is a Play build. iOS has a channel only once its App Store listing is named (T88); it has no
 * distribution word, and one that is given throws. (An iPhone asks the App Store lookup, so a TestFlight build ahead of
 * the store gets no notice; telling a TestFlight install at run time is not built.)
 */
export function appUpdateChannel(i: { os: string; env: string; distribution?: string | null; apkPage?: string | null;
                                      appStoreUrl?: string | null }): AppUpdateChannel {
  const d = (i.distribution ?? "").trim();
  if (i.os === "android") {
    if (d === "play") return "play";
    if (d === "apk-page") return i.apkPage ? "apk-page" : "none";
    if (d) throw new Error(`EXPO_PUBLIC_APP_DISTRIBUTION "${d}" is not play or apk-page`);
    return i.env === "production" ? "play" : i.apkPage ? "apk-page" : "none";
  }
  if (i.os === "ios") {
    // no iOS build sets a distribution word: one that is set is a mistake, said, never guessed at (like Android's)
    if (d) throw new Error(`EXPO_PUBLIC_APP_DISTRIBUTION "${d}" is not a distribution an iOS build has`);
    return i.appStoreUrl ? "app-store" : "none";
  }
  return "none";
}

/** (T1073) The background new-version notice (a notification raised with the app closed) is made only for a build whose
 *  own version file IS the update source: the sideloaded staging APK. A store install is told by the store's own check,
 *  which needs the app in front (Play's API needs an Activity), so it has none; `none` has no source at all. */
export function appUpdateBackgroundNotice(channel: AppUpdateChannel): boolean {
  return channel === "apk-page";
}

/** What the last check found, as kept on the device: the device day it was asked, and the answer. */
export interface AppUpdateSaved {
  readonly day: string;
  readonly available: boolean;
  readonly version: string | null;
  /** (T234 v1.1) the incoming version's bullets, from the version file */
  readonly notes?: readonly string[] | null;
  /** (T1073) an interrupted update that Play asks the app to resume (`StoreUpdateInfo.updateInProgress`) */
  readonly resuming?: boolean;
  /** (T1073) the app version that asked: a kept answer from another install version (updated since, e.g. in the Play
   *  Store app) is dropped on opening, whatever it says, never shown */
  readonly installed?: string | null;
  /** (T888) the version whose popup was answered (Not now, or Update started): it does not pop up again */
  readonly popped?: string | null;
}

/** The kept check, or null for anything else (nothing kept, an old shape). */
export function readAppUpdateSaved(text: string | null): AppUpdateSaved | null {
  if (!text) return null;
  try {
    const o = JSON.parse(text) as Partial<AppUpdateSaved>;
    if (typeof o.day !== "string" || typeof o.available !== "boolean") return null;
    return { day: o.day, available: o.available, version: typeof o.version === "string" ? o.version : null,
             notes: Array.isArray(o.notes) ? o.notes.filter((n): n is string => typeof n === "string") : null,
             popped: typeof o.popped === "string" ? o.popped : null,
             installed: typeof o.installed === "string" ? o.installed : null,
             ...(o.resuming === true ? { resuming: true } : {}) };
  } catch { return null; }
}

/** Check now? Never offline, never without a channel; otherwise on every opening and every return to the app (no day
 *  cap: the check is our own small version file, T390 2026-11-05). */
export function shouldCheckAppUpdate(i: { channel: AppUpdateChannel; offline: boolean }): boolean {
  return i.channel !== "none" && !i.offline;
}

/** The staging APK page's `latest.json` (written by `deploy/staging/build-apk.sh` beside `latest.apk`). */
export interface ApkLatest { readonly version: string; readonly build: number | null; readonly sha: string | null;
                             readonly date: string | null }

/**
 * Is the APK on the staging page newer than this build? A higher semver, else the same semver with a higher build
 * number, else the same both from another commit built on a later (or the same) day. A page that names no version is
 * a defect (it throws: shown and reported).
 */
export function apkIsNewer(latest: unknown, own: AppVersion): boolean {
  const l = latest as Partial<ApkLatest> | null;
  if (!l || typeof l.version !== "string" || !parseSemver(l.version)) throw new Error("latest.json names no app version");
  const c = compareSemver(l.version, own.version);
  if (c !== 0) return c > 0;
  const b = typeof l.build === "number" ? l.build : null;
  if (b !== null && own.build !== null && b !== own.build) return b > own.build;
  if (!l.sha || !own.sha || l.sha.slice(0, 7) === own.sha) return false;
  return !own.date || !l.date || l.date >= own.date;
}

/** The check's state as the hook holds it. */
export type AppUpdateCheck =
  | { readonly state: "unknown" }
  | { readonly state: "current" }
  | { readonly state: "available"; readonly version: string | null; readonly notes?: readonly string[] | null;
      /** an interrupted update to resume: Play names no version for it */ readonly resuming?: boolean }
  | { readonly state: "failed"; readonly offline: boolean; readonly noPlay?: boolean };

/**
 * (T595) The Play check could not run because this phone has no Play service to bind ("Failed to bind to the service":
 * an emulator image without the Play Store, a phone without Google services). A STATE the app knows and says
 * (`APP_UPDATE_WORDS.noPlay`), never an error report.
 */
export function isNoPlayService(e: unknown): boolean {
  const x = e as { name?: unknown; message?: unknown } | null;
  return !!x && typeof x === "object"
    && (x.name === "NoPlayService" || (typeof x.message === "string" && /Failed to bind to the service/i.test(x.message)));
}

/**
 * (T1763) Play answered the check with "not on this phone", a normal answer and no fault of the app: the app did not come
 * from Google Play (-10), or the phone's state does not allow an install now, as with a low battery or a full disk (-6).
 * Shown as every failed store check is (nothing; the strong prompt promises nothing), never an error report.
 */
export function isPlayRefusal(e: unknown): boolean {
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === "string" && /Install Error\((?:-6|-10)\)/.test(m);
}

/** What the button last did. */
export type AppUpdateStart = "idle" | "working" | "downloading" | "opened" | "listing" | "none" | "failed" | "offline";

export interface AppUpdateVM {
  readonly strength: "gentle" | "strong";
  readonly title: string;
  readonly text: string;
  /** a second line (the strong prompt: the data in use is kept) */
  readonly sub: string | null;
  /** the bell's label aloud */
  readonly label: string;
  /** (T1073) the strong prompt promises an install (the store offers it now, or the channel is our own file): false
   *  for the strong prompt on a store channel that does not offer it, offers a build that cannot read the data or whose
   *  version is not known (T1175), or has not answered: no button */
  readonly offered: boolean;
  /** (T1073) the strong prompt's popup may show: the store has answered, or there is no Play to ask. False while the
   *  store has not answered (not asked, offline, a failed check) or its build's version is not known: no claim to make,
   *  so no popup. */
  readonly answered: boolean;
  /** counts toward the bell's badge (both prompts do; the noPlay and the staging APK's failed-check rows do not) */
  readonly counts: boolean;
  /** the one button, or null (no channel; a start under way) */
  readonly button: { readonly label: string; readonly immediate: boolean } | null;
  /** what the button did, or a failure, under it; null: nothing to say */
  readonly said: string | null;
  /** `said` is a failure (drawn as one) */
  readonly failed: boolean;
  /** (T234 v1.1) the incoming version's bullets: "What's new in 0.6.0", or said missing; null: no version named */
  readonly whatsNew: { readonly title: string; readonly notes: readonly string[] | null; readonly missing: string | null } | null;
}

/**
 * The bell's "App update" section, or null when there is nothing to say: the app is current, the check has not run, or
 * the phone is offline. `tooOld`: a release was refused for this app's version (the strong prompt). On a store channel
 * its Update button, and the words "the latest app", stand only while the store says it offers the app; once the
 * store answered no it says "not available for your phone yet"; before the store has answered (or when its check
 * failed) it says only that a newer app is needed, and with no Google Play to ask, the noPlay words. None of those
 * has a button. `needs` (core `appVersionNeeded`): the app version the refused data asks for; a store build below it
 * cannot read the data, so it counts as not offered (T1073, from T1175). Absent or null: the data names no version.
 */
export function appUpdateVM(i: { channel: AppUpdateChannel; check: AppUpdateCheck; tooOld: boolean; needs?: string | null;
                                 start: AppUpdateStart }): AppUpdateVM | null {
  const vm = appUpdateVMBare(i);
  if (!vm) return null;
  const v = i.check.state === "available" && i.check.version && parseSemver(i.check.version) ? i.check.version : null;
  // a version that is not offered (it cannot read the new data) has no "What's new" either
  if (!v || !vm.offered) return { ...vm, whatsNew: null };
  const notes = notesFor(v, i.check.state === "available" ? i.check.notes : null, CHANGELOG, appUpdateOs(i.channel) ?? undefined);
  return { ...vm, whatsNew: { title: APP_UPDATE_WORDS.whatsNew(v), notes, missing: notes ? null : APP_UPDATE_WORDS.whatsNewMissing(v) } };
}

const storeChannel = (c: AppUpdateChannel): boolean => c === "play" || c === "app-store";

/**
 * (T1073, from T1175) Can the build the store offers read the data that was refused? By the release gate's own rule
 * (`releaseAllowed`), so a need that is not a semver is reached by no build. "unknown": the store offers a build whose
 * version could not be read (reported by `storeUpdateCheck`). An interrupted update is resumed, whatever its version:
 * Play asks for that, and names none.
 */
function offeredReads(check: Extract<AppUpdateCheck, { state: "available" }>, needs: string | null): "yes" | "no" | "unknown" {
  if (needs === null || check.resuming) return "yes";
  // an App Store version may have two parts: 1.1 is 1.1.0 (the store module compares it the same way)
  const version = /^\d+\.\d+$/.test(check.version ?? "") ? `${check.version}.0` : check.version;
  if (!version || !parseSemver(version)) return "unknown";
  return releaseAllowed(needs, { version }).ok ? "yes" : "no";
}

/**
 * (T1073) THE DECISION, in one place: the bell's App update row (`appUpdateVM`), its Update button (the row's `button`),
 * the popup on opening (`updatePopupVM`, built from the row) and the background new-version notice
 * (`appUpdateBackgroundNotice`) all read it. A store channel (Play, the App Store) says a newer app, and gives the
 * button, only when THE STORE says this install can update now (`check.state === "available"` is the store's answer);
 * a newer version in our own version file that the store does not offer yet is neither an error nor a notice, and is
 * asked again on the next check. A failed store check shows nothing (the hook reports it); the staging APK's own check
 * still says "Could not check" (its file is ours, not the store's). Our own version file may
 * still say a release needs a newer app (the strong prompt), in words that promise no install.
 */
function appUpdateVMBare(i: { channel: AppUpdateChannel; check: AppUpdateCheck; tooOld: boolean; needs?: string | null;
                              start: AppUpdateStart }): Omit<AppUpdateVM, "whatsNew"> | null {
  const W = APP_UPDATE_WORDS;
  const said = i.start === "working" ? W.working : i.start === "downloading" ? W.downloading
    : i.start === "opened" ? W.opened : i.start === "listing" ? W.playPreparing : i.start === "none" ? W.notYet : i.start === "failed" ? W.startFailed
    : i.start === "offline" ? W.offline : null;
  const startFailed = i.start === "failed" || i.start === "offline";
  const label = i.channel === "apk-page" ? W.getBuild : W.update;
  const button = (immediate: boolean) => i.channel === "none" || i.start === "working" || i.start === "downloading"
    ? null : { label, immediate };
  if (i.tooOld) {
    // (T1073) a store channel names the install only when the store offers it to this phone; otherwise the prompt says
    // so and has no button (a store check that failed is reported by the hook, and ends here too); a build the store
    // offers that cannot read the data is not the app the data needs (T1175)
    const reads = i.check.state === "available" ? offeredReads(i.check, i.needs ?? null) : null;
    if (storeChannel(i.channel) && reads !== "yes") {
      const none = { strength: "strong", title: W.title, offered: false, counts: true, button: null, said, failed: startFailed } as const;
      if (i.check.state === "current" || reads === "no") {
        return { ...none, text: W.neededNotOffered, sub: W.neededNotOfferedSub, label: W.label.neededNotOffered, answered: true };
      }
      if (i.check.state === "failed" && i.check.noPlay) {
        return { ...none, text: W.neededNoPlay, sub: W.neededSub, label: W.label.neededNoPlay, answered: true };
      }
      // not asked yet, offline, or the check failed (reported by the hook): the store has not said anything; or it
      // offers a build whose version is not known, so nothing is claimed about it
      return { ...none, text: W.neededUnasked, sub: W.neededSub, label: W.label.neededUnasked, answered: false };
    }
    return { strength: "strong", title: W.title, text: W.needed, sub: W.neededSub, label: W.label.needed, offered: true,
             answered: true, counts: true, button: button(true), said, failed: startFailed };
  }
  if (i.channel === "none") return null;
  if (i.check.state === "available") {
    const v = i.check.version && parseSemver(i.check.version) ? i.check.version : null;
    return { strength: "gentle", title: W.title, text: v ? W.availableVersion(v) : W.available, sub: null,
             label: W.label.available, offered: true, answered: true, counts: true, button: button(false), said, failed: startFailed };
  }
  // (T595) no Play service on this phone: said as what it is, with no button
  if (i.check.state === "failed" && i.check.noPlay) {
    return { strength: "gentle", title: W.title, text: W.noPlay, sub: null, label: W.noPlay, offered: false, answered: true, counts: false,
             button: null, said: null, failed: false };
  }
  // a check of the staging APK's own version file that failed: said, quietly, with no button (the hook reports it)
  if (i.check.state === "failed" && !i.check.offline && !storeChannel(i.channel)) {
    return { strength: "gentle", title: W.title, text: W.checkFailed, sub: null, label: W.checkFailed, offered: false,
             answered: true, counts: false, button: null, said: null, failed: true };
  }
  // (T1073) a STORE check that failed shows no notice (the hook reports it once); only the strong prompt, above, stands
  return null;
}

/** (T888) The popup on opening. */
export interface UpdatePopupVM {
  /** what Not now records: the version (gentle); the strong prompt's is `NEEDED_KEY` (or `NEEDED_WAIT_KEY`), kept for this run only */
  readonly key: string;
  readonly strength: "gentle" | "strong";
  readonly title: string;
  /** the strong prompt's second line (the data in use is kept) */
  readonly sub: string | null;
  /** the version's bullets ("What's new"), or said missing; null: no version named */
  readonly whatsNew: { readonly title: string; readonly notes: readonly string[] | null; readonly missing: string | null } | null;
  /** the bell's one button and what it did, as the bell has them */
  readonly button: AppUpdateVM["button"];
  readonly said: string | null;
  readonly failed: boolean;
  readonly notNow: string;
  /** under Not now: the bell keeps it */
  readonly later: string;
}

/** (T888) the strong prompt's key: never written down, so it pops up again on the next opening */
export const NEEDED_KEY = "needed";
/** (T1073) the strong prompt's key while the store says it does not offer the app: a dismissal of THAT popup is not a
 *  dismissal of the one with the Update button, which comes when the store later offers it */
export const NEEDED_WAIT_KEY = "needed-wait";
/** a strong prompt's key: never written down */
export const isNeededKey = (k: string): boolean => k === NEEDED_KEY || k === NEEDED_WAIT_KEY;

/**
 * (T888) THE POPUP ON OPENING, or null. Built from the bell's own view model (`appUpdateVM`), so the two say the same
 * version, bullets and button. Rules:
 *   - a phone only: a channel with a platform (`appUpdateOs`); never the web, which updates itself, or a local build;
 *   - `held`: never over the first-run notice, the walkthrough (due or under way) or another sheet that opened by itself;
 *     it waits, and comes up once they are done (the first download is before the app is up at all);
 *   - gentle (a newer version): only a version the check NAMES (a semver) ABOVE the `installed` one, once per version:
 *     `popped` (kept on the device) or `dismissed` (this run) equal to it hides it; a newer version later pops up again.
 *     The title and the once-key are that version, so what pops is what the title says: a newer build of the SAME version
 *     (the staging page, `apkIsNewer`) is the bell's only, and a kept check for the version now installed (updated from
 *     the bell, or by the store itself) never says "Version 0.8.2 is out" on 0.8.2. A check that failed, or one that names
 *     no version (Play's code with no version file): the bell only;
 *   - strong (a release this app is too old for, T251): its rule is unchanged — it stands until the app is updated — so
 *     it pops up on every opening; Not now hides it for this run (`dismissed` = `NEEDED_KEY`), never for good. (T1073) On a
 *     store channel only once the store ANSWERED: with the Update button when it offers an app that reads the data
 *     (`NEEDED_KEY`), in "not available for your phone yet" words when it does not (`NEEDED_WAIT_KEY`: its dismissal never hides the later
 *     popup with the button); before the store has answered, or when its check failed, no popup.
 */
export function updatePopupVM(i: { vm: AppUpdateVM | null; channel: AppUpdateChannel; check: AppUpdateCheck;
                                   /** this app's own version (`AppVersion.version`) */
                                   installed: string;
                                   popped: string | null; dismissed: string | null; held: boolean }): UpdatePopupVM | null {
  const P = APP_UPDATE_WORDS.popup;
  const vm = i.vm;
  if (!vm || i.held || appUpdateOs(i.channel) === null) return null;
  const v = i.check.state === "available" && i.check.version && parseSemver(i.check.version) ? i.check.version : null;
  const base = { sub: vm.sub, button: vm.button, said: vm.said, failed: vm.failed, notNow: P.notNow, later: P.later };
  if (vm.strength === "strong") {
    // (T1073) while the store has not answered there is nothing true to say yet: no popup (the bell has the row)
    if (!vm.answered) return null;
    const key = vm.offered ? NEEDED_KEY : NEEDED_WAIT_KEY;
    if (i.dismissed === key) return null;
    // the reason is the title; the version, when the check names one, heads its bullets ("What's new in 0.8.2")
    return { key, strength: "strong", title: vm.offered ? P.neededTitle : P.neededNotOfferedTitle,
             whatsNew: vm.whatsNew, ...base };
  }
  if (i.check.state !== "available" || !v || i.popped === v || i.dismissed === v) return null;
  if (!parseSemver(i.installed) || compareSemver(v, i.installed) <= 0) return null;
  // the version is the title; its bullets are headed "What's new"
  return { key: v, strength: "gentle", title: P.title(v), whatsNew: vm.whatsNew ? { ...vm.whatsNew, title: P.whatsNew } : null,
           ...base };
}
