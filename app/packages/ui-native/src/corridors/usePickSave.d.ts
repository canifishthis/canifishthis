/**
 * (T1540, T1545; owner 2026-12-12 "B: pick on the map", "the corridor download should be handled the same way as taping on map
 * opens card") PICK A WATER ON THE MAP TO SAVE ITS SATELLITE. `.native.tsx` is a phone's: the Layers sheet's row closes the sheet
 * and a card says to tap the map. The tap goes down the map's own hit-test, as a plain tap does (`pickWait`): it finds a named
 * water or an unnamed section (T53), opens no card, and the stream's own page opens on its Map tab with the save window there (owner
 * 2026-12-13). A named water's window opens
 * on its Map tab (`SATELLITE_ASK`, or at once on its own Map view); an unnamed section's on ITS page's Map tab (T1545: the same
 * Map view, over one section), kept under its place (`place:<blk>:<m>`). Cancel, Back, another place or the background stops. `.web.ts` has none: no
 * corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { SectionId, WaterSource } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { Route, WaterOpener } from "@app/ui";
import type { Palette } from "../theme";

export interface PickSaveArgs {
  source: Pick<WaterSource, "waterFor" | "water">; opener: Pick<WaterOpener, "item" | "tap" | "outside">;
  /** the Layers sheet closes (the pick starts) */
  closeSheet: () => void;
  palette: Palette;
  /** the room under the card: the tab bar, and the browse map's foot */
  bottom: number;
  /** where the reader is: another place ends the wait; a water's own Map view saves at once */
  route: Route;
  /** an unnamed section's durable place (stream key + middle) and its length in metres (null: open), from the release's `lines`; null: none */
  reachOf: ((sid: SectionId) => Promise<{ place: StreamPlace; spanM: number | null } | null>) | null;
}

export declare function usePickSave(a: PickSaveArgs): {
  /** the Layers sheet's row's press; null: no row (the web) */
  onPick: (() => void) | null;
  /** the card over the map while it waits for the tap; null: not waiting */
  card: ReactNode;
};
