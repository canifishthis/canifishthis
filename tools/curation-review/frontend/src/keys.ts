/* THE SAVE KEY AND THE SHOWN ITEM: two rules every review screen shares, as pure functions (tests/keys.test.ts). */

/** Enter SAVES, except when a button or a link has the focus (Enter is that control's own click: "Discard" and "defer"
 *  never save) and when the key is held down (one press, one save). An answer button gives its focus back on a click
 *  (`answered`), so "click y, then Enter" still saves. */
export function enterSaves(ev: { key: string; repeat: boolean; target: unknown }): boolean {
  if (ev.key !== "Enter" || ev.repeat) return false;
  return !(ev.target as { closest?: (q: string) => unknown } | null)?.closest?.("button, a");
}

/** an answer button's click: the focus goes back to the page, then the answer is set */
export const answered = (ev: { currentTarget: { blur: () => void } }, set: () => void) => {
  ev.currentTarget.blur();
  set();
};

/** THE ENTRY A MARK IS MADE ON: the digest follows the screen until the reviewer starts (`work`: his answers, note and
 *  fixes as one string), then stays the one he started on — a refresh under his answers never re-dates them, and the
 *  server refuses the mark. `base`: the work the screen opened with, or the work just saved. */
export interface Seen { base: string; digest: string }
export function seenNow(was: Seen | null, digest: string, work: string): Seen {
  if (!was) return { base: work, digest };
  return work === was.base ? { base: was.base, digest } : was;
}

/** A slow read shows only while its item is still the one selected: an answer that arrives after the reviewer moved on
 *  is dropped (the newer item's own read is on its way). */
export function whileSelected<T>(selected: { current: string | null }, id: string, show: (d: T) => void): (d: T) => void {
  return (d) => { if (selected.current === id) show(d); };
}
