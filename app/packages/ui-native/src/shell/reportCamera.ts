import type { Camera } from "@app/map";
import { HOME } from "./useMapColouring";

/**
 * (T1707, bug r2-web-11) The camera a report lists: the water's own map while it is in front, else the browse map's. A browse map
 * that was never on screen (a water opened by link or search) still holds its start value `HOME`, a place the reader never saw: none.
 */
export function reportCamera(water: Camera | null, browse: Camera, browsing: boolean): Camera | null {
  return water ?? (browse === HOME && !browsing ? null : browse);
}
