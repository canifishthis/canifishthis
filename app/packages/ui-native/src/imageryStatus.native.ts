/**
 * (T1415) The probe's one request on a phone: the native `ImageryProbe` module (`@app/map/imagery-status`), which asks the
 * Mapbox tile with the build's own token (the JS holds none: T1155) and answers its HTTP status alone. Typed by
 * `imageryStatus.d.ts`; the web's twin is `imageryStatus.web.ts`.
 */
import { imageryTileStatus } from "@app/map/imagery-status";

export async function imageryStatus(url: string, timeoutMs: number): Promise<{ status: number | undefined; why: string }> {
  return imageryTileStatus(url, timeoutMs);
}
