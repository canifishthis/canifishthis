/** (T1411) The web has no satellite corridor (owner 2026-12-05). See `./useCorridorSave.d.ts`. */
import type { Palette } from "../theme";
import type { CorridorSaveUI, CorridorWater } from "./useCorridorSave";

const NONE: CorridorSaveUI = { bar: null, rail: null, panel: null, stretch: null, lit: null, tap: () => false };
export function useCorridorSave(_w: CorridorWater | null, _p: Palette): CorridorSaveUI {
  return NONE;
}
