// T1719: he can be faster than the server. An answer counts only while nothing newer was asked or chosen.

/** `ask()` before a request gives the question "is this still the one asked last?"; `drop()` when he chose something
 *  else: every answer still on its way is then too late. */
export interface Latest { ask: () => () => boolean; drop: () => void }

export function latest(): Latest {
  let n = 0;
  return { ask: () => { const mine = ++n; return () => mine === n; }, drop: () => { n += 1; } };
}

/** a change that was checked by the server, put into the list AS IT IS NOW: only the items it was made on change, and
 *  one that was itself changed or removed while the check ran stays as he left it */
export function landChanges<T extends { ref: string }>(cur: T[], was: T[], next: T[]): T[] {
  return cur.map((x) => (was.includes(x) ? next.find((n) => n.ref === x.ref) ?? x : x));
}
