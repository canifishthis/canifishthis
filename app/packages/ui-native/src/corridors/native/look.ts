/**
 * (T1549, AGENTS 34d) THE PROPOSAL SWITCH: which of the options A-D the save window draws, so each is shot from the real screen.
 * Set only by the test bed's links (`bench.ts`, `look=q1:B,q2:C`); a shipped build never sets it, so it keeps the defaults
 * (the download view is option A until the owner picks; the space card stays today's). Removed with the pick (one look ships).
 */
import { useSyncExternalStore } from "react";

export type Q1 = "A" | "B" | "C" | "D";
export type Q2 = "today" | "A" | "B" | "C" | "D";
export interface Look {
  readonly q1: Q1; readonly q2: Q2;
  /** a corridor id whose download view the window shows (the test bed's seed: no real Download press) */
  readonly watch: string | null;
  /** the failed view's engine error text (the test bed's seed; a real failure's is the saver's) */
  readonly failure: string | null;
  /** the test bed's near-limit: this many tile packs counted as already held */
  readonly extraPacks: number;
}

let look: Look = { q1: "A", q2: "today", watch: null, failure: null, extraPacks: 0 };
const subs = new Set<() => void>();
export const LOOK = {
  get: () => look,
  set: (p: Partial<Look>) => { look = { ...look, ...p }; subs.forEach((f) => f()); },
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
};
export const useLook = (): Look => useSyncExternalStore(LOOK.subscribe, LOOK.get);
