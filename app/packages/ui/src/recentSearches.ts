/**
 * (T247) RECENT SEARCHES, as a hook: the list kept on this device (`@app/data` `openRecentSearchStore`), the way to put one
 * at the front (a search the reader picked a result from) and the way to clear them. The rules are core's
 * (`parseRecents`, `pushRecent`); a store that cannot be read or written is a list that does not persist, never an error.
 * Absent store (a test, a screen alone): an in-memory list for the session.
 */
import { useCallback, useState } from "react";
import { parseRecents, pushRecent, serializeRecents } from "@app/core";

export interface RecentStore { read(): string | null; write(text: string): void }

export interface Recents { readonly list: readonly string[]; push(q: string): void; clear(): void }

/** The list as it is stored now; null: no store, or one that cannot be read (this run's own list stands). */
function stored(store: RecentStore | null | undefined): readonly string[] | null {
  try { return store ? parseRecents(store.read()) : null; } catch { return null; }
}

export function useRecentSearches(store: RecentStore | null | undefined): Recents {
  const [list, setList] = useState<readonly string[]>(() => stored(store) ?? []);
  const keep = useCallback((next: readonly string[]) => {
    setList(next);
    try { store?.write(serializeRecents(next)); } catch { /* a refused write: the list lives for this run */ }
  }, [store]);
  // (T1703) onto the list as it is stored NOW: another tab of the site may have added to it since this one read it
  const push = useCallback((q: string) => keep(pushRecent(stored(store) ?? list, q)), [list, keep, store]);
  const clear = useCallback(() => keep([]), [keep]);
  return { list, push, clear };
}
