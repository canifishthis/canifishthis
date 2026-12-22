/**
 * (T238) THE OFFLINE MAPS PAGE'S DATA. Owner 2026-10-29: REGULATIONS ARE NEVER PER REGION — every data file (regs-<r>,
 * salmon, the answers, core, water …) is the province's, always kept; only the MAP is a choice by region.
 *
 *   REGULATIONS   every file the manifest names (`files`): one figure for all of B.C. A phone installs them all
 *                 (install.ts, pinned by install.regs.test.ts) whatever map is kept; the web's background prefetch (T253)
 *                 walks every region's over time. Nothing here can drop one.
 *   MAP           tiles (+ their mask) and the basemap — today ONE file each for the whole province (no per-region tile
 *                 split yet: T85/T202), so it is one row, never a region's.
 *   WEB           what the release cache holds of the regulations (`ReleaseLoader.stored`), read when the page opens.
 */
import { type Manifest } from "../manifest";
import type { ReleaseLoader } from "./loader";
export interface OfflineSizes {
    /** every data file the release names: the regulations and answers for all of B.C. */
    readonly regs: number;
    /** the map: tiles (+ their mask) and the basemap, one file each for the whole province */
    readonly map: {
        readonly tiles: number;
        readonly basemap: number;
    };
    /** (owner 2026-10-29) the synopsis PDF: part of a phone's install set */
    readonly book: number | null;
}
/** What a manifest says each part costs (bytes as kept on the device: raw, as `install` writes and the cache holds). */
export declare function offlineSizes(m: Manifest): OfflineSizes;
/**
 * (web) How much of the regulations this browser keeps: the release cache asked file by file. null when the loader
 * cannot say (a phone holds its whole installed set; a test loader).
 */
export declare function regsKept(loader: ReleaseLoader): Promise<number | null>;
