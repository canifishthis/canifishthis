/**
 * (T2120, owner 2026-12-28 "Yes, fix it": ui-ios-swipe) THE MAP'S LEFT EDGE, KEPT FREE FOR THE BACK SWIPE. Laid over a map that begins at the window's left edge
 * (the caller asks: beside the words, or in a computer's pane, a swipe from the map's edge is no back swipe): on an
 * iPhone a drag from the very edge began the map's own pan first, which cancelled `EdgeBack`'s (T938). A press on this strip never
 * reaches the map, so the swipe has no rival; it takes no press itself. As wide as `MODAL_EDGE`, the map's margin, so no control lies
 * under it. `.native.tsx` draws it only where `EdgeBack` has a swipe (iOS: Android draws nothing); `.web.tsx` draws nothing.
 */
import type { ReactNode } from "react";

export declare function EdgeStrip(): ReactNode;
