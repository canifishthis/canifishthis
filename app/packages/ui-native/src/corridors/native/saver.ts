/**
 * (T1411 step 2, PR 2) THE PHONE'S CORRIDOR DOWNLOADS: the one store (`./store.ts`) fed from the Maps SDK's tile regions
 * (`@app/map/corridor-packs`). What it keeps to:
 *
 *   ONE SOURCE OF TRUTH  the engine's regions, each carrying its corridor's record (`@app/core/corridor-save`
 *                        `corridorRecord`). `start()` lists them into the store after an app restart; the store holds
 *                        nothing the engine does not.
 *   PROGRESS             the engine's events move a corridor's state, bytes and share in the store, at most once per
 *                        `TICK_MS` each (the outline, and so the map's style, never changes for a tick: core's
 *                        `corridorStore` keeps its plain ground and `corridorView` its draw); done is put at once.
 *   WI-FI ONLY           the reader's "Download over mobile data" not on Always holds a corridor too: on a metered connection
 *                        a download waits ("Waiting for Wi-Fi": the region is made and paused, so it is listed after a
 *                        restart), and goes on when Wi-Fi comes back or the setting is turned off. Until the setting is
 *                        known (the update service still loading) it counts as on: nothing goes on over mobile data.
 *   STOP                 a download stopped is removed, what came of it too (the row's one action while it downloads). A
 *                        Stop or Remove while the region is still being made waits for it, so no region is left unlisted.
 *   FAILURE              a load the engine fails (no connection for long, its pack limit, an error) is the row's "Download
 *                        failed" and is reported (W46). A pause is a cancel the engine reports too, and is expected: an
 *                        error for a row the app holds ("waiting-wifi") or is stopping is no failure, however many come
 *                        (iOS cancels two tasks per pause, each with its own error).
 *   UNREAD               a region whose record does not read is reported and listed as a failed row (`corridorUnread`),
 *                        so it can be removed and does not hold packs unseen.
 *   FREED AT ONCE        (T1581, owner 2026-12-14 "A: free removed areas (Recommended)") once a region is removed
 *                        (Remove, Stop, a part replaced) and its row gone, the pictures no region holds are freed at once
 *                        (`CorridorPacks.free`, Mapbox's own clean-up told to run now); tiles a kept area shares stay. A free
 *                        that fails is reported (W46); the area is removed either way, and Mapbox frees its pictures later.
 *   SWEPT ONCE           (T1584 step 2) the pictures left by areas removed before T1581 (nothing freed them then) are freed
 *                        once, at the first `start()` on a build with this, after the kept areas are listed: the same free,
 *                        in the same line and timeout. Kept areas' tiles stay (Mapbox frees only what no region holds), and
 *                        no region is touched. The mark (`sweep`, `SWEPT`) is written only once the free answered, so a
 *                        free that fails or does not answer is reported (W46) and tried again at the next launch.
 *   REPLACE              (owner 2026-12-06) a part chosen again from the Map tab's card (`Corridor.replaces`): the old
 *                        part is removed once the new one is kept, never before (a failed or stopped new part leaves the
 *                        old one as it was). It is in the record, so a new part kept after a restart still removes it.
 *   BACKGROUND           (T1549, owner 2026-12-13 "android full, iphone resume"; 2026-12-14 "lets switch it please. older
 *                        phones can just have the download resume when phone opens") while a corridor downloads, `service`
 *                        keeps the download alive: on Android 14+ a user-initiated data transfer job holds the process after
 *                        the reader leaves the app, with a bar in the notification shade, then a done or failed notice
 *                        (no foreground service). Android 13 and older have no service: like the iPhone, an unfinished
 *                        download goes on while the app is open and resumes when it is opened (the `start()` below). It is read
 *                        from the store (the one truth), so every path (save, resume after a restart, Stop, a Wi-Fi hold)
 *                        moves it the same way. It never blocks a download: a refused notification only hides the notice,
 *                        and a service call that throws is reported (W46). The iPhone and Android 13 and older have no service: they resume on open.
 */
import { reportFailure } from "@app/core";
import { CORRIDOR_NOTICE_WORDS as NOTICE } from "@app/core/corridor-notice-words";
import { CORRIDOR_ZOOMS, type Corridor, type CorridorStore } from "@app/core/corridors";
import { corridorFromRecord, corridorRecord, corridorUnread } from "@app/core/corridor-save";
import type { CorridorPacks, PackStatus } from "@app/map/corridor-packs";
import type { DownloadService, ServiceNotice } from "../corridorService";

/** At most one store write per corridor in this long while it downloads. */
export const TICK_MS = 500;

/** What decides waiting for Wi-Fi: the connection's metered word and its changes (`connectivity.native.ts`). */
export interface SaverNet {
  metered(): boolean;
  watchMetered(on: (metered: boolean) => void): () => void;
}

export interface CorridorSaver {
  /** list what the engine keeps into the store, and follow its events (once; again does nothing) */
  start(): Promise<void>;
  /** start a corridor's download (its state is the saver's: downloading, or waiting for Wi-Fi) */
  save(c: Corridor): Promise<void>;
  /** (T1696) a failed download again: the same area, stretch and detail, under the Wi-Fi rule (any other state: nothing) */
  retry(id: string): Promise<void>;
  /** stop a download and remove what came */
  stop(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** the reader's Wi-Fi-only setting; null: not known yet (held as on) */
  setWifiOnly(on: boolean | null): void;
}

/** (T1581 review) how long a free may take before it is reported as not answering: a clear of a few hundred MB took
 *  well under 10 s on the emulator (2026-12-15) */
const FREE_TIMEOUT_MS = 60_000;

/** (T1584 step 2) the launch sweep's mark: written once the sweep freed, so it runs once per phone */
export const SWEPT = "T1584";

export function corridorSaver(d: { packs: CorridorPacks; store: CorridorStore; net: SaverNet; report?: (e: unknown) => void;
                                   tick?: number; service?: () => DownloadService | null; freeTimeout?: number;
                                   /** (T1696) told each time a free has ended, whatever came of it */
                                   freed?: () => void;
                                   /** (T1584 step 2) where the launch sweep's mark is kept; none: no sweep */
                                   sweep?: { read(): string | null; write(text: string): void } }): CorridorSaver {
  const report = d.report ?? reportFailure;
  const tick = d.tick ?? TICK_MS;
  let wifiOnly: boolean | null = null;
  let started: Promise<void> | null = null;
  /** regions the app is stopping (paused, then removed): every error the engine sends for them is expected */
  const stopping = new Set<string>();
  /** a save in flight (its region made, and held if it waits): a Stop or Remove waits for it */
  const saving = new Map<string, Promise<void>>();
  const pending = new Map<string, { s: PackStatus; t: ReturnType<typeof setTimeout> }>();
  const find = (id: string) => d.store.get().corridors.find((c) => c.id === id);
  /** (T1581) the frees in a line: Mapbox's clear blocks its store until done, so a free starts only after the one before
   *  it ends. Two Removes 2.5 s apart left the second area's pictures on the emulator (2026-12-14); overlapping clears
   *  are the likely cause, not proven */
  let freeing: Promise<void> = Promise.resolve();
  const freeTimeout = d.freeTimeout ?? FREE_TIMEOUT_MS;
  /** (T1581 review) a free that never answers (a native callback lost, e.g. iOS backgrounded mid-clear) is reported by
   *  name after `freeTimeout`; the line goes on, so later frees and every Remove and Stop still end */
  const freeOrTimeout = () => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => {
      t = setTimeout(() => no(new Error(`corridor pack *: freeing removed pictures did not answer in ${freeTimeout / 1000} s`)), freeTimeout);
    });
    return Promise.race([d.packs.free(), late]).finally(() => clearTimeout(t));
  };
  const free = (id: string) => (freeing = freeing.then(() => freeOrTimeout().then(
    // the bytes freed in the log too (the test bed reads it: `[corridor]`, as bench.ts writes)
    (bytes) => { console.log(`[corridor] ${JSON.stringify({ removed: id, freed: bytes })}`); },
    (e: unknown) => { console.log(`[corridor] ${JSON.stringify({ removed: id, freeFailed: String(e) })}`); report(e); })).then(() => d.freed?.()));
  /** (T1584 step 2) the pictures areas removed before T1581 left, freed once, in the frees' line; a failure is reported
   *  and leaves no mark, so the next launch tries again */
  const sweep = (m: NonNullable<typeof d.sweep>) => {
    let mark: string | null;
    try { mark = m.read(); } catch (e) { report(e); return; }
    if (mark === SWEPT) return;
    freeing = freeing.then(() => freeOrTimeout().then(
      (bytes) => {
        console.log(`[corridor] ${JSON.stringify({ sweep: SWEPT, freed: bytes })}`);
        try { m.write(SWEPT); } catch (e) { report(e); }
      },
      (e: unknown) => { console.log(`[corridor] ${JSON.stringify({ sweep: SWEPT, freeFailed: String(e) })}`); report(e); })).then(() => d.freed?.());
  };
  /** (T1581) the region removed and its row with it, then its pictures freed at once; each failure reported (W46) */
  const drop = async (id: string) => {
    let gone = false;
    await d.packs.remove(id).then(() => { d.store.remove(id); gone = true; }, report);
    if (gone) await free(id);
  };
  const waits = () => wifiOnly !== false && d.net.metered();

  /** the part a kept one takes the place of, removed (once: it is gone from the store after) */
  let removeOld: (id: string) => Promise<void> = async () => {};
  const replaced = (c: Corridor) => {
    if (c.state === "kept" && c.replaces && find(c.replaces) && !stopping.has(c.replaces)) void removeOld(c.replaces);
  };
  const apply = (s: PackStatus) => {
    const c = find(s.id);
    if (!c || c.state === "waiting-wifi" || c.state === "failed") return;   // stopped, waiting or failed: a late tick
    const next: Corridor = { ...c, state: s.done ? "kept" : "downloading", bytes: s.bytes, progress: s.done ? 1 : s.progress };
    d.store.put(next);
    replaced(next);
  };
  const progress = (s: PackStatus) => {
    const was = pending.get(s.id);
    if (s.done) {
      if (was) clearTimeout(was.t);
      pending.delete(s.id);
      apply(s);
      return;
    }
    if (was) { was.s = s; return; }
    pending.set(s.id, { s, t: setTimeout(() => { const p = pending.get(s.id); pending.delete(s.id); if (p) apply(p.s); }, tick) });
  };
  const failed = (id: string, message: string) => {
    const c = find(id);
    if (!c || stopping.has(id) || c.state === "waiting-wifi") return;   // removed, stopping or held: the pause's cancel
    pending.delete(id);
    // (T1549) the engine's words kept, so the save window says why in plain words (`downloadFailWords`)
    d.store.put({ ...c, state: "failed", failure: message });
    // (T1696) the id alone: a report never carries a water's name (crashReport.ts)
    report(new Error(`corridor ${id}: the download failed: ${message}`));
  };

  const pause = async (c: Corridor) => {
    d.store.put({ ...c, state: "waiting-wifi" });
    await d.packs.pause(c.id).catch(report);
  };
  const resume = async (c: Corridor) => {
    d.store.put({ ...c, state: "downloading", failure: null });
    await d.packs.resume(c.id).catch((e) => failed(c.id, e instanceof Error ? e.message : String(e)));
  };
  /** the Wi-Fi rule, again: hold every download on a metered connection, let every held one go otherwise */
  const follow = async () => {
    const now = d.store.get().corridors;
    const go = now.filter((c) => !stopping.has(c.id) && !saving.has(c.id));
    if (waits()) await Promise.all(go.filter((c) => c.state === "downloading").map(pause));
    else await Promise.all(go.filter((c) => c.state === "waiting-wifi").map(resume));
  };

  // ---- the foreground service (T1549): follows the store, so it is the same whatever way a download starts or ends ----
  const seen = new Map<string, Corridor["state"]>();
  const endedDone: Corridor[] = [];
  const endedFailed: Corridor[] = [];
  const endedHeld: Corridor[] = [];
  let serving = false;
  let holdShown = false;   // the Wi-Fi notice is up: taken down when no area waits any more (removed), or a download starts
  // one chain: the native module runs each call on its own thread, so a stop and the start after it could swap places
  let calls: Promise<void> = Promise.resolve();
  const call = (f: (s: DownloadService) => Promise<void>) => {
    const s = d.service?.();
    if (s) calls = calls.then(() => f(s)).catch((e) => report(e));
  };
  const notice = (active: readonly Corridor[]): ServiceNotice => {
    const total = active.reduce((a, c) => a + (c.of ?? 0), 0);
    const done = active.reduce((a, c) => a + (c.of ?? 0) * Math.min(1, c.progress ?? 0), 0);
    const share = total > 0 ? done / total : active.reduce((a, c) => a + Math.min(1, c.progress ?? 0), 0) / active.length;
    const known = active.some((c) => c.progress !== null);
    const percent = Math.min(100, Math.round(share * 100));
    return { title: NOTICE.title(active.map((c) => c.name)),
             text: known ? NOTICE.progress(percent, done, total > 0 ? total : null) : NOTICE.starting,
             percent: known ? percent : null, timeoutTitle: NOTICE.timeoutTitle, timeoutText: NOTICE.timeoutText };
  };
  const followService = () => {
    const now = d.store.get().corridors;
    // an id is in one ended list at most, and in none once it downloads again or is gone (a failed one retried and
    // kept is a saved one, never "did not finish")
    const forget = (id: string) => {
      for (const l of [endedDone, endedFailed, endedHeld]) { const i = l.findIndex((c) => c.id === id); if (i >= 0) l.splice(i, 1); }
    };
    for (const id of seen.keys()) if (!now.some((c) => c.id === id)) forget(id);
    for (const c of now) {
      if (c.state === "downloading") forget(c.id);
      else if (seen.get(c.id) === "downloading") {
        forget(c.id);
        if (c.state === "kept") endedDone.push(c);
        else if (c.state === "failed") endedFailed.push(c);
        else if (c.state === "waiting-wifi") endedHeld.push(c);   // (T1549, 1.0.1) held for Wi-Fi: the shade says so
      }
    }
    seen.clear();
    for (const c of now) seen.set(c.id, c.state);
    const active = now.filter((c) => c.state === "downloading");
    if (holdShown && (active.length > 0 || !now.some((c) => c.state === "waiting-wifi"))) {
      holdShown = false;
      if (active.length === 0) call((s) => s.stop());   // nothing waits and nothing runs: the notice goes (a start takes it down itself)
    }
    if (active.length > 0) {
      const n = notice(active);
      const running = serving;
      serving = true;
      call((s) => (running ? s.update(n) : s.start(n)));
      return;
    }
    if (!serving) return;
    serving = false;
    const failedNow = endedFailed.splice(0), doneNow = endedDone.splice(0), heldNow = endedHeld.splice(0);
    if (failedNow.length > 0) call((s) => s.fail({ title: NOTICE.failTitle, text: NOTICE.failText }));
    else if (heldNow.length > 0) { holdShown = true; call((s) => s.hold({ title: NOTICE.waitTitle, text: NOTICE.waitText })); }   // a held one still needs the reader; a saved one is in Offline maps
    else if (doneNow.length > 0) {
      const names = doneNow.map((c) => c.name);
      call((s) => s.finish({ title: NOTICE.doneTitle(names), text: NOTICE.doneText }));
    } else call((s) => s.stop());
  };
  d.store.subscribe(followService);

  const self: CorridorSaver = {
    start: () => started ??= (async () => {
      d.packs.watch({ progress, error: failed });
      d.net.watchMetered(() => { void follow(); });
      const listed = await d.packs.list();
      const kept: Corridor[] = [];
      for (const p of listed) {
        try {
          kept.push(corridorFromRecord(p.id, p.record, { state: p.done ? "kept" : "waiting-wifi", bytes: p.bytes,
                                                         progress: p.done ? 1 : p.progress }));
        } catch (e) {   // a region with no record it can read: reported, and listed as failed so it can be removed
          report(e);
          kept.push(corridorUnread(p.id, p.bytes));
        }
      }
      d.store.set(kept);
      if (d.sweep) sweep(d.sweep);   // never waited on: the line runs it, the launch goes on
      kept.forEach(replaced);
      // a download the app was closed in goes on (or waits for Wi-Fi)
      if (!waits()) await Promise.all(kept.filter((c) => c.state === "waiting-wifi").map(resume));
    })().catch((e) => { started = null; report(e); }),
    save: (c) => {
      call((s) => s.askNotifications());   // Android 13+: once, never waited on
      const run = (async () => {
        d.store.put({ ...c, state: "downloading", bytes: 0, progress: 0, failure: null });
        try {
          await d.packs.create(c.id, c.shape, CORRIDOR_ZOOMS[c.detail], corridorRecord(c));
        } catch (e) {
          failed(c.id, e instanceof Error ? e.message : String(e));
          return;
        }
        if (waits()) await pause(find(c.id) ?? c);
      })().finally(() => { saving.delete(c.id); });
      saving.set(c.id, run);
      return run;
    },
    // the engine makes a region of a name it holds the same region again, and fetches only what it lacks: so a failure
    // before the region was made is retried the same way as one after
    retry: async (id) => {
      const c = find(id);
      if (c?.state === "failed" && !c.unread && !stopping.has(id)) await self.save(c);
    },
    stop: async (id) => {
      stopping.add(id);
      try {
        await saving.get(id);
        if (find(id)?.state === "downloading") await d.packs.pause(id).catch(report);
        pending.delete(id);
        await drop(id);
      } finally { stopping.delete(id); }
    },
    remove: async (id) => {
      stopping.add(id);
      try {
        await saving.get(id);
        pending.delete(id);
        await drop(id);
      } finally { stopping.delete(id); }
    },
    setWifiOnly: (on) => {
      if (on === wifiOnly) return;
      wifiOnly = on;
      if (started) void follow();
    },
  };
  removeOld = (id) => self.remove(id);
  return self;
}
