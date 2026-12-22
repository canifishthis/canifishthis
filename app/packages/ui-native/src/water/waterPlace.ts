/**
 * (T1483, owner 2026-12-10 "the top name bar should have the location too") THE PART'S PLACE FOR THE TOP BAR. The Map tab's
 * name is in the frame's top bar (`WaterTitle`), a sibling of the map view that knows the part; the view publishes the place
 * while it is mounted and the bar reads it. One value, no component state to lift through the route.
 */
import { createContext, useEffect, useRef, useSyncExternalStore } from "react";
import { prerenderPlace } from "@app/ui";

/** (T1630) false in the card pane beside a water's map: the map's place is the Map view's line, never the card's */
export const WaterPlaceShownContext = createContext(true);

/**
 * (0.12.1) EACH PUBLISHER OWNS ITS ENTRY. Two water views can be mounted at once (the stack: a river over a lake, then back), and one can
 * unmount after another mounted. A single global value let the older view's cleanup clear the newer one's place. Now every publisher holds its
 * own entry in mount order: the most recently mounted publisher's value is the place, and an unmount removes only its own entry.
 */
type Entry = { value: string | null };
const entries: Entry[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const current = (): string | null => (entries.length ? entries[entries.length - 1]!.value : null);

export function useWaterPlace(): string | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, current, () => prerenderPlace()?.value ?? null);
}
/** publish a place while the caller is mounted: the newest mounted publisher wins; an unmount removes only its own entry */
export function usePublishWaterPlace(v: string | null): void {
  const mine = useRef<Entry | null>(null);
  // (T1140) a server render runs no effect: the place is kept for its next pass, which draws the bar above with it
  const served = prerenderPlace();
  if (served) served.value = v;
  useEffect(() => {
    const e: Entry = { value: v };
    mine.current = e;
    entries.push(e);
    emit();
    return () => {
      const at = entries.indexOf(e);
      if (at >= 0) entries.splice(at, 1);
      mine.current = null;
      emit();
    };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- mount order is the entry's order; a changed value updates it below
  useEffect(() => {
    const e = mine.current;
    if (e && e.value !== v) { e.value = v; emit(); }
  }, [v]);
}
