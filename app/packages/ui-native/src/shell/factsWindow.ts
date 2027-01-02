/**
 * (T1506, owner 2026-12-13: "why cant it just use the map that is already open") THE FACTS MAP AS A WINDOW ONTO THE BROWSE MAP.
 * The phone's one Facts-map path when a card stands over the kept browse map (owner 2026-12-13: "ship the window"); the web has none. A card opened from the browse map has
 * that map kept mounted under it (`useBrowseKept`); the card's pinned map slot is then a see-through window onto it, instead of
 * a second Mapbox view (about 1.4 s cold before it mounts, and its memory). The map is never re-parented (its surface was torn
 * down by it: Shell `browseView`): it is shown where it already is, and the card's pieces over it are opaque but for the slot.
 *
 * The slot says WHAT IT NEEDS (`FactsWindowSpec`: the lake's box, where the slot is, the marks the Facts map draws); the Shell
 * works the camera out for the browse map's size (core `factsWindowFit`) and hands the browse host the fit, the marks and
 * the lock for as long as the slot stands. Its going (Back, another view) hands the host the camera it had.
 */
import { createContext, useContext, useSyncExternalStore } from "react";
import type { MapProps } from "@app/map";
import type { FactsMapFrame } from "@app/core";
import type { SectionKey } from "@app/core";

export type Box = readonly [number, number, number, number];

/** What the card's map slot asks of the browse map. */
export interface FactsWindowSpec {
  /** a new key for a new water (a re-published slot with the same key is the same ask) */
  key: string;
  box: Box;
  maxZoom: number;
  /** the slot's top edge in the window (`measureInWindow`), px, and its height */
  windowY: number;
  height: number;
  /** the room the lake keeps clear inside the slot (the chip above, the button below) */
  room: FactsMapFrame["room"];
  /** the marks the Facts map draws over the lake: the access marks, the reach line and the numbers */
  info: MapProps["info"];
  /** the Facts map's look over the browse map: the Depth modes and groups, this water lit and every other water grey (`focus`, as the Map tab draws it): a lake's card with its depth chart, a stream's with its reach line (T1570) */
  look?: { modes: MapProps["modes"]; groups: MapProps["groups"]; sections: readonly SectionKey[] };
  /** (T2211) told whether land of "No entry or no fishing" is drawn in the slot (one function for the slot's life) */
  onClosedLand?: MapProps["onClosedLand"];
}

/** (T2217) what the fit is worked out from besides the place: the map fits again when it changes. A lake's slot opens before its marks are in, and is lower over their key. */
export const factsSlotKey = (s: Pick<FactsWindowSpec, "box" | "height" | "room">): string => JSON.stringify([s.box, s.height, s.room]);

export interface FactsWindowStore {
  get(): FactsWindowSpec | null;
  set(s: FactsWindowSpec | null): void;
  /** a map slot that IS a window says so from its first layout (before its place is measured and its ask made): the page turns see-through with it */
  claim(): () => void;
  claimed(): boolean;
  /**
   * (T1629) the browse map has drawn the window's fit whole (camera at rest there, this water lit: `MapProps.onDrawn`): until then the slot
   * stays covered, so the reader never sees the map at the old camera or in the old look. Cleared by a new ask for another water, or none.
   */
  reveal(key: string, /** the slot (`factsSlotKey`) that draw was for: one it no longer is stays covered (T2217) */ slot?: string): void;
  revealed(): boolean;
  subscribe(f: () => void): () => void;
}

export function factsWindowStore(): FactsWindowStore {
  let cur: FactsWindowSpec | null = null;
  let claims = 0;
  let shown = false;
  const subs = new Set<() => void>();
  return {
    get: () => cur,
    // a re-measure of the same water's slot keeps it shown; another water, a slot that must be fitted again (T2217), or none, covers it again
    set(s) { if (s === cur) return; if (!s || !cur || s.key !== cur.key || factsSlotKey(s) !== factsSlotKey(cur)) shown = false; cur = s; subs.forEach((f) => f()); },
    // only for the water asked now: a draw said for the water before (its window not yet re-fitted) reveals nothing
    reveal(key, slot) { if (shown || cur?.key !== key || (slot !== undefined && slot !== factsSlotKey(cur))) return; shown = true; subs.forEach((f) => f()); },
    revealed: () => shown,
    claim() { claims += 1; subs.forEach((f) => f()); let done = false; return () => { if (done) return; done = true; claims -= 1; subs.forEach((f) => f()); }; },
    claimed: () => claims > 0,
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}

/** The store, from the Shell, while a card stands over its kept browse map; null (no browse map kept behind the card, or the web): the card makes its own map. */
export const FactsWindowContext = createContext<FactsWindowStore | null>(null);

/** The window's spec now (null: none) — for the Shell and the water frame, which turns see-through while it stands. */
export function useFactsWindowSpec(store: FactsWindowStore | null): FactsWindowSpec | null {
  return useSyncExternalStore(store ? store.subscribe : noSubscribe, store ? store.get : none, none);
}
const noSubscribe = () => () => {};
const none = () => null;

/** True while a map slot of the page is a window (its own `on`, from its first layout): the page's scroll has its own ground and the swipe is the facts' own. */
export function useFactsWindowClaimed(): boolean {
  return useFactsWindowClaimedBy(useContext(FactsWindowContext));
}
/** `useFactsWindowClaimed` for a store in hand (the Shell, which provides the context). */
export function useFactsWindowClaimedBy(store: FactsWindowStore | null): boolean {
  return useSyncExternalStore(store ? store.subscribe : noSubscribe, store ? store.claimed : noneFalse, noneFalse);
}
const noneFalse = () => false;

/** (T1629) True once the browse map has drawn the window's fit: the slot's cover lifts. */
export function useFactsWindowRevealed(): boolean {
  const store = useContext(FactsWindowContext);
  return useSyncExternalStore(store ? store.subscribe : noSubscribe, store ? store.revealed : noneFalse, noneFalse);
}

/** True while the card's map slot is a window (the frame draws no ground of its own over it). */
export function useFactsWindowOpen(): boolean {
  const store = useContext(FactsWindowContext);
  // (T1629) and the slot standing: a view that leaves Facts puts the ground back in the commit the slot goes, not a step later when its
  // ask is taken away (from the Mac lane's reference)
  const claimed = useFactsWindowClaimedBy(store);
  return useFactsWindowSpec(store) !== null && claimed;
}
