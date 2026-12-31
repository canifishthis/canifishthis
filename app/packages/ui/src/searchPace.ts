/**
 * WHEN SEARCH'S LIST IS MADE READY AHEAD, a water being opened goes first: the work (seconds of it on a slow phone) rests while anyone
 * holds it (`restSearch`). Once a reader waits for the list itself (`searchWanted`), nothing stops it.
 */
const holds = new Set<object>();
const wanted = new WeakSet<object>();
let resting: (() => void)[] = [];
const goOn = (): void => { const all = resting; resting = []; for (const f of all) f(); };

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
/** What the making of `source`'s list awaits between its reads and slices. */
export const mayGoOn = (source: object) => async (): Promise<void> => {
  while (holds.size && !wanted.has(source)) await new Promise<void>((f) => { resting.push(f); });
};
