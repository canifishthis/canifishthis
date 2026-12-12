/**
 * (T1502, owner 2026-12-10: "map button and in layers") THE WAY IN FROM THE LAYERS SHEET to the open water's satellite place:
 * the phone's Map tab sets it while a water is open; the Layers sheet draws a row under the ground choice while it is set.
 * Nothing is set on the web (no corridors there, owner 2026-12-05).
 */
export interface SatelliteHomeEntry {
  /** the water's name */
  readonly name: string;
  /** open the satellite place on the Map tab */
  open(): void;
  /** (T1540 proposal) the water's id, and open its save window at once */
  readonly item: string;
  window(): void;
}

let entry: SatelliteHomeEntry | null = null;
const subs = new Set<() => void>();

export const SATELLITE_HOME = {
  get: (): SatelliteHomeEntry | null => entry,
  set(e: SatelliteHomeEntry | null): void { entry = e; for (const f of subs) f(); },
  subscribe(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; },
};

/** (T1540 proposal) A water asked to open its save window when its Map tab is next drawn (a water picked from the Layers
 *  sheet that is not the one open): taken once, by that water's `useCorridorSave`. */
let asked: string | null = null;
export const SATELLITE_ASK = {
  set(item: string | null): void { asked = item; },
  take(item: string): boolean { if (asked !== item) return false; asked = null; return true; },
};
