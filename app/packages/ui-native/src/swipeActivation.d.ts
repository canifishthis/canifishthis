import type { PanGestureConfig } from "react-native-gesture-handler";

/**
 * (T300) How the view swipe's pan goes active (T250: the part of its config that says so). A phone (`swipeActivation.native.ts`):
 * by hand while a shielded thing is mounted under the detector (`shielded`), so a press that began on one (`held`), a second
 * finger or a vertical move FAILS it before it takes the touch; (T1427) with none, natively on the recogniser's own offsets.
 * The web (`swipeActivation.web.ts`): the recogniser's own offsets, unchanged — the browser has no such cancel.
 */
export declare function activateByHand(held: () => boolean, shielded: boolean): Partial<PanGestureConfig>;
