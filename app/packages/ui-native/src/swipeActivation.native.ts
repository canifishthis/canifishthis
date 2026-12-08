import { GestureStateManager, type PanGestureConfig } from "react-native-gesture-handler";

/**
 * (T300) ON A PHONE THE SHIELD MUST KEEP THE SWIPE FROM ACTIVATING, not only from moving. A recogniser that goes active
 * takes the touch: the native root view then cancels the map under the finger, so a sideways drag on a gauge pane's map
 * stopped dead 15 px in and a pinch lost its second finger — the "glitchy" pan. The shield only set a flag (`held`), too
 * late: the pan was already active. So on a device the pan is activated by hand, and a press that began on a shielded
 * thing fails it instead (the web twin leaves the pan as it is: the browser's map keeps the pointer; `touch-action` is its
 * half).
 *
 * (T1427) ONLY WHILE A SHIELDED THING IS UNDER THE DETECTOR (`shielded`). By hand, the pan goes active a JS round trip after
 * the finger passed 15 px: meanwhile the page's vertical ScrollView (Android: past its 8 dp slop; iOS: its own pan) could take
 * the drag, and a sideways swipe on the Rules page did nothing (staging report 2026-12-05). With no shield there is nothing
 * to fail it for, so the recogniser's own offsets (`activeOffsetX`, `failOffsetY`, ViewSwipe) activate it natively.
 */
export function activateByHand(held: () => boolean, shielded: boolean): Partial<PanGestureConfig> {
  if (!shielded) return {};
  let sx = 0, sy = 0;
  // (T250) RNGH 3: the touch callbacks get no state manager; the global one acts on the gesture by its handler tag
  return {
    manualActivation: true,
    onTouchesDown: (e) => { const t = e.allTouches[0]; sx = t?.absoluteX ?? 0; sy = t?.absoluteY ?? 0; },
    onTouchesMove: (e) => {
      const t = e.allTouches[0];
      if (!t) return;
      if (held() || e.numberOfTouches > 1 || Math.abs(t.absoluteY - sy) > 12) { GestureStateManager.fail(e.handlerTag); return; }
      if (Math.abs(t.absoluteX - sx) > 15) GestureStateManager.activate(e.handlerTag);
    },
  };
}
