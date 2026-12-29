/**
 * (T390) A NEWER APP, HEADLESS: asks the platform's way to a newer app (`AppUpdatePort`, the app's: `apps/mobile`
 * `appUpdater.native.ts` / `.web.ts`; on Play and the APK page that is OUR version file, tiny) on every opening and every
 * return to the app, never offline, keeps the answer on the device (shown at once on the next opening), and gives the
 * bell's "App update" section its view model (`@app/core` `appUpdateVM`) and its one button.
 *
 * ONE LOAD PATH (T369): the check runs from here only — on opening, on each return to the app (`resume`), when the phone
 * comes back online, and when a new-version notification is tapped (`ask`); the bell, its badge and its label all read
 * this one state. (2026-11-05: a once-a-day cap here is why 0.6.0 did not notice 0.6.1.)
 * FAILURES (T368): a start that fails is said in the section and reported, and so is a check of the staging APK's own file
 * (T1073: a failed STORE check shows nothing, only the report; the strong prompt says no more than is known); the environment's (offline, a
 * dropped line) and a phone with no Play service (T595) are said and never reported, and an offline check says nothing at all.
 * (T888) THE POPUP ON OPENING reads the same state (`@app/core` `updatePopupVM`): `held` while the first-run notice, the
 * walkthrough or any sheet or page is up (the Shell says), only for a version above the installed one (`port.installed`),
 * once per version — Not now (`dismiss`), a started update, or the bell's sheet shown while it is due (`bell`: the reader
 * has read it there) keeps the version in the same file (`popped`), so it does not come back; the bell keeps the update.
 * A kept check asked by another app version than the installed one (the app was updated since, by the bell, the
 * store, or the Play Store app) is dropped, whatever it says, on opening (T1073: the file keeps `installed`). The strong prompt's popup (T1073)
 * waits for the store's answer on a store channel; Not now before an offer never hides the popup that comes with one.
 * (T1765) AFTER THE BUTTON the store is heard (`follow`): refused, cancelled or failed there, the button comes back; a
 * downloaded update is installed by this hook (`finish`: the app restarts), never while the reader is writing
 * (`draftOpen`) or in one of the phone's own flows. One left waiting when the app is closed is installed by the next Update press, never
 * by itself at an opening: an install that keeps failing would restart the app at every one.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { appUpdateVM, inExternalFlow, isEnvironment, isNoPlayService, isNeededKey, isPlayRefusal, now, readAppUpdateSaved,
         reportFailure, shouldCheckAppUpdate, updatePopupVM, wallIso, type AppUpdateChannel, type AppUpdateCheck, type AppUpdateSaved, type AppUpdateStart,
         type AppUpdateVM, type UpdatePopupVM } from "@app/core";
import { draftOpen } from "./drafts";
import { frontInterval } from "./frontTimer";
import { linkOpening } from "./linkHold";

/** What the store tells after a start: `stopped` (refused on its screen, cancelled, or the download failed), or
 *  `downloaded` (waiting for `finish`). */
export type AppUpdateNews = "stopped" | "downloaded";

/** (T1765) A downloaded update looks this often for a moment to restart in. */
export const RESTART_LOOK_MS = 1000;
/** ... and after the reader was writing, waits until nothing has been written for this many looks (the save lands first). */
const QUIET_LOOKS = 3;

/** The platform's way to a newer app. */
export interface AppUpdatePort {
  readonly channel: AppUpdateChannel;
  /** (T888) this app's own version (`AppVersion.version`): a kept or checked version not above it is never popped up */
  readonly installed: string;
  /** Is a newer version there? `version`: the semver of the build the store offers (T894: on Play from that build's own
   *  version file), or null (the bell only, no popup). */
  check(): Promise<{ available: boolean; version: string | null; notes?: readonly string[] | null;
                     /** an interrupted update that Play asks the app to resume (no version named) */ resuming?: boolean }>;
  /**
   * Start it: Play's in-app update (`immediate`: the full-screen flow, for data that needs the app; else the flexible
   * download), the store page, the test-build page, or (Play not offering it yet) the Play listing. "downloading" | "opened" | "listing" | "none" (nothing newer to install).
   */
  start(o: { immediate: boolean }): Promise<"downloading" | "opened" | "listing" | "none">;
  /** (T1765) Play only: hear what becomes of a started update; the returned function stops it */
  follow?(on: (news: AppUpdateNews) => void): () => void;
  /** (T1765) Play only: install the downloaded update; the app restarts */
  finish?(): Promise<void>;
}

/** Where the last check is kept (a small file of its own). */
export interface AppUpdateStore { read(): string | null; write(text: string): void }

export interface AppUpdateControl {
  readonly vm: AppUpdateVM | null;
  /** the button */
  update(): void;
  /** (T888) the popup on opening, or null (none due, held, answered) */
  readonly popup: UpdatePopupVM | null;
  /** (T888) the popup's Update: the same start; once it is under way the popup's version is answered */
  popupUpdate(): void;
  /** (T888) Not now (or the popup closed any other way): its version is answered, the bell keeps the update */
  dismiss(): void;
}

/** The device's own day ("today" is the device's, owner 2026-11-03). */
const deviceDay = () => wallIso(new Date(now()));

function readSaved(store: AppUpdateStore | null): AppUpdateSaved | null {
  try { return readAppUpdateSaved(store?.read() ?? null); }
  catch (e) { reportFailure(e); return null; }   // an unreadable file: asked again, and reported
}

function asCheck(s: AppUpdateSaved | null): AppUpdateCheck {
  return !s ? { state: "unknown" } : s.available ? { state: "available", version: s.version, notes: s.notes ?? null,
                                                                 ...(s.resuming ? { resuming: true } : {}) }
    : { state: "current" };
}

/** (T888, T1073) The kept check as it stands on this install: an answer is kept with the app version that asked
 *  (`installed`); one asked by another version (the app was updated since: the bell's Update, the store's own, the Play
 *  Store app) is dropped (unknown until asked again), so neither the bell nor the popup says it: neither "available" nor
 *  (T1175) "not available for your phone yet". A file with no version in it (older) is dropped the same way. Its
 *  answered version (`popped`) stays kept. */
function askedByThisInstall(s: AppUpdateSaved | null, installed: string | null): AppUpdateSaved | null {
  if (!s || !installed) return s;
  return s.installed === installed ? s : null;
}

export function useAppUpdate(port: AppUpdatePort | null, store: AppUpdateStore | null,
                             o: { offline: boolean; tooOld: boolean;
                                  /** (T1175) the app version the refused data asks for (core `appVersionNeeded`), or null
                                   *  (none named): the strong prompt offers Update only for a store build that reaches it */
                                  needs: string | null;
                                  /** (T234 v1.1) a new-version notification was tapped: ask now */
                                  ask?: number;
                                  /** (T390) bumped on each return to the app: ask again */
                                  resume?: number;
                                  /** (T2046) the popup's Update began a download: the popup goes, so the app says it */
                                  onStarted?: () => void;
                                  /** (T888) the popup waits (the first-run notice, the walkthrough, a sheet or page up) */
                                  held?: boolean;
                                  /** (T888) the bell's sheet is up, its App update section in it: the due version is read */
                                  bell?: boolean }): AppUpdateControl | null {
  const channel = port?.channel ?? "none";
  const [saved0] = useState(() => readSaved(store));
  /** this run's own check, once it has answered; until then the kept one stands (read here, not once: on a failed first
   *  start the port, and so the installed version, comes after the first render) */
  const [fresh, setCheck] = useState<AppUpdateCheck | null>(null);
  const check = fresh ?? asCheck(askedByThisInstall(saved0, port?.installed ?? null));
  const [start, setStart] = useState<AppUpdateStart>("idle");
  /** (T888) the version whose popup was answered (kept in the file), and the key answered in this run */
  const popped = useRef<string | null>(saved0?.popped ?? null);
  /** what the file holds now (the popup's answer is written into it) */
  const kept = useRef<AppUpdateSaved | null>(saved0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  /** (T1765) a downloaded update waits to be installed */
  const [downloaded, setDownloaded] = useState(false);
  const asking = useRef(false);
  const today = deviceDay();
  useEffect(() => {
    if (!port || asking.current || !shouldCheckAppUpdate({ channel, offline: o.offline })) return;
    asking.current = true;
    port.check().then((r) => {
      const next: AppUpdateSaved = { day: today, available: r.available, version: r.version, notes: r.notes ?? null,
                                     popped: popped.current, installed: port.installed,
                                     ...(r.resuming ? { resuming: true } : {}) };
      kept.current = next;
      try { store?.write(JSON.stringify(next)); } catch (e) { reportFailure(e); }   // asked again next opening
      setCheck(asCheck(next));
    }, (e: unknown) => {
      const noPlay = isNoPlayService(e);
      const offline = isEnvironment(e);
      // shown, and reported unless it is the connection's (asked again on the next return or when back online) or a
      // phone with no Play service (T595: a known state, said as one) or one Play offers no install to (T1763)
      if (!offline && !noPlay && !isPlayRefusal(e)) reportFailure(e);
      setCheck({ state: "failed", offline, ...(noPlay ? { noPlay } : {}) });
    }).finally(() => { asking.current = false; });
  }, [port, store, channel, today, o.offline, o.ask, o.resume]);

  useEffect(() => port?.follow?.((news) => {
    if (news === "stopped") setStart("idle");
    setDownloaded(news === "downloaded");
  }), [port]);
  useEffect(() => {
    if (!downloaded || !port?.finish) return;
    const finish = port.finish;
    let quiet = QUIET_LOOKS;
    const look = () => {
      if (draftOpen() || inExternalFlow() || linkOpening()) { quiet = 0; return; }
      if (++quiet < QUIET_LOOKS) return;
      stop();
      // the restart ends this run; if Play took the install and the app still stands, or refused it, the button is back
      finish().then(() => setStart("idle"), (e: unknown) => {
        if (!isPlayRefusal(e)) reportFailure(e);
        setStart("failed");
      }).finally(() => setDownloaded(false));
    };
    const stop = frontInterval(look, RESTART_LOOK_MS);
    look();
    return stop;
  }, [port, downloaded]);

  /** (T888) a popup answered: its key for this run, and a version kept in the file (the strong prompt's never is) */
  const answer = useCallback((key: string) => {
    setDismissed(key);
    if (isNeededKey(key) || popped.current === key) return;
    popped.current = key;
    // a popup comes only from a check, kept in the file (`kept`), so there is always a file to write it into
    if (!kept.current) return;
    kept.current = { ...kept.current, popped: key };
    try { store?.write(JSON.stringify(kept.current)); }
    catch (e) { reportFailure(e); }   // not kept: it pops up once more on the next opening
  }, [store]);
  const { onStarted } = o;
  const run = useCallback((answered: string | null) => {
    if (!port) return;
    setStart("working");
    port.start({ immediate: o.tooOld }).then((r) => {
      setStart(r);
      if (answered === null) return;
      answer(answered);
      if (r === "downloading") onStarted?.();
    }, (e: unknown) => {
      if (!isPlayRefusal(e)) reportFailure(e);   // the environment's is not sent (failure.ts)
      setStart(isEnvironment(e) ? "offline" : "failed");
    });
  }, [port, o.tooOld, answer, onStarted]);
  const update = useCallback(() => run(null), [run]);

  // offline says nothing (owner): only the strong prompt stays, since the data it holds back is still held back
  const vm = o.offline && !o.tooOld ? null : appUpdateVM({ channel, check, tooOld: o.tooOld, needs: o.needs, start });
  /** the popup that is due, held or not: the bell answers it as the popup would (read there, or Update pressed there) */
  const due = updatePopupVM({ vm, channel, check, installed: port?.installed ?? "", popped: popped.current, dismissed,
                              held: false });
  const dueKey = due?.key ?? null;
  useEffect(() => { if (o.bell && dueKey !== null) answer(dueKey); }, [o.bell, dueKey, answer]);
  if (!port && !o.tooOld) return null;
  const popup = o.held ? null : due;
  return { vm, update, popup, popupUpdate: () => run(popup?.key ?? null), dismiss: () => { if (popup) answer(popup.key); } };
}
