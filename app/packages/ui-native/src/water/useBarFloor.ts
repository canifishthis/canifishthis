import { useRef } from "react";
import type { LayoutChangeEvent } from "react-native";

/**
 * (T731, owner 2026-11-16) THE MAP'S BAR KEEPS ITS HEIGHT ACROSS A STEP INTO ANOTHER WATER. The bar's height follows what
 * the part has: a one-part water has no "Show all N parts" row and may hold no exit line, so a step from the Chilliwack
 * into the Vedder made the bar 122 px shorter and the map above it grew by that much. `key` is the water drawn (null
 * while the next is read); when it changes the bar is floored at the height it last measured, so nothing under the map
 * moves while stepping. A water opened fresh has no floor (no empty row on a one-part water that was not stepped to).
 * (T875) A one-part water now holds the parts row's place itself, every water the exit's, and the bar's content stands on
 * its foot, so the room a floor adds (a step taken with the parts list open) goes above the content: the steps stay.
 * (T1061) THE FLOOR IS ONLY FOR A BAR OF THE SAME SHAPE. `shape` names what decides the bar's rows (a river has the ▼ / ▲
 * steps row, a lake has none): a step from a river into a lake (Blind Slough -> Hayward Lake by "Flows into") floored the
 * lake's bar at the river's, 186 px of blank band under the map. A different shape keeps no floor; re-opening the Map
 * tab (a fresh hook) cleared it, which is why it looked like a stale measure.
 */
export function useBarFloor(key: string | null, shape = ""): { minHeight: number | undefined; onLayout: (e: LayoutChangeEvent) => void } {
  const s = useRef<{ key: string | null; shape: string; last: number; floor: number | undefined }>({ key: null, shape: "", last: 0, floor: undefined });
  if (key !== null && key !== s.current.key) {
    if (s.current.key !== null) s.current.floor = s.current.last > 0 && s.current.shape === shape ? s.current.last : undefined;
    s.current.key = key;
    s.current.shape = shape;
  }
  return { minHeight: s.current.floor, onLayout: (e) => { s.current.last = e.nativeEvent.layout.height; } };
}
