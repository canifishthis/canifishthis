/**
 * (T1540, owner 2026-12-12 "B: pick on the map") PICK A WATER ON THE MAP TO SAVE ITS SATELLITE. `.native.tsx` is a phone's: the
 * Layers sheet's row closes the sheet and the map waits (`PICK_SAVE`); a tap on a named water opens its save window (the open
 * water's at once, another's on its Map tab, `SATELLITE_ASK`); a stream with no name says so and the map keeps waiting; Cancel
 * or Back stops. `.web.ts` has none: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { WaterSource } from "@app/data";
import type { Route, WaterOpener } from "@app/ui";
import type { Palette } from "../theme";

export interface PickSaveArgs {
  source: Pick<WaterSource, "waterFor">; opener: Pick<WaterOpener, "item">;
  /** the Layers sheet closes (the pick starts) */
  closeSheet: () => void;
  palette: Palette;
  /** the room under the card: the tab bar, and the browse map's foot */
  bottom: number;
  /** where the reader is: the wait stops when it changes; the open water's window opens at once only on its Map view */
  route: Route;
}

export declare function usePickSave(a: PickSaveArgs): {
  /** the Layers sheet's row's press; null: no row (the web) */
  onPick: (() => void) | null;
  /** the card over the map while it waits; null: not waiting */
  card: ReactNode;
};
