import type { Parameter, StationId } from "../index";
import type { WaterSource } from "../source";
import type { GaugeFeed } from "./http";
/** one row of the release's `gauge_clim` for the page's station: a quantity and its clim/3 bands */
export interface StationClim {
    readonly parameter: Parameter;
    readonly bands: Uint8Array;
}
export declare function stationChartSource(station: StationId, feed: Pick<GaugeFeed, "observations" | "now">, clim: readonly StationClim[]): Pick<WaterSource, "gaugeSeries" | "gaugeParameters" | "gaugeNow">;
