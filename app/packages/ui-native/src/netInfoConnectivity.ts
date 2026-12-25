/**
 * THE PHONE'S WORD ON BEING ONLINE, read from `@react-native-community/netinfo` (owner 2026-10-21 late: "Add
 * network-status detection on phones (netinfo)"). This file names no module: `connectivity.native.ts` hands it the
 * loader, so the reading is tested here without NetInfo's native half (absent in jsdom).
 *
 * - Offline only on a DEFINITE no: `isConnected === false` (no network at all) or `isInternetReachable === false`
 *   (a network with no internet — the hotel wifi). An unknown (`null`, iOS's first report) counts as online and is
 *   left to the one-tile probe, which still runs when satellite is chosen and when the device comes back.
 * - Each CHANGE is said once: a switch from wifi to cellular is no news to `useImageryReach`.
 * - `probeWhileUp`: the phone's map binding reports no failed tile (`@app/map` native/PhoneMap.tsx), so the probe also rechecks,
 *   slower, while the imagery is up — the fallback for Esri being down while the phone is online.
 * - (T1765) `networkCost`: the iPhone's own word on whether the connection costs data. NetInfo's iPhone half says "expensive" only
 *   for the phone's own mobile data, so another phone's hotspot reads as plain Wi-Fi there; Android's says it itself.
 * - NetInfo's module not linked (its import throws: a development client built before it was added): no source, as
 *   before this dependency — the probe is then the phone's only signal. Never a crash for a switch.
 */
import type { Connectivity } from "@app/ui";
import { networkCost } from "./networkCost";

/** The part of NetInfo's state this reads. */
export interface NetInfoStateLike {
  isConnected: boolean | null;
  isInternetReachable?: boolean | null;
  /** (T231) "wifi", "cellular", … */
  type?: string;
  details?: { isConnectionExpensive?: boolean; cellularGeneration?: string | null } | null;
}

/** The part of NetInfo this calls: its listener, which reports the current state first and then every change. */
export interface NetInfoLike {
  addEventListener(on: (state: NetInfoStateLike) => void): () => void;
}

/** Online unless NetInfo says a definite no. */
export const onlineFrom = (s: NetInfoStateLike): boolean => s.isConnected !== false && s.isInternetReachable !== false;

/** (T231) Metered: cellular, or a connection the system calls expensive (a hotspot). */
export const meteredFrom = (s: NetInfoStateLike): boolean =>
  s.type === "cellular" || s.details?.isConnectionExpensive === true;

/** (T254) The link's speed as NetInfo says it: the cellular generation ("2g" | "3g" | "4g" | "5g") on cellular, else unknown. */
export const hintsFrom = (s: NetInfoStateLike): { online: boolean; cellularGeneration: string | null } => ({
  online: onlineFrom(s),
  cellularGeneration: s.type === "cellular" && typeof s.details?.cellularGeneration === "string" ? s.details.cellularGeneration : null,
});

/** No source: the phone never says, and the probe is its only signal. */
const NO_SOURCE: Connectivity = { watches: false, probeWhileUp: true, online: () => true, subscribe: () => () => {} };

/** (T1109, isbug-r64-two-1) No network at all says nothing of the next one: whatever waits for Wi-Fi keeps the last word, "mobile data" too. */
const meteredNext = (s: NetInfoStateLike, was: boolean): boolean => (s.isConnected === false || s.type === "none" ? was : meteredFrom(s));

export function netInfoConnectivity(load: () => NetInfoLike): Connectivity {
  let ni: NetInfoLike;
  try { ni = load(); } catch { return NO_SOURCE; }
  let last = true;
  /** NetInfo's word and the system's (T1765): metered when either says so */
  let said = false, costs = false, tracking = false;
  let generation: string | null = null;
  // (T231) the metered word is followed from the first time it is asked (the update service asks it at any time);
  // (T254) the cellular generation with it
  const track = () => {
    if (tracking) return;
    tracking = true;
    const cost = networkCost();
    if (cost) { cost.watch((c) => { costs = c; }); costs = cost.costsData(); }
    try { ni.addEventListener((s) => { said = meteredNext(s, said); generation = hintsFrom(s).cellularGeneration; }); }
    catch { /* no reports: never metered */ }
  };
  return {
    watches: true,
    probeWhileUp: true,
    online: () => last,
    metered: () => { track(); return said || costs; },
    // (T298) the listener reports the current state first: the first report is the answer (2 s, then only the system's word, if any)
    meteredNow: () => new Promise<boolean>((resolve) => {
      track();
      let off: (() => void) | null = null, done = false;
      const end = (m: boolean) => { if (done) return; done = true; clearTimeout(t); off?.(); resolve(m); };
      const t = setTimeout(() => end(networkCost()?.costsData() === true), 2000);
      try { off = ni.addEventListener((s) => end(meteredNext(s, said) || networkCost()?.costsData() === true)); if (done) off(); } catch { end(networkCost()?.costsData() === true); }
    }),
    hints: () => { track(); return { cellularGeneration: generation }; },
    watchHints(on) {
      track();
      let was = generation;
      return ni.addEventListener((s) => {
        const now = hintsFrom(s).cellularGeneration;
        if (now === was) return;
        was = now;
        on();
      });
    },
    watchMetered(on) {
      track();
      // each watcher holds both words itself: NetInfo and the system tell of one change in either order
      let mine = said, dear = costs, was = mine || dear;
      const tell = () => {
        const now = mine || dear;
        if (now === was) return;
        was = now;
        on(now);
      };
      const offNet = ni.addEventListener((s) => { mine = meteredNext(s, mine); tell(); });
      const offCost = networkCost()?.watch((c) => { dear = c; tell(); });
      return () => { offNet(); offCost?.(); };
    },
    subscribe(on) {
      // (T255) each subscriber keeps its OWN last word: with one shared `last`, the first listener to hear a change
      // recorded it and every later subscriber saw "no change" — only the first ever heard offline → online (the
      // spots' reconnect refresh never fired on the emulator)
      let was = last;
      return ni.addEventListener((s) => {
        const now = onlineFrom(s);
        last = now;
        if (now === was) return;
        was = now;
        on(now);
      });
    },
  };
}
