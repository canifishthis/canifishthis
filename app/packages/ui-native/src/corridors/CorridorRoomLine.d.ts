/**
 * (0.12.1 proposals, lane P4: T1503) More > Offline maps, over the saved satellite: how much of the device's satellite room
 * is used and the river left to save, in the T1502 look shown (`today`: nothing). `.native.tsx` is a phone's (it reads the
 * phone's corridors); `.web.tsx` draws nothing (no corridors on the web, owner 2026-12-05).
 */
import type { Palette } from "../theme";

export declare function CorridorRoomLine(p: { palette: Palette }): JSX.Element | null;
