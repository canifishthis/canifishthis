/**
 * (T1484) THE ROOM A MARK'S LABEL KEEPS: inside the map, and clear of the scale bar. A water's mouth tag ("Flows into Sumas River") hangs
 * over its ring, and the mouth is often at the map's top-left corner, where the scale stands: the tag ran over the scale and off the top.
 * One function for the web (`web/markers.ts`) and the phone (`native/useMarkAnchors.ts`); the numbers are the scale's own (`scaleAt`,
 * `scaleFoot`), so the two never drift. (T2107, ui-g-map 7) And clear of the app's own buttons at the map's right (`rail`): on a small phone
 * Layers stood on the name of the place where a part ends.
 */
import { scaleAt, scaleFoot } from "./chrome";
import { GEOMETRY } from "./geometry";
import type { LabelRoom, MapRect } from "./point-marks";

/** `fontScale`: the phone's text size (the scale's label grows with it); the web's is 1. `labelWidth`: the scale's box, when wider than its ruler. */
export function labelRoom(height: number, insetTop: number, cornerHeight: number | undefined, fontScale = 1, labelWidth = 0, rail?: MapRect | null): LabelRoom {
  const at = scaleAt(insetTop, cornerHeight);
  return { height, avoid: [{ left: at.left, top: at.top, right: at.left + Math.max(GEOMETRY.scaleMax, labelWidth) + 4,
                            bottom: scaleFoot(insetTop, cornerHeight, fontScale) + 4 }, ...(rail ? [rail] : [])] };
}
