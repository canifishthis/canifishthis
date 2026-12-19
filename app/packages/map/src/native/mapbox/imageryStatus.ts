/**
 * (T1415) ONE MAPBOX SATELLITE TILE, ASKED WITH THE BUILD'S TOKEN: the satellite probe's request on a phone. The local Expo
 * module `ImageryProbe` (`apps/mobile/modules/imagery-probe`) adds the token the native project holds (T1155: Android's
 * `mapbox_access_token` string, iOS's `MBXAccessToken`) to an `https://api.mapbox.com/` URL and answers the HTTP status
 * ALONE: the token never reaches the JavaScript, and no message here or there holds it or the URL it was added to.
 * Its contract, typed here and nowhere else:
 *   status(url, timeoutMs)   the status of one GET of `url` (no cache), or 0 when nothing answered (the network, a timeout);
 *                            REJECTS (code ERR_IMAGERY_PROBE_TOKEN) when the build holds no token, or the URL is not Mapbox's.
 * A phone's only (`@app/map/imagery-status`, imported from `native` files alone).
 */
import { requireNativeModule } from "expo";

interface ImageryProbeModule {
  status(url: string, timeoutMs: number): Promise<number>;
}

let native: ImageryProbeModule | null = null;
const probe = (): ImageryProbeModule => (native ??= requireNativeModule<ImageryProbeModule>("ImageryProbe"));

/**
 * The tile's status, or no status with why. A rejection (no token in the build, or the module missing from an old build)
 * is said as a 401, a refusal: the satellite cannot be drawn without a token either, so the sheet says "not available",
 * and the reason is logged by name (W46: said, never silent).
 */
export async function imageryTileStatus(url: string, timeoutMs: number,
                                        module: () => ImageryProbeModule = probe): Promise<{ status: number | undefined; why: string }> {
  // (review) one deadline over the whole request: the native connect and read timeouts each take `timeoutMs`, and a DNS lookup
  // neither, so a hung request would hold the probe (`useImageryReach` asks one at a time) past it
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<number>((res) => { timer = setTimeout(() => res(0), timeoutMs + 500); });
  try {
    const status = await Promise.race([module().status(url, timeoutMs), late]);
    return status === 0 ? { status: undefined, why: `no answer in ${timeoutMs} ms or no network` } : { status, why: `HTTP ${status}` };
  } catch (e) {
    const why = `the native probe refused: ${e instanceof Error ? e.message : String(e)}`;
    console.error(`[imagery] ${why}`);
    return { status: 401, why };
  } finally {
    clearTimeout(timer);
  }
}
