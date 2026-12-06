/**
 * (T1411 step 2, PR 2) SAVING A SATELLITE CORRIDOR from the water's Map tab (the owner's pick B, its save flow as the
 * proposal drew it: `tickets/T1411-files/corridors-proposal.md`). `.native.tsx` is a phone's: the "Save satellite for
 * offline" row under the parts, its window (Whole / Part of it; Standard / Close-up with the same spot's picture; the size;
 * Download), the two ends of a part tapped on the map, and the download through the phone's saver (`./native/store.ts`).
 * On the test bed's build only it also answers the seed's links (`./native/bench.ts`). `.web.tsx` has none (owner
 * 2026-12-05: no corridors on the web), by file (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { TileEndpoints } from "@app/map";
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
  readonly at: TileEndpoints;
}

export interface CorridorSaveUI {
  /** the bar's row, under the parts ("Save satellite for offline"); null: none here */
  readonly bar: ReactNode;
  /** drawn over the map: the window, and the hint while the two ends are tapped */
  readonly over: ReactNode;
  /** while a part is being chosen: the sections lit (the part so far); null: the map lights as it does */
  readonly lit: readonly number[] | null;
  /** a tap on the map's section while the ends are tapped: true when it was taken (the map does nothing else with it) */
  tap(sid: number): boolean;
}

export declare function useCorridorSave(water: CorridorWater | null, palette: Palette): CorridorSaveUI;
