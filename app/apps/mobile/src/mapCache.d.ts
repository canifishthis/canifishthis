/**
 * (T1584) Mapbox's map cache on a phone, cleared ONCE (`mapCache.native.ts`, through `@app/map/map-cache`);
 * `mapCache.web.ts` does nothing (the web has no Mapbox cache). Bundlers pick by platform extension; TypeScript does
 * not, so both are checked against this one signature. `failed`: a failed clear or mark, after it is logged.
 * Resolves true when it failed (reported only, owner 2026-12-15: no toast; the next launch tries again).
 */
export declare function clearMapCacheOnce(failed: (e: unknown) => void): Promise<boolean>;
