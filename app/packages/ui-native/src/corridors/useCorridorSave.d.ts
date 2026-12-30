/**
 * (T1411 step 2) SAVING A SATELLITE CORRIDOR from the water's Map tab. `.native.tsx` is a phone's: the "Save satellite for
 * offline" place under the map, opened from a download button on the map and a row in the Layers sheet (T1502; the Map tab's
 * body holds no save row): a card with a bar (the state, the satellite space used and the km left), whose main button opens
 * the window (the owner's pick A, 2026-12-06, "I like A drag the rings"): the river is drawn on the map with the stretch chosen bold and two rings the reader drags
 * along it, "From 8 km to 21 km" and "14 km of 39 km" under it, the whole river at first, of one part or of many, and the same two ends on a bar
 * under the map (T2158); Standard / Close-up with the same
 * spot's picture; the Space card (this save, whether it fits, the phone's free space); Download through the phone's saver (`./native/store.ts`). On the test bed's build only it also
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
  /** each part's own box, in `partSids`' order: the whole of a water of several parts is read part by part */
  readonly partBoxes?: readonly (readonly [number, number, number, number] | null)[];
  readonly box: readonly [number, number, number, number];
  /** the open part's sections and its own box: what is saved is told of this part (`@app/core/corridor-save` `corridorScope`) */
  readonly selected: readonly number[];
  readonly partBox: readonly [number, number, number, number] | null;
  /** (T1958) the open part's name as the page gives it (`WaterMapVM.shown`): a saved part is told by it */
  readonly partName?: string;
  /** (T2158) every part's name, in `partSids`' order (`WaterMapVM.partNames`): a stretch of the whole river keeps those it is of */
  readonly partNames?: readonly string[];
  /** (T2158) which parts are side channels only (`WaterMapVM.partSides`): they do not say which end of the river is the lower one */
  readonly partSides?: readonly boolean[];
  /** where its mouth is (`WaterMapVM.mouthAt`): the km are counted from it; null: not placed */
  readonly mouth: readonly [number, number] | null;
  readonly at: TileEndpoints;
  /** (T1545) `box` is only where to look (an unnamed section's, from its length): once the lines are read the map frames them */
  readonly tight?: boolean;
}

export interface CorridorSaveUI {
  /** (T1502) the map's download button, which opens the satellite place (a tick once something is saved); null: none here */
  readonly rail: ReactNode;
  /** while the satellite place or the save window is open: it, under the map; null: closed */
  readonly panel: ReactNode;
  /** while the window is open: the stretch drawn on the map and its rings (`MapProps.stretch`); null: none */
  readonly stretch: MapStretch | null;
  /** (T1531) while the window is open: the box the map frames (the whole water); the satellite place alone: the open part; null: closed */
  readonly frame: readonly [number, number, number, number] | null;
  /** (T2158) the save window is open on a water of several parts: `frame` is all of it, not the open part */
  readonly whole: boolean;
  /** while the window is open: the sections lit (the whole water's, under the stretch drawn); null: the map lights as it does */
  readonly lit: readonly number[] | null;
  /** a tap on the map's section: true when it was taken (while the window is open the map does nothing else with it) */
  tap(sid: number): boolean;
}

export declare function useCorridorSave(water: CorridorWater | null, palette: Palette): CorridorSaveUI;
