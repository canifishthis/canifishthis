/** (T1411) The web has no satellite corridor (owner 2026-12-05): nothing drawn, no key row, no Layers row. See `./useCorridors.d.ts`. */
import type { Basemap } from "@app/core";
import type { CorridorMap } from "@app/core/corridors";
import type { CorridorsVM } from "./useCorridors";

export const HAS_CORRIDORS = false;

const NONE: CorridorsVM = { draw: null, heldHere: false, key: [], noteCamera: () => {} };
export function useCorridors(_i: { chosen: Basemap; imageryUp: boolean; front: CorridorMap }): CorridorsVM {
  return NONE;
}

export function useCorridorsSaved(): number {
  return 0;
}
