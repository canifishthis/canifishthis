/**
 * (T621, G15) THE ZOOM BUTTONS' STEP, for the phone's `zoomControls` (the web's are MapLibre's NavigationControl, which
 * steps one level and stops at the camera's limits). Pure, so it is tested in node.
 */
import { CAMERA_MAX_ZOOM, MIN_ZOOM } from "@app/core";

/** One level in or out of `zoom`, held inside the camera's own limits. */
export function zoomStep(zoom: number, dir: 1 | -1): number {
  return Math.min(CAMERA_MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 100) / 100 + dir));
}

/** How long a requested level stands as the base of the next press: the ease's own length, and a little over. */
export const ZOOM_EASE_MS = 250;
const PENDING_MS = ZOOM_EASE_MS + 150;

/**
 * (T1214 review) THE LEVEL ASKED FOR, NOT YET REACHED. A press steps from the last requested level while its ease is still
 * running, never from the camera's settled or half-way zoom: two quick presses are two levels. `reset` forgets it (the
 * camera settled, or a hand moved the map). Pure but for the clock it is handed.
 */
export function pendingZoom() {
  let last: { target: number; at: number } | null = null;
  return {
    next(current: number, dir: 1 | -1, now: number): number {
      const base = last && now - last.at < PENDING_MS ? last.target : current;
      const target = zoomStep(base, dir);
      last = { target, at: now };
      return target;
    },
    /** (T1681) a press's ease is still running: the zoom on screen is on its way to another */
    pending: (now: number): boolean => last !== null && now - last.at < PENDING_MS,
    reset(): void { last = null; },
  };
}
