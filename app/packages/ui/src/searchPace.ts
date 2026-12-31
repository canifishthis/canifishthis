/**
 * WHEN SEARCH'S LIST IS MADE READY AHEAD, everything else goes first. The work is seconds on a slow phone: it takes only the moments in
 * which the app's thread has nothing else to do (the map still reads its colours then), and rests while anyone holds it (`restSearch`: a
 * water is being opened). Once a reader waits for the list itself (`searchWanted`), it waits for nothing.
 */
const holds = new Set<object>();
const wanted = new WeakSet<object>();
const waiting = new Set<() => void>();
const goOn = (): void => { const all = [...waiting]; waiting.clear(); for (const f of all) f(); };

/** Something the reader waits for is being read: the list rests until the function given back is called. */
export function restSearch(): () => void {
  const mine = {};
  holds.add(mine);
  return () => { if (holds.delete(mine) && !holds.size) goOn(); };
}
/** Someone waits for `source`'s list. */
export function searchWanted(source: object): void {
  wanted.add(source);
  goOn();
}
/** Until the last hold is let go or the list is wanted (false); `idle`: or until the thread has nothing else to do (true). */
const wait = (idle: boolean): Promise<boolean> => new Promise((f) => {
  const go = () => { f(false); };
  waiting.add(go);
  if (idle) requestIdleCallback(() => { waiting.delete(go); f(true); });
});
/** What the making of `source`'s list awaits between its reads and slices. */
export const mayGoOn = (source: object) => async (): Promise<void> => {
  while (!wanted.has(source)) {
    if (holds.size) { await wait(false); continue; }
    if ((typeof requestIdleCallback !== "function" || await wait(true)) && !holds.size) return;
  }
};
