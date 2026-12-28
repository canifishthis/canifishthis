/**
 * (T1502) The Layers sheet's row that opens the open water's satellite place. `.native.tsx` is a phone's (drawn while a water's
 * Map tab has set `SATELLITE_HOME`); `.web.tsx` draws nothing: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
import type { JSX } from "react";
import type { Palette } from "../theme";

export declare function SatelliteLayersRow(p: { palette: Palette; leave: () => void }): JSX.Element | null;
