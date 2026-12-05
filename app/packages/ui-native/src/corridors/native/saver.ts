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
 *                        restart), and goes on when Wi-Fi comes back or the setting is turned off.
 *   STOP                 a download stopped is removed, what came of it too (the row's one action while it downloads).
 *   FAILURE              a load the engine fails (no connection for long, its pack limit, an error) is the row's "Download
 *                        failed" and is reported (W46); a pause is a cancel the engine reports too, and is expected.
 */
import { reportFailure } from "@app/core";
import { CORRIDOR_ZOOMS, type Corridor, type CorridorStore } from "@app/core/corridors";
import { corridorFromRecord, corridorRecord } from "@app/core/corridor-save";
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
  /** the reader's Wi-Fi-only setting */
  setWifiOnly(on: boolean): void;
}

export function corridorSaver(d: { packs: CorridorPacks; store: CorridorStore; net: SaverNet; report?: (e: unknown) => void;
                                   tick?: number }): CorridorSaver {
  const report = d.report ?? reportFailure;
  const tick = d.tick ?? TICK_MS;
  let wifiOnly = false;
  let started: Promise<void> | null = null;
  /** regions paused or stopped by the app: the cancel the engine reports for each is expected */
  const cancelling = new Set<string>();
  const pending = new Map<string, { s: PackStatus; t: ReturnType<typeof setTimeout> }>();
  const find = (id: string) => d.store.get().corridors.find((c) => c.id === id);
  const waits = () => wifiOnly && d.net.metered();

  const apply = (s: PackStatus) => {
    const c = find(s.id);
    if (!c || c.state === "waiting-wifi" || c.state === "failed") return;   // stopped, waiting or failed: a late tick
    d.store.put({ ...c, state: s.done ? "kept" : "downloading", bytes: s.bytes, progress: s.done ? 1 : s.progress });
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
    if (cancelling.delete(id)) return;
    const c = find(id);
    if (!c) return;
    pending.delete(id);
    d.store.put({ ...c, state: "failed" });
    report(new Error(`corridor ${id} (${c.name}): the download failed: ${message}`));
  };

  const pause = async (c: Corridor) => {
    cancelling.add(c.id);
    d.store.put({ ...c, state: "waiting-wifi" });
    await d.packs.pause(c.id).catch((e) => { cancelling.delete(c.id); report(e); });
  };
  const resume = async (c: Corridor) => {
    d.store.put({ ...c, state: "downloading" });
    await d.packs.resume(c.id).catch((e) => failed(c.id, e instanceof Error ? e.message : String(e)));
  };
  /** the Wi-Fi rule, again: hold every download on a metered connection, let every held one go otherwise */
  const follow = async () => {
    const now = d.store.get().corridors;
    if (waits()) await Promise.all(now.filter((c) => c.state === "downloading").map(pause));
    else await Promise.all(now.filter((c) => c.state === "waiting-wifi").map(resume));
  };

  return {
    start: () => started ??= (async () => {
      d.packs.watch({ progress, error: failed });
      d.net.watchMetered(() => { void follow(); });
      const listed = await d.packs.list();
      const kept: Corridor[] = [];
      for (const p of listed) {
        try {
          kept.push(corridorFromRecord(p.id, p.record, { state: p.done ? "kept" : "waiting-wifi", bytes: p.bytes,
                                                         progress: p.done ? 1 : p.progress }));
        } catch (e) { report(e); }   // a region with no record it can read: reported, left unlisted
      }
      d.store.set(kept);
      // a download the app was closed in goes on (or waits for Wi-Fi)
      if (!waits()) await Promise.all(kept.filter((c) => c.state === "waiting-wifi").map(resume));
    })().catch((e) => { started = null; report(e); }),
    save: async (c) => {
      const wait = waits();
      d.store.put({ ...c, state: "downloading", bytes: 0, progress: 0 });
      try {
        await d.packs.create(c.id, c.shape, CORRIDOR_ZOOMS[c.detail], corridorRecord(c));
      } catch (e) {
        failed(c.id, e instanceof Error ? e.message : String(e));
        return;
      }
      if (wait) await pause(find(c.id) ?? c);
    },
    stop: async (id) => {
      const c = find(id);
      if (c?.state === "downloading") cancelling.add(id);
      if (c?.state === "downloading") await d.packs.pause(id).catch(report);
      pending.delete(id);
      await d.packs.remove(id).then(() => d.store.remove(id), report);
    },
    remove: (id) => d.packs.remove(id).then(() => d.store.remove(id), report),
    setWifiOnly: (on) => {
      if (on === wifiOnly) return;
      wifiOnly = on;
      if (started) void follow();
    },
  };
}
