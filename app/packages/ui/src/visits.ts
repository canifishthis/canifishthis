/**
 * A visit's stars and its day changed (T294, T1317 review): the rating a press makes, and the record read again for a new
 * day. Every record is `@app/data/spots`'. (The SpotScreen's visit chips, `visitsView`, went with it: T1317 E.)
 */
import type { WaterSource } from "@app/data";
import { rereadVisitRecord, type HydatDaily, type Spot, type WeatherSource } from "@app/data/spots";

/** A star pressed: that rating, or none when it is the rating already (press again to clear). */
export const nextRating = (current: number | null, pressed: number): number | null => (current === pressed ? null : pressed);

export interface AddVisitOptions {
  source: WaterSource;
  weather?: WeatherSource;
  feed?: { index(): Promise<any> };
  history?: { hydat?: HydatDaily; online?: () => boolean };
  now?: () => number;
}

/** (T1317 review) A VISIT'S DAY WAS CHANGED: its record read again for the new day (`rereadVisitRecord`, @app/data/spots); `ok` false: nothing could be read, the old record kept. */
export async function rereadVisit(spot: Spot, id: string, visitedAt: number, opts: AddVisitOptions): Promise<{ spot: Spot; ok: boolean }> {
  return rereadVisitRecord(spot, id, { source: opts.source, weather: opts.weather, feed: opts.feed,
                                       ...(opts.history ? { history: opts.history } : {}), visitedAt, now: (opts.now ?? Date.now)() });
}
