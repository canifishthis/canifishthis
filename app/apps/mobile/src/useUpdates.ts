/**
 * THE DATA'S UPDATES WHILE THE APP IS OPEN (T1795, moved out of App.tsx as they were): the update service over the open release and the feeds,
 * the one restart that puts a downloaded release in use, the launch that says it did, and the page that refreshes itself when the server has
 * moved on. `updatesLogControls.ts` holds the Updates log's levers.
 *
 * (T231) THE UPDATE SERVICE (owner 2026-10-28: "check the data origin for new updates and download them"): the three
 * feeds and the release, checked on start, on the way back to the foreground, on an interval and on the sync icon;
 * an unchanged object costs a 304. A changed feed is handed to its loader whole; a newer release is staged beside the
 * one in use (verified) and (T1330) put in use by restarting the app, asked or on a return from the background, with
 * "Updated to …" on the launch that opens it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { AppState } from "react-native";
import { APP_UPDATE_WORDS, failuresSent, inExternalFlow, keptRulesLine, now as clockNow, regsAsOfDay, updatedToast, UPDATE_WORDS } from "@app/core";
import { createUpdateLog, createUpdateService, phoneNetwork, type Manifest, type UpdateService } from "@app/data";
import { bootSaid } from "@app/data/release";
import { openUpdateLogStore, openUpdateStore } from "@app/data/spots";
import { createReplacedState, draftOpen, linkOpening, reportFailure, resumeNoteOf, resumeNoteText, tapsArrived, useReplacedNotice, type AddressState, type AppUpdatePort, type BootState, type ReplacedRaised, type Route } from "@app/ui";
import { connectivity, setLinkFailedSink } from "@app/ui-native";
import { APP_VERSION, ENDPOINTS, UPDATES_LOG } from "./config";
import { restart } from "./envStore";
import { setWakeUpdates } from "./notify";
import { autoReload, dataReload, installReplaced, reloadPage } from "./replaced";
import { setRestartStuckSink } from "./restartStuck";
import { RESUME_OPENS, resumePlace, resumeStore } from "./resumeNote";
import { returnedFromBackground } from "./returnedFromBackground";
import { updatesLogControls } from "./updatesLogControls";

type ServiceDeps = Parameters<typeof createUpdateService>[0];

/** (T2046) How long Google Play may take to restart the app after it took the install. */
export const APP_RESTART_MS = 60_000;
/** (T2090) How long a return waits for the link or alert that brought it: the phone may tell of either after the return. */
export const TAP_WAIT_MS = 400;

export interface UpdatesArgs {
  web: boolean;
  boot: BootState;
  feed: { offer?(j: unknown): void; asked?(answered: boolean): void; syncObservations?(): Promise<unknown> | void };
  salmonFeed: { offer?(text: string): void | Promise<void> };
  inSeason: { offer?(text: string): void | Promise<void> };
  reportOutbox: (NonNullable<ServiceDeps["outbox"]> & { unsaved(): boolean }) | null;
  /** (T2171) clarity answers waiting to be sent: they go out with the reports */
  clarityOutbox?: (NonNullable<ServiceDeps["outbox"]> & { unsaved(): boolean }) | null;
  net: Parameters<typeof phoneNetwork>[1];
  feedGate: ServiceDeps["feedGate"];
  /** the checks' fetch, which has a time limit (T1692), and the release files', which has none */
  checkFetch: typeof fetch; dataFetch: typeof fetch;
  /** where the reader is, the Shell's last word */
  place: { readonly route: Route | null; readonly address: AddressState | null };
  /** (T1330) the restart this launch came from, given once */
  takeRestarted: () => { before: Parameters<typeof bootSaid>[0]["before"]; at: number } | null;
  /** (T251) the Updates log's "simulate offline" */
  devOffline: { on: boolean };
  /** (T2046) the phone's way to a newer app, or null: given back with a restart that keeps the reader's place */
  appUpdater: AppUpdatePort | null;
  /** told the service, for the first download's questions, which are made before the boot */
  updatesRef: RefObject<UpdateService | null>;
}

type Box = NonNullable<ServiceDeps["outbox"]>;
/** (T2171) the two outboxes as the one the service flushes: each goes on whether or not the other could */
export const bothOutboxes = (a: Box | null, b: Box | null | undefined): Box | null =>
  !b ? a : !a ? b : { pending: () => a.pending() + b.pending(), flush: () => Promise.allSettled([a.flush(), b.flush()]) };

export function useUpdates({ web, boot, feed, salmonFeed, inSeason, reportOutbox, clarityOutbox, net, feedGate, checkFetch, dataFetch, place, takeRestarted, devOffline, appUpdater: port, updatesRef }: UpdatesArgs) {
  const booted = boot.state === "ready" ? boot.booted : null;
  const bootedRef = useRef(booted);
  bootedRef.current = booted;
  const heldRelease = booted?.manifest.data_release ?? null;
  // (T251) the Updates log: development and staging builds keep the last 200 events on the device
  const updateLog = useMemo(() => (UPDATES_LOG ? createUpdateLog({ store: openUpdateLogStore() }) : null), []);
  const updates = useMemo(() => createUpdateService({
    // (T1692) a check that never gets an answer would hold every later one; the release's own files keep no time limit
    fetch: checkFetch,
    outbox: bothOutboxes(reportOutbox, clarityOutbox),
    onEvent: updateLog ? updateLog.append : undefined,
    // (T251, T1064) a build can lag behind the data: a release asking for a newer app is not applied, on the web too (an
    // open tab keeps its old code until it reloads)
    appVersion: APP_VERSION,
    feedGate,
    feeds: [
      { id: "gauges", url: ENDPOINTS.checks.gauges,
        apply: (text) => { feed.offer!(JSON.parse(text)); void feed.syncObservations?.(); }, asked: (answered) => feed.asked?.(answered) },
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
      takenBack: async () => { await bootedRef.current?.takenBack?.(); },
      // (T1310) the stage's downloads are the system's: a big update on mobile data is queued Wi-Fi-only at once
      system: () => !!bootedRef.current?.remeter,
    },
    store: openUpdateStore(),
    // (T254) a slow line holds a LARGE update the way mobile data does (the setting for mobile data still lets it go):
    // a release set on one bar would starve every answer the reader asks for; (T265) the slow mode clearing looks again
    network: phoneNetwork(connectivity, net, { offline: () => devOffline.on }),
    lifecycle: {
      subscribe: (on) => {
        let was = AppState.currentState;
        const sub = AppState.addEventListener("change", (st) => { if (st === "active" && was !== "active") on(); was = st; });
        return () => sub.remove();
      },
    },
  }), [feed, salmonFeed, inSeason, updateLog, reportOutbox, clarityOutbox]);
  updatesRef.current = updates;
  // started once the release is open (the service compares against the set in use); the boot's manifest read seeds it
  const started = useRef(false);
  useEffect(() => {
    if (!booted || started.current) return;
    started.current = true;
    if (booted.latest) updates.seedRelease(booted.latest);
    // (T1980) kept rules are open: the boot's own ask for the newest goes on beside the service's, and is handed to it when it answers
    void booted.kept?.fresh.then((m) => updates.seedRelease(m), () => {});
    updates.start();
  }, [booted, updates]);
  const release = useSyncExternalStore(updates.subscribe, () => updates.snapshot().release);
  const keptRules = keptRulesLine(booted?.kept?.at ?? null, release, clockNow());
  useEffect(() => () => updates.stop(), [updates]);
  // (T739) a push wake-up checks through this service (it starts a newer release's download when the setting allows)
  useEffect(() => { setWakeUpdates(updates); return () => setWakeUpdates(null); }, [updates]);
  const [toast, setToast] = useState<string | null>(null);
  // (T1330 review) a restart that did not happen, asked from outside React (the development switches), said on the toast
  useEffect(() => setRestartStuckSink(setToast), []);
  /** The resume note as it is now: where the reader is, and the set in use. */
  const placeNote = useCallback(async () => {
    // (T1698) the open part as a place on its river, read before the restart: the new release may number the parts another way
    let from = place.route, at = await resumePlace(bootedRef.current?.loader ?? null, from);
    // the reader may open another water during those reads: its place is asked once more, then it goes without one
    if (place.route !== from) { from = place.route; at = await resumePlace(bootedRef.current?.loader ?? null, from); }
    return resumeNoteText(resumeNoteOf(RESUME_OPENS ? place.route : null, RESUME_OPENS ? place.address : null,
                                       bootedRef.current?.held ?? null, clockNow(), place.route === from ? at : "unread"));
  }, []);
  /**
   * (T1330) THE ONE RESTART. Where the reader is (the Shell's last word: `place`) and the set in use go in the resume
   * note, written only once the restart is really asked (`asked`: past its foreground check), then the app starts again
   * (`restart`, watched). A restart refused or still not made (`stuck`, reported by it) says "close and reopen" on the
   * toast, and its note is taken back, so a later cold start never reads a stale `before`. A note that cannot be
   * written or taken back is reported (the app then opens on the map, or as any launch).
   */
  const restartNow = useCallback(() => { void (async () => {
    const note = await placeNote();
    restart({
      asked: () => { try { resumeStore.put(note); } catch (e) { reportFailure(e); } },
      stuck: () => {
        try { resumeStore.take(); } catch (e) { reportFailure(e); }
        setToast(UPDATE_WORDS.restartStuck);
      },
    });
  })().catch(reportFailure); }, [placeNote]);
  /**
   * (T2046) A NEWER APP RESTARTS THE APP TOO (Google Play installs what it downloaded: `finish`): the same note first, so the
   * reader comes back where they were. Taken back when Play refuses, or when the app still stands `APP_RESTART_MS` later.
   */
  const appUpdater = useMemo((): AppUpdatePort | null => {
    if (!port?.finish) return port;
    const finish = port.finish.bind(port);
    const takeBack = () => { try { resumeStore.take(); } catch (e) { reportFailure(e); } };
    return { ...port, finish: async () => {
      try { resumeStore.put(await placeNote()); } catch (e) { reportFailure(e); }   // the update goes on; the app then opens on the map
      try { await finish(); } catch (e) { takeBack(); throw e; }
      setTimeout(takeBack, APP_RESTART_MS);
    } };
  }, [port, placeNote]);
  /** (T2046) the popup's Update began a download: its words, since the popup has gone */
  const appUpdateStarted = useCallback(() => setToast(APP_UPDATE_WORDS.downloading), []);
  /** (T1980) The set in use is gone from the server: the start after this one waits for the server, and never opens the kept manifest of that set. */
  const restartFresh = useCallback(() => { void (bootedRef.current?.forgetKept?.() ?? Promise.resolve()).catch(reportFailure).then(restartNow); }, [restartNow]);
  /** (T1330) A staged update put in use: only while the update service holds one ready. */
  const restartForUpdate = useCallback(() => {
    if (updates.snapshot().release?.phase !== "ready") return;
    restartNow();
  }, [updates, restartNow]);
  // (T1330, owner 2026-11-30) back from the background with an update ready: restarted onto it (the other way in is
  // "Apply now"; never while the reader looks at the map)
  useEffect(() => {
    let was = AppState.currentState, seen = tapsArrived(), wait: ReturnType<typeof setTimeout> | undefined;
    // (T723 G2) from the BACKGROUND only: iOS's "inactive" (Control Center, a permission alert) is not a return
    // (T1330 review) and never from one of the phone's own flows (a permission dialog, the camera or the photo picker,
    // the share chooser): Android puts the app in the background for those too (core `inExternalFlow`)
    // (T1698) nor while a spot, a visit, an alert or a report is being written (`draftOpen`): on a return after it is done;
    // (T1926) nor while a problem report is in memory only, on a device that would not store it;
    // (T2090) nor on a return that a tapped link or alert made, or while a link is opening
    const free = () => !inExternalFlow() && !draftOpen() && !reportOutbox?.unsaved() && !clarityOutbox?.unsaved() && !linkOpening();
    const sub = AppState.addEventListener("change", (st) => {
      clearTimeout(wait);
      if (st === "background") seen = tapsArrived();
      if (returnedFromBackground(was, st) && free()) wait = setTimeout(() => { if (tapsArrived() === seen && free()) restartForUpdate(); }, TAP_WAIT_MS);
      was = st;
    });
    return () => { clearTimeout(wait); sub.remove(); };
  }, [restartForUpdate, reportOutbox, clarityOutbox]);
  // THE LAUNCH THAT APPLIED A SET: told to the service, and said ("Updated to …") — one rule (`bootSaid`) for every
  // launch. (T585 F12) A cold start that opens a set staged earlier applies it too; (T1330) the web's restart is told by
  // the resume note's set; a rollback names the refused release, which this session then never offers again.
  const said = useRef(false);
  useEffect(() => {
    if (boot.state !== "ready" || said.current) return;
    said.current = true;
    const r = takeRestarted();
    const out = bootSaid({ booted: boot.booted, before: r?.before ?? null });
    // (T555) the launch went back to the set it had (the release was refused or is being retried): nothing was applied —
    // the banner (`rolledBackLine`) says so; the service names the refused release and never toasts "Updated to …"
    if (out.kind === "not-applied") { updates.notApplied(out.refused, out.reason); return; }
    if (out.kind !== "applied") return;
    // (T1330) the time from the restart's ask to the new map, for the Updates log
    updates.applied(out.release, { from: out.from, ...(r ? { ms: clockNow() - r.at } : {}) });
    // (T2045) the day of the rules, as at the foot of a rules page; the street map's own date is no news of the rules
    setToast(updatedToast(regsAsOfDay(boot.booted.manifest)));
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
  refreshRef.current = (r) => Promise.resolve(r.kind === "code" ? autoReload() : dataReload(r.release, restartFresh));
  const heldRef = useRef(heldRelease);
  heldRef.current = heldRelease;
  const replacedState = useMemo(() => createReplacedState({ refresh: (r) => refreshRef.current(r), sent: failuresSent,
                                                            inUse: () => heldRef.current }), []);
  // every set this page has opened (T1330: one, an update restarts the page), the one in use last
  const openedSets = useRef<Manifest[]>([]);
  if (booted && openedSets.current[openedSets.current.length - 1] !== booted.manifest) openedSets.current.push(booted.manifest);
  useEffect(() => installReplaced({ state: replacedState, manifestUrl: ENDPOINTS.manifest, releaseBase: ENDPOINTS.release,
                                    opened: () => openedSets.current, fetch: dataFetch }), [replacedState]);
  const replacedNotice = useReplacedNotice(replacedState, heldRelease, useMemo(() => ({
    data: restartFresh, code: reloadPage }), [restartFresh]));
  // (T251, T476) the Updates log's levers (development and staging builds)
  const updatesLog = useMemo(() => updateLog && updatesLogControls({ web, log: updateLog, updates, release: () => heldRef.current, devOffline, apply: restartForUpdate }),
                             [updateLog, updates, restartForUpdate]);

  return { updates, updateLog, updatesLog, restartForUpdate, toast, clearToast, replacedNotice, keptRules, appUpdater, appUpdateStarted };
}
