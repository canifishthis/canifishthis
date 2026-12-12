/**
 * (T1540 proposal, branch proposal/0121-t1540: never merged) SAVE ANY WATER IN VIEW FROM THE LAYERS SHEET. `.native.tsx` is a
 * phone's: the option the test bed's switches chose, the waters in view read to names, and what a pick does; `.web.ts` has
 * none: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
import type { ReactNode } from "react";
import type { WaterSource } from "@app/data";
import type { WaterOpener } from "@app/ui";
import type { Palette } from "../theme";
import type { InViewSheet } from "./SaveInView";

export interface SaveInViewArgs {
  source: Pick<WaterSource, "waterFor">; opener: Pick<WaterOpener, "item">;
  /** which map the Layers sheet opened over */
  map: "browse" | "water"; sheetOpen: boolean; closeSheet: () => void; palette: Palette;
  /** the room under B's card: the tab bar, and the browse map's foot */
  bottom: number;
}

export declare function useSaveInView(a: SaveInViewArgs): { sheet: InViewSheet | undefined; overlay: ReactNode };
