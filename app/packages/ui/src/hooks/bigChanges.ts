/** The gauges whose river changes a lot in the days ahead (`bigChange`), for the signs on the Conditions map and the line in its card. */
import { bigChange, standing, type BigChange } from "@app/core";
import { reading, type GaugeFeed, type Horizon, type WaterSource } from "@app/data";
import { useFeedVersion } from "../feedVersion";
import { useAsync } from "../async";

export interface RiverChange extends BigChange {
  readonly station: string;
  /** the river alone: "Chilliwack", without where the gauge stands */
  readonly river: string;
  readonly lon: number;
  readonly lat: number;
  /** each day's percentile, Now first */
  readonly days: readonly (number | null)[];
  /** the step it will reach, 0 (very low) to 4 */
  readonly to: number;
}
const ORDER = ["much-below", "below", "normal", "above", "much-above"] as const;
export const riverOf = (gauge: string): string =>
  gauge.replace(/ (at|near|above|below|outlet|downstream|upstream|outflow) .*/i, "").replace(/ (River|Creek)$/i, "");

export function useBigChanges(source: WaterSource, feed: Pick<GaugeFeed, "index"> | undefined, enabled: boolean): readonly RiverChange[] | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    if (!feed) return null;
    const [points, idx] = await Promise.all([source.gaugePoints(), feed.index()]);
    return points.flatMap((p): RiverChange[] => {
      const row = idx?.stations[p.station];
      const days = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => reading(row, "discharge", d as Horizon));
      const big = bigChange(days[0] ?? null, days.slice(1), row?.change?.ratio);
      return big ? [{ ...big, station: p.station, river: riverOf(p.name), lon: p.lon, lat: p.lat, days, to: ORDER.indexOf(standing(big.percentile) as (typeof ORDER)[number]) }] : [];
    });
  }, `bigchanges#${v}`, enabled, "bigchanges");
  return enabled && got.state === "ready" ? got.value : null;
}

export interface GaugeTemp { readonly station: string; readonly lon: number; readonly lat: number; readonly c: number }
/** every gauge that measures the water's temperature, with its reading: the small labels on the Conditions map */
export function useGaugeTemps(source: WaterSource, feed: Pick<GaugeFeed, "index"> | undefined, enabled: boolean): readonly GaugeTemp[] | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    if (!feed) return null;
    const [points, idx] = await Promise.all([source.gaugePoints(), feed.index()]);
    return points.flatMap((p): GaugeTemp[] => {
      const c = idx?.stations[p.station]?.temperatureC;
      return typeof c === "number" ? [{ station: p.station, lon: p.lon, lat: p.lat, c }] : [];
    });
  }, `gaugetemps#${v}`, enabled, "gaugetemps");
  return enabled && got.state === "ready" ? got.value : null;
}
