/** (T1584) Nothing on the web: the browser's map keeps no Mapbox cache (the phone twin clears it, mapCache.native.ts). */
export async function clearMapCacheOnce(_failed: (e: unknown) => void): Promise<boolean> { return false; }
