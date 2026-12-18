/**
 * (T1506: `shell/factsWindow.ts`) A CARD'S MAP SLOT THAT IS A WINDOW: puts its ask (`FactsWindowSpec` without the place)
 * in the store once it is laid out, with its top edge in the window, and takes it away when it unmounts. `ask` null (no store, no
 * lake box yet, the wide split, a held map): nothing is asked and the card draws its own map as before. Returns the slot's ref and `onLayout`.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";
import { openProbe } from "@app/data";
import { useHeldStep } from "../heldMap";
import type { FactsWindowSpec, FactsWindowStore } from "./factsWindow";

export type FactsWindowAsk = Omit<FactsWindowSpec, "windowY" | "height">;

export function useFactsWindowSlot(store: FactsWindowStore | null, askWanted: FactsWindowAsk | null, height: number):
    { ref: RefObject<ComponentRef<typeof View> | null>; onLayout: () => void; on: boolean } {
  // (T1565) a held map (T1386: the paused card stands where the map would be) is never a window: the browse map's full card would
  // be cut by the Facts content over it. The card then draws its own small map, whose paused card is the compact one that fits it.
  const held = useHeldStep() !== null;
  const ask = held ? null : askWanted;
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
    const release = store.claim();
    return () => { if (openProbe.on()) openProbe.stamp("slot released"); release(); };   // test bed only (T1629)
  }, [store, on]);
  useEffect(() => {
    if (!store || !ask || y === null) return;
    if (openProbe.on()) openProbe.stamp("window ask");   // test bed only (the open probe)
    store.set({ ...ask, windowY: y, height });
    // (T1570) `look` is a new object each render: only its being there is part of the ask (a slot that gains or loses its look asks again)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ask` is its parts: a new object each render is no new ask
  }, [store, on, ask?.key, ask?.box, ask?.maxZoom, ask?.room, ask?.info, !!ask?.look, y, height]);
  useEffect(() => () => { store?.set(null); }, [store]);
  return { ref, onLayout, on };
}
