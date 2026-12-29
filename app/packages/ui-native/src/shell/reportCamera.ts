import type { Camera } from "@app/map";

/**
 * (T1707, bug r2-web-11) The camera a report lists: the water's own map while it is in front, else the browse map's. A browse map
 * that was never on screen (a water opened by link or search) still holds its start value (Chilliwack, or (T2120) where the map was left), a place the reader never saw: none.
 */
export function reportCamera(water: Camera | null, browse: Camera, browsed: boolean, start: Camera): Camera | null {
  return water ?? (browse === start && !browsed ? null : browse);
}
