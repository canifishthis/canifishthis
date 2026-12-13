/**
 * (T1540, owner 2026-12-12 "B: pick on the map") The Layers sheet's "Pick a water on the map" row, and the card over the map
 * while it waits for the tap. `.native.tsx` is a phone's; `.web.tsx` draws nothing: no corridors on the web (owner
 * 2026-12-05), by file (AGENTS 34a).
 */
import type { Palette } from "../theme";

/** Under the Layers sheet's ground choices: the row that starts the pick. */
export declare function PickSaveRow(p: { palette: Palette; onPick: () => void }): JSX.Element | null;

/**
 * Over the maps while they wait: what to tap, and Cancel. (T1545) Once a tap has opened its card (named or not), the same
 * card offers that water's save instead (`offer`: its name). Back cancels too.
 */
export declare function PickSaveCard(p: {
  palette: Palette; offer: { name: string } | null; onSave: () => void; onCancel: () => void;
  /** the room under it: the tab bar, and the browse map's foot */
  bottom: number;
}): JSX.Element | null;
