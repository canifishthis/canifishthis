/** (T1411) The web has no satellite corridor (owner 2026-12-05). See `./useCorridorSave.d.ts`. */
import type { Palette } from "../theme";
import type { CorridorSaveUI, CorridorWater } from "./useCorridorSave";

const NONE: CorridorSaveUI = { rail: null, panel: null, frame: null, stretch: null, lit: null, whole: false, tap: () => false };
export function useCorridorSave(_w: CorridorWater | null, _p: Palette): CorridorSaveUI {
  return NONE;
}
