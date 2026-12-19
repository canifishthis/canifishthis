/**
 * (T508, T1629) WHY A FULL RENDER IS NOT YET "DRAWN WHOLE" (`MapProps.onDrawn`), null when it is. Pure, so it is tested without a map.
 * (T1629, device run 3: x on a river showed the Facts look after the cover lifted) a style handed to the binding that has not yet had its
 * full frame (`looks.waiting()`) is not whole: a full frame of the OLD style, arriving with the camera at rest at the new fit, was counted
 * as the restored map. Said as "look".
 */
export function notWholeBecause(s: {
  styled: boolean; rendered: boolean;
  /** sections were handed to light and the lit text written into the style at this generation was not that */
  unlit: boolean;
  /** a fit was sent and the camera is not at rest at it */
  moving: boolean;
  /** the caller's look (a new style) is still waiting for its load or its full frame */
  lookWaiting: boolean;
  labelsHeld: boolean;
}): "unstyled" | "unlit" | "moving" | "look" | "labels" | null {
  return !s.styled || !s.rendered ? "unstyled"
    : s.unlit ? "unlit"
    : s.moving ? "moving"
    : s.lookWaiting ? "look"
    // (T876) the labels wait while the zoom moves: not whole until they are back (the next full frame after it says so)
    : s.labelsHeld ? "labels" : null;
}
