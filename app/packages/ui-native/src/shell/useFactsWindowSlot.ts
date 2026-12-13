/**
 * (T1506: `shell/factsWindow.ts`) A CARD'S MAP SLOT THAT IS A WINDOW: puts its ask (`FactsWindowSpec` without the place)
 * in the store once it is laid out, with its top edge in the window, and takes it away when it unmounts. `ask` null (no store, no
 * lake box yet, the wide split): nothing is asked and the card draws its own map as before. Returns the slot's ref and `onLayout`.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";
import { openProbe } from "@app/data";
import type { FactsWindowSpec, FactsWindowStore } from "./factsWindow";

export type FactsWindowAsk = Omit<FactsWindowSpec, "windowY" | "height">;

export function useFactsWindowSlot(store: FactsWindowStore | null, ask: FactsWindowAsk | null, height: number):
    { ref: RefObject<ComponentRef<typeof View> | null>; onLayout: () => void; on: boolean } {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [y, setY] = useState<number | null>(null);
  const onLayout = useCallback(() => { ref.current?.measureInWindow((_x, wy) => setY(Math.round(wy))); }, []);
  const on = !!store && !!ask;
  useLayoutEffect(() => (store && on ? store.claim() : undefined), [store, on]);
  useEffect(() => {
    if (!store || !ask || y === null) return;
    if (openProbe.on()) openProbe.stamp("window ask");   // test bed only (the open probe)
    store.set({ ...ask, windowY: y, height });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ask` is its parts: a new object each render is no new ask
  }, [store, on, ask?.key, ask?.box, ask?.maxZoom, ask?.room, ask?.info, y, height]);
  useEffect(() => () => { store?.set(null); }, [store]);
  return { ref, onLayout, on };
}
