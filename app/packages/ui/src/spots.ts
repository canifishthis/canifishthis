/**
 * The spots, as a hook (P01). Every save and delete is AWAITED and its failure is returned to the caller, which shows
 * it and keeps the sheet open. The list is re-read after each write. A weather refresh writes through `patch`, so it
 * fills a spot only if nobody changed or deleted it meanwhile.
 */
import { reportFailure, SPOT_NOT_DONE } from "@app/core";
import { useEffect, useRef, useState } from "react";
import type { Spot } from "@app/data/spots";
import { useAsync, type Async } from "./async";

/** What the hook needs of a store (`openSpots()` from @app/data/spots). */
export interface SpotsStoreLike {
  list(): Promise<Spot[]>;
  put(spot: Spot): Promise<void>;
  remove(id: string): Promise<void>;
  patch(id: string, change: (spot: Spot) => Spot): Promise<void>;
}

/** The sentence a reader sees when a spot could not be written (the store's own words for a corrupt file). `what`: a delete or a move (T1732). */
export function spotSaveFailed(e: unknown, what?: keyof typeof SPOT_NOT_DONE): string {
  if (e instanceof Error && (e.name === "SpotsCorrupt" || e.name === "SpotsUnread")) return e.message;
  if (what) return SPOT_NOT_DONE[what];
  const why = e instanceof Error ? e.message : String(e);
  return `This spot was not saved (${why}). It is still on screen; try again.`;
}

export function useSpots(store: SpotsStoreLike): {
  spots: Async<Spot[]>;
  save(spot: Spot): Promise<void>;
  remove(id: string): Promise<void>;
  /** (T1334) change one spot inside the store's queue: what was changed meanwhile by someone else is kept */
  patch(id: string, change: (spot: Spot) => Spot): Promise<void>;
  /** Fill in what spots could not know when they were made; `fill` returns the same object when there is nothing. */
  /** Answers how many spots it filled in. */
  refresh(fill: (spot: Spot) => Promise<Spot>): Promise<number>;
  error: string | null;
} {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const spots = useAsync(() => store.list(), `spots#${version}`, true, "spots");
  const write = async (job: () => Promise<void>) => {
    try {
      await job();
      setError(null);
    } catch (e) {
      reportFailure(e);
      setError(spotSaveFailed(e));
      throw e;
    } finally {
      setVersion((v) => v + 1);
    }
  };
  return {
    spots,
    error: error ?? (spots.state === "failed" ? spotSaveFailed(spots.error) : null),
    save: (spot) => write(() => store.put(spot)),
    remove: (id) => write(() => store.remove(id)),
    patch: (id, change) => write(() => store.patch(id, change)),
    refresh: async (fill) => {
      let got = 0;
      await write(async () => {
      for (const s of await store.list()) {
        // (T314) one spot's failed fill never stops the rest: it keeps what it holds and is asked again next time
        const filled = await fill(s).catch(() => s);
        // only onto the spot as it was read: an edit made meanwhile wins, and the next refresh fills it. (T1317) A patch
        // the store refuses (a fill that broke the spot) is reported and the loop goes on with the next spot
        if (filled !== s) {
          try { await store.patch(s.id, (cur) => (cur.updatedAt === s.updatedAt ? filled : cur)); got++; }
          catch (e) { reportFailure(e); }
        }
      }
      });
      return got;
    },
  };
}

/** Why a pressed Refresh got nothing: the phone has no connection, or it has one and nothing came. */
export type RefreshNone = "offline" | "failed";

/**
 * (T1732) THE REFRESH BUTTON'S ANSWER. A read that fails leaves its spot as it was (`refresh`), so a press with no signal changed
 * nothing on the screen and said nothing. `none` is the last refresh's: gone when the next one starts, and never set by one that filled
 * something in. `fill` is the app's own refresh, which nobody pressed: it says nothing (T1813: a visit that waits for its gauge got the
 * button's "nothing came" line by itself).
 */
export function usePressedRefresh(refresh: (() => Promise<number>) | null, online: () => boolean): {
  refresh(): Promise<void>; fill(): Promise<void>; refreshing: boolean; none: RefreshNone | null;
} {
  const [refreshing, setRefreshing] = useState(false);
  const [none, setNone] = useState<RefreshNone | null>(null);
  return {
    refreshing, none,
    fill: async () => {
      if (!refresh) return;
      setRefreshing(true);
      try { if (await refresh() > 0) setNone(null); }
      catch { /* as the button's */ }
      finally { setRefreshing(false); }
    },
    refresh: async () => {
      if (!refresh) return;
      setRefreshing(true); setNone(null);
      try { if (await refresh() === 0) setNone(online() ? "failed" : "offline"); }
      catch { /* reported and said by `useSpots`; the list keeps what was saved */ }
      finally { setRefreshing(false); }
    },
  };
}

/** What the reconnect refresh needs of the platform's connectivity (`Connectivity`, imagery.ts). */
export interface OnlineLike {
  online(): boolean;
  subscribe(on: (online: boolean) => void): () => void;
}

/** (T255) After a reconnect: the first try waits for the line to settle, then retries while a spot still waits. */
const RECONNECT_TRIES_MS = [3_000, 20_000, 60_000] as const;
/** (T1813) Between two tries for a spot that still waits (the gauge has no reading for a visit's hour yet): the gauge files are kept 5 minutes. */
const STILL_WAITING_MS = 10 * 60_000;

/**
 * (T255) BACK ONLINE, THE SPOTS FILL IN BY THEMSELVES. A spot made with no signal holds no weather, no week before and no
 * day's flow (`needsRefresh`); until now only the Spots page's Refresh filled them. When the device comes back online
 * the same refresh the button runs (`refresh`, App's) is run — first after `RECONNECT_TRIES_MS[0]` (a phone says
 * "connected" before its line carries anything: the emulator's first try failed), then again at each later delay while
 * a spot still waits. A spot waiting while the app opens online (or the list loads) is tried at once. One at a time;
 * its failure is the refresh's own to say; the next offline → online starts the tries again. A spot that still waits is tried again every
 * `STILL_WAITING_MS`, never at once: `c` may be a new object on every render (T1813, it looped). `pending` false: nothing is asked.
 */
export function useRefreshOnReconnect(c: OnlineLike | null, pending: boolean, refresh: () => Promise<void>,
                                      tries: readonly number[] = RECONNECT_TRIES_MS): void {
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const cRef = useRef(c);
  cRef.current = c;
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const api = useRef({
    run() {
      if (busy.current || !pendingRef.current || !cRef.current?.online()) return;
      busy.current = true;
      refreshRef.current().catch(() => undefined).finally(() => { busy.current = false; });
    },
    /** try at `tries[n]`, then the next delay, while a spot waits and the device is online */
    from(n: number) {
      if (timer.current) clearTimeout(timer.current);
      if (n >= tries.length) { timer.current = null; return; }
      timer.current = setTimeout(() => {
        timer.current = null;
        if (!pendingRef.current || !cRef.current?.online()) return;
        api.current.run();
        api.current.from(n + 1);
      }, tries[n]);
    },
  });
  // a spot waiting while online: once per change of `pending`, then on the slow clock (a refresh that cannot fill it does not loop)
  const given = c !== null;
  useEffect(() => {
    if (!pending || !given) return;
    api.current.run();
    const again = setInterval(() => api.current.run(), STILL_WAITING_MS);
    return () => clearInterval(again);
  }, [pending, given]);
  useEffect(() => {
    const net = cRef.current;
    if (!net) return;
    let was = net.online();
    const off = net.subscribe((on) => {
      if (on && !was) api.current.from(0);
      if (!on && timer.current) { clearTimeout(timer.current); timer.current = null; }
      was = on;
    });
    return () => { off(); if (timer.current) clearTimeout(timer.current); };
  }, [given]);
}
