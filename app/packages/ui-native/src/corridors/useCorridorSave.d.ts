/**
 * (T1411 step 2) SAVING A SATELLITE CORRIDOR from the water's Map tab. `.native.tsx` is a phone's: the "Save satellite for
 * offline" row under the parts; pressed, the window takes the bar's place under the map (the owner's pick A, 2026-12-06,
 * "I like A drag the rings"): the river is drawn on the map with the stretch chosen bold and two rings the reader drags
 * along it, "From 8 km to 21 km" and "14 km of 39 km" under it, the river whole at first; Standard / Close-up with the same
 * spot's picture; the size; Download through the phone's saver (`./native/store.ts`). On the test bed's build only it also
 * answers the seed's links (`./native/bench.ts`). `.web.tsx` has none (owner 2026-12-05: no corridors on the web), by file
 * (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { MapStretch, TileEndpoints } from "@app/map";
import type { Palette } from "../theme";

/** The water open on the Map tab: what a corridor of it is made from. */
export interface CorridorWater {
  readonly item: string;
  readonly name: string;
  /** its kind ("stream", "lake": `WaterMapVM.kind`) */
  readonly kind: string;
  /** every section of the water */
  readonly sections: readonly number[];
  /** each part's sections, mouth first (`WaterMapVM.partSids`) */
  readonly partSids: readonly (readonly number[])[];
  readonly box: readonly [number, number, number, number];
  /** where its mouth is (`WaterMapVM.mouthAt`): the km are counted from it; null: not placed */
  readonly mouth: readonly [number, number] | null;
  readonly at: TileEndpoints;
}

export interface CorridorSaveUI {
  /** the bar's row, under the parts ("Save satellite for offline"); null: none here */
  readonly bar: ReactNode;
  /** while the window is open: it, in the bar's place under the map; null: closed */
  readonly panel: ReactNode;
  /** while the window is open: the stretch drawn on the map and its rings (`MapProps.stretch`); null: none */
  readonly stretch: MapStretch | null;
  /** while the window is open: the sections lit (the whole water, under the stretch drawn); null: the map lights as it does */
  readonly lit: readonly number[] | null;
  /** a tap on the map's section: true when it was taken (while the window is open the map does nothing else with it) */
  tap(sid: number): boolean;
  /** (T1502 round 2 proposal A) the map's rail button that opens the satellite's own place; null: none */
  readonly rail?: ReactNode;
}

export declare function useCorridorSave(water: CorridorWater | null, palette: Palette): CorridorSaveUI;
