/**
 * (T1540 proposal, branch proposal/0121-t1540: never merged) THE WATERS IN VIEW for the Layers sheet's save rows: the sections
 * each map last drew on screen, nearest the centre first (`MapProps.onVisible`), the browse map's and a water's Map tab's
 * apart; and "pick a water on the map" (option B): while it waits, a tap on either map is handed here, not opened.
 */
import type { InViewMap } from "./inView";
export type { InViewMap };

const NONE: readonly number[] = [];
const at: Record<InViewMap, readonly number[]> = { browse: NONE, water: NONE };
const subs = new Set<() => void>();
const tell = () => { for (const f of subs) f(); };

export const IN_VIEW = {
  note(map: InViewMap, sids: readonly number[]): void { if (at[map] !== sids) { at[map] = sids.length ? sids : NONE; tell(); } },
  get: (map: InViewMap): readonly number[] => at[map],
  subscribe(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; },
};

let pickTap: ((sid: number) => void) | null = null;
export const PICK_SAVE = {
  set(tap: ((sid: number) => void) | null): void { pickTap = tap; },
  /** a tap on a map's section: true when a pick was waiting and took it */
  tap(sid: number): boolean { if (!pickTap) return false; pickTap(sid); return true; },
  waiting: (): boolean => pickTap !== null,
};
