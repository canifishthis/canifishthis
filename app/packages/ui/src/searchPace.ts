/**
 * WHEN SEARCH'S LIST IS MADE READY AHEAD, a water being opened goes first: the work (seconds of it on a slow phone) stops where it is
 * until that water is up. Once a reader waits for the list itself (`searchWanted`), nothing stops it.
 */
let opening = false;
const wanted = new WeakSet<object>();
let stopped: (() => void)[] = [];
const goOn = (): void => { const all = stopped; stopped = []; for (const f of all) f(); };

/** Whether a water is being opened right now (the shell says it). */
export function waterOpening(on: boolean): void {
  opening = on;
  if (!on) goOn();
}
/** Someone waits for `source`'s list. */
export function searchWanted(source: object): void {
  wanted.add(source);
  goOn();
}
/** What the making of `source`'s list awaits between its reads and slices. */
export const mayGoOn = (source: object) => async (): Promise<void> => {
  while (opening && !wanted.has(source)) await new Promise<void>((f) => { stopped.push(f); });
};
