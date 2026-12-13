/**
 * (T1540, T1545; owner 2026-12-12 "B: pick on the map", "the corridor download should be handled the same way as taping on map
 * opens card") PICK A WATER ON THE MAP TO SAVE ITS SATELLITE. `.native.tsx` is a phone's: the Layers sheet's row closes the sheet
 * and a card says to tap the map. The tap goes down the map's own hit-test, as a plain tap does (`pickWait`): it finds a named
 * water or an unnamed section (T53) and opens NO card; that stream's save window opens at once (owner 2026-12-13). A named water's window opens
 * on its Map tab (`SATELLITE_ASK`, or at once on its own Map view); an unnamed section's on the browse map, keyed by its place
 * (`place:<blk>:<m>`), its rings on the map (`map`). Cancel, Back, another place or the background stops. `.web.ts` has none: no
 * corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { MapStretch, TileEndpoints } from "@app/map";
import type { SectionId, WaterSource } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { Route, WaterOpener } from "@app/ui";
import type { Palette } from "../theme";

export interface PickSaveArgs {
  source: Pick<WaterSource, "waterFor" | "water">; opener: Pick<WaterOpener, "item">;
  /** the Layers sheet closes (the pick starts) */
  closeSheet: () => void;
  palette: Palette;
  /** the room under the card: the tab bar, and the browse map's foot */
  bottom: number;
  /** where the reader is: another place ends the wait; a water's own Map view saves at once */
  route: Route;
  /** the map's tiles (an unnamed section's lines are read from them); null: none */
  tiles: TileEndpoints | null;
  /** an unnamed section's name as the Regulations page heads it ("Unnamed stream · Region 1"); null: no store */
  unnamedName: ((sid: SectionId) => Promise<string | null>) | null;
  /** an unnamed section's durable place (stream key + middle) and its length in metres (null: open), from the release's `lines`; null: none */
  reachOf: ((sid: SectionId) => Promise<{ place: StreamPlace; spanM: number | null } | null>) | null;
}

export declare function usePickSave(a: PickSaveArgs): {
  /** the Layers sheet's row's press; null: no row (the web) */
  onPick: (() => void) | null;
  /** the card over the map while it waits for the tap; null: not waiting */
  card: ReactNode;
  /** an unnamed section's save window, under the browse map; null: closed */
  panel: ReactNode;
  /** what the browse map draws while that window is open (`MapProps.stretch`, lit sections, the box it frames); null: none */
  map: { readonly stretch: MapStretch | null; readonly lit: readonly number[] | null;
         readonly frame: readonly [number, number, number, number] | null; readonly key: string } | null;
};
