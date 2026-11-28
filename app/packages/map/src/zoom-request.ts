/**
 * (T1214) A ZOOM ASKED OF THE MAP FROM OUTSIDE IT: the rail's + / − (`@app/ui-native` MapRail, under the "Zoom buttons"
 * switch) cannot reach the map's camera, so they ask here, saying where on the window they were pressed. Only ONE map
 * answers: the newest-mounted map whose box holds that point. A held pane is laid out beside the screen (its box is nowhere
 * near the press) and the browse map kept under a water's page was mounted before the water's own map, so neither moves.
 */
import { reportFailure } from "@app/core";

type Dir = 1 | -1;
export interface WindowRect { x: number; y: number; w: number; h: number }
export interface ZoomTarget {
  /** the map's box in window coordinates (null: not measurable now) */
  rect(): Promise<WindowRect | null>;
  zoom(dir: Dir): void;
}
const targets: ZoomTarget[] = [];

/** A map is a target for as long as it is mounted; returns the way to stop. */
export function onMapZoomRequest(t: ZoomTarget): () => void {
  targets.push(t);
  return () => { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); };
}

/** One level in or out on the map under `at` (a window point). No map there is reported, never passed over. */
export async function requestMapZoom(dir: Dir, at: { x: number; y: number }): Promise<void> {
  for (let i = targets.length - 1; i >= 0; i--) {
    let r: WindowRect | null = null;
    try { r = await targets[i]!.rect(); } catch (e) { reportFailure(e); }
    if (r && at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h) { targets[i]!.zoom(dir); return; }
  }
  reportFailure(new Error("the zoom buttons found no map under them"));
}
