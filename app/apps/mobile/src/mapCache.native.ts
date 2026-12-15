/**
 * (T1584) Mapbox's map cache on a phone, cleared once (`@app/map/map-cache`), marked in a small file the app keeps
 * (`@app/data` `openMapCacheStore`). The web twin does nothing.
 */
import { clearMapCacheOnce as clearOnce } from "@app/map/map-cache";
import { openMapCacheStore } from "@app/data/spots";

export function clearMapCacheOnce(failed: (e: unknown) => void): Promise<boolean> {
  return clearOnce(openMapCacheStore(), failed);
}
