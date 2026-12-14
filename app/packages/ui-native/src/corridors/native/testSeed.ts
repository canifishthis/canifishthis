/**
 * (T1549) THE TEST BED'S SEED for the save window: set only by the test bed's links (`bench.ts`), never by a shipped build.
 * `watch`: a corridor id whose download view the window shows without a real Download press; `failure`: the failed view's
 * engine error text; `extraPacks`: tile packs counted as already held (the near-limit warning).
 */
import { useSyncExternalStore } from "react";

export interface Seed { readonly watch: string | null; readonly failure: string | null; readonly extraPacks: number }

let seed: Seed = { watch: null, failure: null, extraPacks: 0 };
const subs = new Set<() => void>();
export const SEED = {
  get: () => seed,
  set: (p: Partial<Seed>) => { seed = { ...seed, ...p }; subs.forEach((f) => f()); },
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
};
export const useSeed = (): Seed => useSyncExternalStore(SEED.subscribe, SEED.get);
