/**
 * THE PHONE MAP'S FAILURES AND ITS PLATFORM FLAGS, each said once (`PhoneMap.tsx`).
 *
 *   report            every failure of the map goes to the caller's `onError` — except (T445) a call that outlived its
 *                     view (the map left, or a style load made the atlas source anew), which is not a failure
 *                     (`goneView.ts`). Any other, a live view's included, is reported.
 *   style assets      (T418) a sprite, glyph range or source that would not load is reported once, not only logged
 *                     (`styleAssets.ts`, over Mapbox's load errors, `mapbox/log.ts`).
 *   reduced motion    (T243) the camera's own glides jump while the OS asks for reduced motion (`../motion.ts`).
 */
import { useCallback, useEffect, useRef } from "react";
import { AccessibilityInfo } from "react-native";
import { setReducedMotion } from "../motion";
import { GoneViews } from "./goneView";
import { mapboxLog } from "./mapbox/log";
import { watchStyleAssets } from "./styleAssets";
import type { Live } from "./live";

/** (T243) The OS's reduced-motion setting, kept current in `../motion.ts`. */
export function useReducedMotion(): void {
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (live) setReducedMotion(v); }, () => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v: boolean) => setReducedMotion(v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
}

/** The map's one report, and the views it let go (`GoneViews`: the atlas handle's tags are added as it attaches). */
export function useMapReport(live: Live): { report: (e: unknown) => void; gone: GoneViews } {
  const gone = useRef(new GoneViews());
  useEffect(() => { gone.current.mount(); return () => gone.current.unmount(); }, []);
  const report = useCallback((e: unknown) => {
    if (gone.current.stale(e)) return;
    live.cb.current.onError?.(e instanceof Error ? e : new Error(String(e)));
  }, [live]);
  // (T418) a sprite, glyph range or source that would not load is reported once, not only logged
  useEffect(() => { watchStyleAssets(mapboxLog); }, []);
  return { report, gone: gone.current };
}
