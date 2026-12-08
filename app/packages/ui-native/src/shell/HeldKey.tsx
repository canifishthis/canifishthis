/**
 * (T566, T1303 B) THE KEY UNDER THE MAP (`@app/ui` `HeldLookStore`): the newest key, shown at once (owner 2026-12-07 "B: key
 * moves at once"); the wait is the pressed button's busy, told by the map's own word.
 */
import type { ReactNode } from "react";
import { useHeldLook, type HeldLookStore } from "@app/ui";

export function HeldKey<T>({ store, children }: { store: HeldLookStore<T>; children: (shown: T) => ReactNode }) {
  const { shown } = useHeldLook(store);
  return <>{children(shown)}</>;
}
