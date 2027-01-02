/**
 * (T1211, T2197) WHAT A MAP'S CARD HAS OPEN: its key or a list (`MapCard.tsx` draws them).
 */
import { useCallback, useEffect, useState } from "react";
import { useBackLayer } from "@app/ui";
import { useEscapeClosesFirst } from "../escapeCloses";
import { useHeldStep } from "../heldMap";

/** (T1211) a tap on the map: the open key closes (the map's tap still does what it does) */
const mapTapped = new Set<() => void>();
export function noteMapTap(): void { for (const f of [...mapTapped]) f(); }

/**
 * The open state of what a map's card opens (its key, a list): a second press closes it, as do the one back (Android's, the browser's: `useBackLayer`, app/BACK.md),
 * Escape (T2211) and a tap on the map. It starts closed, on every window.
 */
export function useMapKey(): { open: boolean; toggle: () => void } {
  const held = useHeldStep() !== null;   // (T1386) a held map has no key
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useBackLayer(open, close);
  useEscapeClosesFirst(open && !held, close);
  useEffect(() => {
    if (!open) return;
    mapTapped.add(close);
    return () => { mapTapped.delete(close); };
  }, [open, close]);
  return { open: open && !held, toggle: () => setOpen(!open) };
}
