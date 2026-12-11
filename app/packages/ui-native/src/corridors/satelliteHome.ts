/**
 * (0.12.1 proposals round 2, lane P4; T1502 proposal B) THE WAY IN FROM THE LAYERS SHEET to the open water's satellite
 * place: the phone's Map tab sets it while a water is open (and the look is B); the Layers sheet draws a row under the
 * ground choice while it is set. Nothing is set on the web (no corridors there, owner 2026-12-05). Removed if B is not picked.
 */
export interface SatelliteHomeEntry {
  /** the water's name */
  readonly name: string;
  /** open the satellite place on the Map tab */
  open(): void;
}

let entry: SatelliteHomeEntry | null = null;
const subs = new Set<() => void>();

export const SATELLITE_HOME = {
  get: (): SatelliteHomeEntry | null => entry,
  set(e: SatelliteHomeEntry | null): void { entry = e; for (const f of subs) f(); },
  subscribe(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; },
};
