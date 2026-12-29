/**
 * (T2120, owner 2026-12-28 "Yes, fix it": ui-find-10) WHERE THE READER LEFT THE MAP, kept on this device only: a fresh start opens the browse
 * map there and not on Chilliwack. The reader's own location and a link still come first (`Shell` `lastCamera` is only the map's
 * start value). Kept as the address keeps a spot (`mapSpot`), a moment after the map comes to rest, so a pan writes one small file;
 * and at once when the app leaves the front, or a reader who closes it inside that moment loses the place.
 */
import { reportFailure } from "@app/core";
import { parseMapSpot, withSpot, type MapSpot } from "./mapSpot";
import { onAppInactive } from "./today";

interface TextStore { read(): string | null; write(text: string): void }
/** How long the map rests before its place is written. */
export const LAST_PLACE_REST_MS = 1000;

export function createLastPlace(store: TextStore): { read(): MapSpot | null; keep(at: MapSpot): void } {
  let due: ReturnType<typeof setTimeout> | null = null, last: MapSpot | null = null;
  const write = () => {
    if (due) clearTimeout(due);
    due = null;
    const at = last;
    last = null;
    if (at) try { store.write(withSpot("", at)); } catch (e) { reportFailure(e); }
  };
  onAppInactive(write);   // for the app's life: one is made, at the start
  return {
    read: () => {
      try { return parseMapSpot(store.read() ?? ""); }
      catch (e) { reportFailure(e); return null; }   // a damaged file: said, and the map opens as on a first start
    },
    keep: (at) => {
      if (due) clearTimeout(due);
      last = at;
      due = setTimeout(write, LAST_PLACE_REST_MS);
    },
  };
}
