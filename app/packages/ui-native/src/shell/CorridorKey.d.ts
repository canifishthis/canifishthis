/**
 * (T1411 step 2) THE SATELLITE CORRIDORS' KEY ROWS, in the one key card of every map tab, as `PrivateLandKey.tsx` does
 * for private land: what the outline on screen means at this zoom (`CORRIDOR_WORDS.key`, core), and the grey one's while a
 * corridor is still downloading. The swatch is the outline's ring in the map's own colours (`color.ui.accent`,
 * `color.ui.faint`). `.native.tsx` draws them (`CorridorsVM.key`); `.web.tsx` draws nothing and reads nothing (owner
 * 2026-12-05: no corridors on the web).
 */
import type { ReactNode } from "react";
import type { CorridorsVM } from "../corridors/useCorridors";
import type { Palette } from "../theme";

export declare function CorridorKeyGroup(props: { palette: Palette; corridors: CorridorsVM }): ReactNode;
