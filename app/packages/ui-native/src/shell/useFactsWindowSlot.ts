/**
 * (T1506: `shell/factsWindow.ts`) A CARD'S MAP SLOT THAT IS A WINDOW: puts its ask (`FactsWindowSpec` without the place)
 * in the store once it is laid out, with its top edge in the window, and takes it away when it unmounts. `ask` null (no store, no
 * lake box yet, the wide split, a held map): nothing is asked and the card draws its own map as before. Returns the slot's ref and `onLayout`.
 *
 * (T1629) `covered`: the slot is a window whose fit the browse map has not drawn yet. The slot draws its cover (`FactsWindowCover`) over it
 * until then, so the reader never sees the browse map at the old camera or in the old look. A fit that is not drawn within
 * `FACTS_WINDOW_WAIT_MS` gives the window up (W46: never a cover that stays) and is reported (`mapError`): the card draws its own map.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";
import { openProbe } from "@app/data";
import { mapError } from "@app/ui";
import { useHeldStep } from "../heldMap";
import { useFactsWindowRevealed, type FactsWindowSpec, type FactsWindowStore } from "./factsWindow";

/** (T1629) how long a window's slot waits, covered, for the browse map to draw its fit before the card draws its own map */
export const FACTS_WINDOW_WAIT_MS = 4000;

export type FactsWindowAsk = Omit<FactsWindowSpec, "windowY" | "height">;

export function useFactsWindowSlot(store: FactsWindowStore | null, askWanted: FactsWindowAsk | null, height: number, /** (T2217) the slot's height is not final yet (the lake's marks are being read): it is claimed and covered, and asks once it is */ wait = false):
    { ref: RefObject<ComponentRef<typeof View> | null>; onLayout: () => void; on: boolean; covered: boolean } {
  // (T1565) a held map (T1386: the paused card stands where the map would be) is never a window: the browse map's full card would
  // be cut by the Facts content over it. The card then draws its own small map, whose paused card is the compact one that fits it.
  const held = useHeldStep() !== null;
  // (T1629) the window given up: its fit was not drawn in time; the card's own map from then on (this mount)
  const [gaveUp, setGaveUp] = useState(false);
  const ask = held || gaveUp ? null : askWanted;
  const revealed = useFactsWindowRevealed();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [y, setY] = useState<number | null>(null);
  // (T1578) test bed only: when the slot is laid out and measured, so a slow first open says which step it waits on
  const onLayout = useCallback(() => {
    if (openProbe.on()) openProbe.stamp("slot layout");
    ref.current?.measureInWindow((_x, wy) => { if (openProbe.on()) openProbe.stamp("slot measured"); setY(Math.round(wy)); });
  }, []);
  const on = !!store && !!ask;
  useLayoutEffect(() => {
    if (!store || !on) return undefined;
    if (openProbe.on()) openProbe.stamp("slot claimed");
    return store.claim();
  }, [store, on]);
  useEffect(() => {
    if (!store || !ask || y === null || wait) return;
    if (openProbe.on()) openProbe.stamp("window ask");   // test bed only (the open probe)
    store.set({ ...ask, windowY: y, height });
    // (T1570) `look` is a new object each render: only its being there is part of the ask (a slot that gains or loses its look asks again)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ask` is its parts: a new object each render is no new ask
  }, [store, on, ask?.key, ask?.box, ask?.maxZoom, ask?.room, ask?.info, !!ask?.look, y, height, wait]);
  // the ask goes with the slot, or with its being a window (T1910: a lake's depth charts are looked at on the card's own map): the next
  // window is covered again until the browse map has drawn it
  useEffect(() => (on ? () => { store?.set(null); } : undefined), [store, on]);
  const covered = on && !revealed;
  useEffect(() => {
    if (!covered || wait) return undefined;   // the browse map's wait, for the fit it was sent
    const t = setTimeout(() => {
      if (openProbe.on()) openProbe.stamp("window gave up");
      // (W46) never silent: the give-up is reported, as a map failure is
      mapError(new Error(`T1629: the browse map did not draw the Facts window's fit in ${FACTS_WINDOW_WAIT_MS} ms; the card draws its own map`));
      store?.set(null); setGaveUp(true);
    }, FACTS_WINDOW_WAIT_MS);
    return () => clearTimeout(t);
  }, [covered, store, wait, height]);
  return { ref, onLayout, on, covered };
}
