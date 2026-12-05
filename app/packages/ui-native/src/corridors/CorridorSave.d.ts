/**
 * (T1411 step 2) THE WATER MAP TAB'S CORRIDOR PLACE: where "Save satellite for offline" goes (its window, the second part of
 * step 2). `.native.tsx` is a phone's: today it draws nothing, and on the test bed's build only it answers the seed's
 * links (`./native/bench.ts`). `.web.tsx` is nothing (owner 2026-12-05: no corridors on the web).
 */
import type { ReactNode } from "react";
import type { TileEndpoints } from "@app/map";

/** The water open on the Map tab: what a corridor of it is made from. */
export interface CorridorWater {
  readonly item: string;
  readonly name: string;
  readonly sections: readonly number[];
  readonly box: readonly [number, number, number, number];
  readonly at: TileEndpoints;
}

export declare function CorridorSave(props: { water: CorridorWater | null }): ReactNode;
