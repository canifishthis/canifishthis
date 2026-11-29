/**
 * (T1214) A ZOOM ASKED OF THE MAP FROM OUTSIDE IT: the rail's + / − (`@app/ui-native` MapRail, under the "Zoom buttons"
 * switch) cannot reach the map's camera, so they ask here, saying where on the window they were pressed. Only ONE map
 * answers: of the maps whose box holds that point, the one in the highest layer (`map-layer.ts`: a water's page is over
 * the browse map), and among equals the newest-mounted. A held pane is laid out beside the screen, so its box is nowhere
 * near the press.
 */
import { reportFailure } from "@app/core";

type Dir = 1 | -1;
export interface WindowRect { x: number; y: number; w: number; h: number }
export interface ZoomTarget {
  /** the map's box in window coordinates (null: not measurable now) */
  rect(): Promise<WindowRect | null>;
  zoom(dir: Dir): void;
  /** `MapLayerContext` at this map: higher is in front (default 0) */
  layer?: number;
}
const targets: ZoomTarget[] = [];

/** A map is a target for as long as it is mounted; returns the way to stop. */
export function onMapZoomRequest(t: ZoomTarget): () => void {
  targets.push(t);
  return () => { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); };
}

/** A map that does not say where it is within this long is not under the press, and the miss is reported. */
export const RECT_WAIT_MS = 500;

async function boxOf(t: ZoomTarget): Promise<WindowRect | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`a map did not say where it is within ${RECT_WAIT_MS} ms`)), RECT_WAIT_MS); });
    return await Promise.race([t.rect(), late]);
  } catch (e) { reportFailure(e); return null; }
  finally { clearTimeout(timer); }
}

/** One level in or out on the map under `at` (a window point). No map there is reported, never passed over. */
export async function requestMapZoom(dir: Dir, at: { x: number; y: number }): Promise<void> {
  const front = targets.map((t, i) => ({ t, i })).sort((a, b) => ((b.t.layer ?? 0) - (a.t.layer ?? 0)) || b.i - a.i);
  for (const { t } of front) {
    const r = await boxOf(t);
    if (r && at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h) { t.zoom(dir); return; }
  }
  reportFailure(new Error("the zoom buttons found no map under them"));
}
