/**
 * (T1820, owner 2026-12-22: "it should be dismissable (then it is permanent notification in bell until fixed. other things like this should
 * do that too)") WHAT IS MISSING FROM THE MAP, SAID UNTIL IT IS BACK: a line over the map that can be closed. A closed line is kept in the
 * bell until the thing it says is fixed; the next time it breaks, the line is over the map again.
 *
 * Kept outside the screens (as `useNetBannerClosed`), so a tab change brings no closed line back. Not kept on the device: the next start
 * of the app says it once more. The browser's bar has no bell (T909): there a closed line is gone until the fault ends and comes again.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

export type StandingId = "dfo" | "gear" | "runs";
export interface StandingNotice { readonly id: StandingId; readonly text: string }
/** What a screen knows of one fault now: its line; `null`: fixed; `undefined`: this screen cannot tell (another tab, still loading). */
export interface StandingState { readonly id: StandingId; readonly text: string | null | undefined }
export interface StandingNotices { readonly map: readonly StandingNotice[]; readonly bell: readonly StandingNotice[]; readonly close: (id: StandingId) => void }

let closed: readonly StandingNotice[] = [];
const listeners = new Set<() => void>();
const setClosed = (next: readonly StandingNotice[]) => { closed = next; listeners.forEach((l) => l()); };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** test hook: forget every close */
export const resetStandingNotices = (): void => setClosed([]);

export function useStandingNotices(states: readonly StandingState[]): StandingNotices {
  const kept = useSyncExternalStore(listen, () => closed, () => closed);
  const key = JSON.stringify(states.map((s) => [s.id, s.text === undefined ? 0 : s.text]));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the states' identity is what they say
  const now = useMemo(() => states, [key]);
  useEffect(() => {
    const next = closed.flatMap((c) => {
      const s = now.find((x) => x.id === c.id);
      return !s || s.text === undefined || s.text === c.text ? [c] : s.text === null ? [] : [{ id: c.id, text: s.text }];   // its newest words
    });
    if (next.length !== closed.length || next.some((c, i) => c !== closed[i])) setClosed(next);
  }, [now]);
  const close = useCallback((id: StandingId) => {
    const s = now.find((x) => x.id === id);
    if (s?.text && !closed.some((c) => c.id === id)) setClosed([...closed, { id, text: s.text }]);
  }, [now]);
  return useMemo(() => ({
    map: now.flatMap((s) => (s.text && !kept.some((c) => c.id === s.id) ? [{ id: s.id, text: s.text }] : [])), bell: kept, close,
  }), [now, kept, close]);
}
