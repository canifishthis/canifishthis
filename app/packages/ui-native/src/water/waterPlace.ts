/**
 * (T1483, owner 2026-12-10 "the top name bar should have the location too") THE PART'S PLACE FOR THE TOP BAR. The Map tab's
 * name is in the frame's top bar (`WaterTitle`), a sibling of the map view that knows the part; the view publishes the place
 * while it is mounted and the bar reads it. One value, no component state to lift through the route.
 */
import { useEffect, useSyncExternalStore } from "react";

let place: string | null = null;
const subs = new Set<() => void>();

export function setWaterPlace(v: string | null): void {
  if (place === v) return;
  place = v;
  subs.forEach((f) => f());
}
export function useWaterPlace(): string | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => place, () => null);
}
/** publish a place while the caller is mounted */
export function usePublishWaterPlace(v: string | null): void {
  useEffect(() => { setWaterPlace(v); return () => setWaterPlace(null); }, [v]);
}
