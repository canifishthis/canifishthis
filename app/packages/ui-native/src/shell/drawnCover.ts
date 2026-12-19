/**
 * (T1629, Mac device run 2026-12-18: Facts > Map showed "a zoomed-in camera, launch icons then the regs fill") A MAP COVERED UNTIL ITS
 * FIRST WHOLE DRAW. On a phone a new map's surface is see-through until it draws its first frame, so whatever map stands under the card
 * (the kept browse map, still at the Facts camera and look) shows through it. The view draws `FactsWindowCover` over its map from its
 * mount until the map says it is drawn whole once (`MapProps.onDrawn`, handed by `drawn` once `armed`: the map has its part and its fit).
 * Later draws (a step's glide) are never covered. A first draw that does not come within `DRAWN_COVER_WAIT_MS` lifts the cover and is
 * reported (`mapError`, W46): never a cover that stays.
 */
import { useCallback, useEffect, useState } from "react";
import { mapError } from "@app/ui";

/** how long a covered map waits for its first whole draw before it is shown as it is (reported) */
export const DRAWN_COVER_WAIT_MS = 4000;

export function useDrawnCover(on: boolean, armed: boolean, what: string): { covered: boolean; drawn: (() => void) | undefined } {
  const [done, setDone] = useState(!on);
  const covered = on && !done;
  const drawn = useCallback(() => setDone(true), []);
  // the wait counts from when the map was handed what to draw (a slow read of the water shows its own loading words under the cover)
  const waiting = covered && armed;
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => {
      mapError(new Error(`T1629: the ${what} did not draw in ${DRAWN_COVER_WAIT_MS} ms; shown uncovered`));
      setDone(true);
    }, DRAWN_COVER_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting, what]);
  return { covered, drawn: covered && armed ? drawn : undefined };
}
