/**
 * (T1540 proposal, branch proposal/0121-t1540: never merged) THE LAYERS SHEET'S WAY TO SAVE ANY WATER IN VIEW. `.native.tsx` is
 * a phone's; `.web.tsx` draws nothing: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a). The test bed's
 * switches pick the option (`useSaveInView`): A the list in the sheet, B pick on the map, C a second sheet with the list.
 */
import type { InViewWater } from "@app/core/corridor-save";
import type { Palette } from "../theme";

export type SaveInViewOption = "a" | "b" | "c";

/** What the sheet's rows are handed (`useSaveInView`). */
export interface InViewSheet {
  readonly option: SaveInViewOption;
  /** the waters in view, nearest the middle first, the open water first; null: still being read */
  readonly waters: readonly InViewWater[] | null;
  /** the water open on its Map tab; null: the browse map */
  readonly openItem: string | null;
  /** a water picked: its save window opens (its Map tab first, when it is not the one open) */
  onSave(item: string): void;
  /** B: the sheet closes and the map waits for a tap */
  onPick(): void;
  /** C: the sheet closes and the list's own sheet opens */
  onList(): void;
}

/** Under the Layers sheet's ground choices: A's list, or B's / C's one row. */
export declare function SaveInViewRows(p: { palette: Palette; inView: InViewSheet }): JSX.Element | null;

/** Over the maps: B's card while the map waits for a tap, and C's sheet of the waters in view. */
export declare function SaveInViewOnMap(p: {
  palette: Palette; inView: InViewSheet | undefined;
  pick: "off" | "on" | "noName"; onCancelPick: () => void;
  list: boolean; onCloseList: () => void;
  /** the room under the card: the tab bar's height */
  bottom: number;
}): JSX.Element | null;
