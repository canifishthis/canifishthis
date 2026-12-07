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
 *   WI-FI ONLY           the reader's "Download large updates on Wi-Fi only" holds a corridor too: on a metered connection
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
 *   REPLACE              (owner 2026-12-06) a part chosen again from the Map tab's card (`Corridor.replaces`): the old
 *                        part is removed once the new one is kept, never before (a failed or stopped new part leaves the
 *                        old one as it was). It is in the record, so a new part kept after a restart still removes it.
 */
import { reportFailure } from "@app/core";
import { CORRIDOR_ZOOMS, type Corridor, type CorridorStore } from "@app/core/corridors";
import { corridorFromRecord, corridorRecord, corridorUnread } from "@app/core/corridor-save";
import type { CorridorPacks, PackStatus } from "@app/map/corridor-packs";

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
  /** stop a download and remove what came */
  stop(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** the reader's Wi-Fi-only setting; null: not known yet (held as on) */
  setWifiOnly(on: boolean | null): void;
}

export function corridorSaver(d: { packs: CorridorPacks; store: CorridorStore; net: SaverNet; report?: (e: unknown) => void;
                                   tick?: number }): CorridorSaver {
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
    d.store.put({ ...c, state: "failed" });
    report(new Error(`corridor ${id} (${c.name}): the download failed: ${message}`));
  };

  const pause = async (c: Corridor) => {
    d.store.put({ ...c, state: "waiting-wifi" });
    await d.packs.pause(c.id).catch(report);
  };
  const resume = async (c: Corridor) => {
    d.store.put({ ...c, state: "downloading" });
    await d.packs.resume(c.id).catch((e) => failed(c.id, e instanceof Error ? e.message : String(e)));
  };
  /** the Wi-Fi rule, again: hold every download on a metered connection, let every held one go otherwise */
  const follow = async () => {
    const now = d.store.get().corridors;
    const go = now.filter((c) => !stopping.has(c.id) && !saving.has(c.id));
    if (waits()) await Promise.all(go.filter((c) => c.state === "downloading").map(pause));
    else await Promise.all(go.filter((c) => c.state === "waiting-wifi").map(resume));
  };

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
      kept.forEach(replaced);
      // a download the app was closed in goes on (or waits for Wi-Fi)
      if (!waits()) await Promise.all(kept.filter((c) => c.state === "waiting-wifi").map(resume));
    })().catch((e) => { started = null; report(e); }),
    save: (c) => {
      const run = (async () => {
        d.store.put({ ...c, state: "downloading", bytes: 0, progress: 0 });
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
    stop: async (id) => {
      stopping.add(id);
      try {
        await saving.get(id);
        if (find(id)?.state === "downloading") await d.packs.pause(id).catch(report);
        pending.delete(id);
        await d.packs.remove(id).then(() => d.store.remove(id), report);
      } finally { stopping.delete(id); }
    },
    remove: async (id) => {
      stopping.add(id);
      try {
        await saving.get(id);
        pending.delete(id);
        await d.packs.remove(id).then(() => d.store.remove(id), report);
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
