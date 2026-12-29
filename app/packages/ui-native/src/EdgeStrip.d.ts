/**
 * (T2107, owner 2026-12-28 "Yes, fix it": ui-ios-swipe) THE MAP'S LEFT EDGE, KEPT FREE FOR THE BACK SWIPE. Laid over a full-width map: on an
 * iPhone a drag from the very edge began the map's own pan first, which cancelled `EdgeBack`'s (T938). A press on this strip never
 * reaches the map, so the swipe has no rival; it takes no press itself. As wide as `MODAL_EDGE`, the map's margin, so no control lies
 * under it. `.native.tsx` draws it only where `EdgeBack` has a swipe (iOS: Android draws nothing); `.web.tsx` draws nothing.
 */
import type { ReactNode } from "react";

export declare function EdgeStrip(): ReactNode;
