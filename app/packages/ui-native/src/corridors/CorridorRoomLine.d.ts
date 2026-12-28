/**
 * (T1503) More > Offline maps, over the saved satellite: how much of the device's satellite space is used (a bar with its
 * words) and the river left to save. `.native.tsx` is a phone's (it reads the phone's corridors); `.web.tsx` draws nothing (no
 * corridors on the web, owner 2026-12-05).
 */
import type { JSX } from "react";
import type { Palette } from "../theme";

export declare function CorridorRoomLine(p: { palette: Palette }): JSX.Element | null;
