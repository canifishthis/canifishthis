/**
 * (T1415) THE ONE PROBE REQUEST, per platform: the HTTP status of `url`, or no status (`undefined`) with why (a timeout,
 * the network). Never throws. Web (`imageryStatus.web.ts`): `fetch`, `no-store`. Phone (`imageryStatus.native.ts`): the
 * native `ImageryProbe` module, which adds the build's Mapbox token to a Mapbox URL itself (the JS holds none).
 */
export declare function imageryStatus(url: string, timeoutMs: number): Promise<{ status: number | undefined; why: string }>;
