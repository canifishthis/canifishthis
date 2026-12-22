/**
 * (T530, on T487) THE RELEASE'S GAUGE-SERVES ROWS: each station and the waters it serves (its own water, a lake it gauges,
 * a section it is the gauge of), from the conditions + core files. The one reader for the SEO build (every station) and the
 * app's Share on a gauge (one station): the rule that turns them into "has a page" is core's `gaugePageStations`.
 */
import { type GaugeRows, type ServesTrust } from "@app/core";
import type { StationClim } from "../feed/stationSource";
import type { ReleaseLoader } from "./loader";
/** null when the release carries no conditions file (the regs fixture). `station`: only that station's rows. */
export declare function readGaugeRows(loader: ReleaseLoader, station?: string): Promise<GaugeRows | null>;
/**
 * (T1039) EACH STATION'S CLIMATOLOGY, as the release holds it (`gauge_clim`: a quantity and its clim/3 bands, in the climate
 * file, or in conditions for a release cut before T182 — `fileFor`): what the site build writes into a gauge page, so the
 * page charts the station from the very bands the app reads (@app/data `stationChartSource`). The same query as the app's
 * `CLIMATOLOGY`, for every station at once. null: the release carries no conditions file (the regs fixture).
 */
export declare function readGaugeClim(loader: ReleaseLoader): Promise<ReadonlyMap<string, StationClim[]> | null>;
/** (T1194) What the in-app gauge screen reads of one station from the release (offline: all of it is on the phone). */
export interface GaugePageFacts {
    readonly station: string;
    readonly name: string;
    /** the release's flags (`gauge.tidal`, `.backwater`, `.diversion`); absent columns (an older release) read as not flagged */
    readonly tidal: boolean;
    readonly backwater: boolean;
    readonly diversion: boolean;
    /** the waters it serves, best trust first (own, lake, good, fair, weak), then by name; empty: it serves no water */
    readonly serves: readonly {
        readonly item: string;
        readonly name: string;
        readonly trust: ServesTrust;
    }[];
}
/**
 * (T1194) ONE STATION'S PAGE FACTS: null when the release holds no such station (a stale link: the screen says so). The serves
 * come from `readGaugeRows` (the rule the site's page and Share use), the water names from the core file.
 */
export declare function readGaugePage(loader: ReleaseLoader, station: string): Promise<GaugePageFacts | null>;
