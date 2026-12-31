import type { WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";

/**
 * (T286) Nothing on the web: it fetches its files (the water file, region files) and must fetch nothing unasked (T254:
 * low-bandwidth mode, Save-Data; T256 routes it by region), so the first tap opens the store. The phone twin is
 * prewarm.native.ts.
 */
export function usePrewarmRegs(_loader: ReleaseLoader | null): void {}

/** (T1013) Nothing on the web: the Runs feed is read when the tab is opened (nothing is fetched unasked). */
export function usePrewarmRuns(_source: { latest(): Promise<unknown> } | null | undefined, _paired: boolean): void {}

/** Nothing on the web: search's names are read when search is opened (nothing is fetched unasked). */
export function usePrewarmSearch(_loader: ReleaseLoader | null, _source: WaterSource, _route: unknown, _opening: boolean): void {}

/** (T1535) Nothing on the web: the Facts files are read when a page asks (nothing is fetched unasked). */
export function usePrewarmFacts(_loader: ReleaseLoader | null): void {}
