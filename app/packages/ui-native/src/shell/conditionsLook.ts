/** TRIAL (the Conditions map's new look): what the map and its card tell each other. The map says which signs can be seen; the card says "only those rivers". */
import { useSyncExternalStore } from "react";
import type { Palette } from "../theme";

/** the search field and the map's buttons in the soft look of the card, on the Conditions map only */
export const softMap = (p: Palette): Palette => ({ ...p, r: { ...p.r, box: p.r.soft }, line2: p.line, lift: p.softLift });

interface Look { readonly only: boolean; readonly seen: readonly string[]; readonly cover: number; /** Layers, Water temperature: a small label at each gauge that measures it */ readonly temps: boolean }
let now: Look = { only: false, seen: [], cover: 160, temps: false };
const ears = new Set<() => void>();
export const setConditionsLook = (next: Partial<Look>): void => {
  now = { ...now, ...next };
  ears.forEach((f) => f());
};
export const noteSeen = (json: string): void => { if (json !== JSON.stringify(now.seen)) setConditionsLook({ seen: JSON.parse(json) as string[] }); };
export const useConditionsLookState = (): Look => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => now, () => now);
