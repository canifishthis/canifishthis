/**
 * (T186, Q164) THE WEB PREFETCH: what the web fetches after first paint, before anyone asks. A phone holds the whole
 * release offline, so this is the web's only.
 *
 *   always                       the regs file of the region the map is centred on (`regs-<region>`, bytes only: into
 *                                the release cache, not opened — so sql.js is not loaded for it), again for each new
 *                                region the view settles in
 *   idle, not Save-Data, not     `core`, opened — which loads the sql.js engine (sql-wasm) with it
 *   a slow connection
 *
 * Both go through the release loader (`ReleaseLoader.prefetch` / `db`), so the later tap reads the SAME cached fetch
 * (Cache Storage by immutable url, else memory): nothing is downloaded twice (the web request walk pins it). Every
 * prefetch is said by a performance mark (`PREFETCH_MARK`) before it starts, so the walk can tell what first paint
 * needed from what the prefetch took.
 */
import { type Region } from "../pack.generated";
import type { ReleaseLoader } from "./loader";
/** The performance mark set just before any prefetch starts (read by `tools/request-walk.mjs`). */
export declare const PREFETCH_MARK = "release-prefetch";
export interface PrefetchSignals {
    /** The region the map is centred on (null: outside every region, or not known yet). */
    region: Region | null;
    /** The browser said it is idle (`requestIdleCallback` fired). */
    idle: boolean;
    /** `navigator.connection.saveData` (false when the browser does not say). */
    saveData: boolean;
    /** `navigator.connection.effectiveType` (null when the browser does not say). */
    effectiveType: string | null;
    /** (T254) low-bandwidth mode: nothing ahead of need but the region's file (owner 2026-10-29: skip prefetch) */
    lowData?: boolean;
}
export interface PrefetchPlan {
    /** The region file to fetch (always, when the map is over a region). */
    regs: Region | null;
    /** Open `core` (and with it the sql.js engine). */
    core: boolean;
}
/** THE DECISION, pure: what to prefetch given the signals. */
export declare function prefetchPlan(s: PrefetchSignals): PrefetchPlan;
/** A tile's `region_id` ("1", "7A", …) as the release's region word ("1", "7a", …); null for anything else. */
export declare function regionOfTile(id: unknown): Region | null;
/** Carry a plan out through the loader. Failures are dropped: a prefetch that fails is a later tap's ordinary fetch. */
export declare function runPrefetch(loader: ReleaseLoader, plan: PrefetchPlan, mark?: (name: string) => void): void;
