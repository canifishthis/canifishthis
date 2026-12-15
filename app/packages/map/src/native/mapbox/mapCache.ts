/**
 * (T1584) MAPBOX'S MAP CACHE, CLEARED ONCE. Until T1584 Mapbox kept a copy of the app's own tiles (the atlas and the
 * basemap, served from the phone's loopback) in its map cache, `files/.mapbox/map_data`: 18-21 MB of a ~57 MB cache
 * (T1576), under a url whose port changes each launch, so never read again. The phone's style now marks those sources
 * `volatile` (`../style.ts`), and the copies already there are dropped here, at the first launch of a build that has
 * this, through the Maps SDK's own `clearData`. That clears the map cache only: the satellite areas a reader saved are
 * tile regions in `files/.mapbox/tile_store`, which it leaves (Mapbox: "does not affect persistent map data like
 * offline style packages"; n1_pixel_b 2026-12-15, testbed `t1584-proof`: tile_store 149.9 MB before and after a clear
 * with an area kept, and the area's offline picture the same pixel for pixel before and after it).
 *
 * Once: `mark` (a small file the app keeps, `@app/data` `openMapCacheStore`) names the clear that ran. A failed clear
 * or a failed mark is logged and handed to `failed` (reported), and nothing is marked: the next launch tries again.
 * Owner 2026-12-15: "report only no toast but make sure the app will try again behind the scenes". Resolves true
 * when it failed.
 * A phone's only (`@app/map/map-cache`, imported from `native` files alone).
 */
import { clearData } from "@rnmapbox/maps";

/** What the mark holds once this clear has run; a later clear (a new cause) names itself here. */
export const MAP_CACHE_CLEARED = "T1584";

export async function clearMapCacheOnce(mark: { read(): string | null; write(text: string): void },
                                        failed: (e: unknown) => void, clear: () => Promise<void> = clearData): Promise<boolean> {
  const fail = (what: string, e: unknown) => {
    const err = new Error(`map cache (T1584): ${what}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    console.warn(`[map cache] ${err.message}`);
    failed(err);
    return true;
  };
  if (mark.read()?.trim() === MAP_CACHE_CLEARED) return false;
  try { await clear(); } catch (e) { return fail("clearing it failed (tried again at the next launch)", e); }
  try { mark.write(MAP_CACHE_CLEARED); } catch (e) { return fail("cleared, but the mark could not be written (cleared again at the next launch)", e); }
  console.info("[map cache] cleared once (T1584): the app's own tiles are no longer kept by Mapbox");
  return false;
}
