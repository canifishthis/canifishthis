/**
 * T50 — WHERE THE READER WAS on a water's Regulations page, kept across the page's remounts: a view switch (Conditions →
 * Regulations), a tab switch away and back (Map ↔ More), back / forward between waters, a new day, and Android's activity
 * recreation (font size / display size: the JS lives on, so a module-level memory survives where component state does not).
 *
 * Keyed by the water as the reader opened it (`regsScrollKey`: the item, its part and the tapped reach) — in memory only,
 * never persisted, so no section id leaves the bundle (AGENTS 5). The newest `CAP` waters are kept; an older one opens
 * at the top again. A water opened again the same way (the same reach tapped) also returns to where it was left.
 */
export interface RegsScrollMemo { readonly y: number }

const CAP = 50;

const TICK_MS = 100, TRIES = 30;
/** A place is kept in whole points, a page is not: the foot of a page, rounded up, is a part of a point past what the page can hold. */
const SLACK = 1;

/**
 * BACK TO A REMEMBERED PLACE. A page made anew is laid out over several frames, and its parts come in one by one: it is scrolled as far as it goes at
 * once, and again as it grows, until it stands at `y`; after 3 s it stays as far as it came. It used to wait at its top until it was tall enough, so a page
 * left at its foot could stand at the top for those 3 s. `going` false, or a page that moved with nothing grown: the reader has the scroll. Returns how to stop.
 */
export function goToPlace(y: number, o: { read: () => { contentH: number; viewH: number; scrollY: number }; go: (y: number) => void;
                                          going: () => boolean; done: () => void; /** false while there is nothing to scroll yet: the 3 s start after it */ ready?: () => boolean }): () => void {
  let tries = 0, stood: { y: number; h: number } | null = null;
  const timer = setInterval(() => {
    const end = () => { clearInterval(timer); o.done(); };
    if (!o.going()) { clearInterval(timer); return; }
    if (o.ready && !o.ready()) return;
    const { contentH, viewH, scrollY } = o.read(), want = Math.min(y, Math.max(0, contentH - viewH));
    const there = Math.abs(scrollY - want) <= SLACK;
    if (there && want >= y - SLACK) { end(); return; }
    if (!there && stood && stood.h === contentH && Math.abs(scrollY - stood.y) > SLACK) { end(); return; }
    if (++tries >= TRIES) { end(); if (!there || contentH === 0) o.go(y); return; }
    if (there) stood = { y: scrollY, h: contentH }; else o.go(want);
  }, TICK_MS);
  return () => clearInterval(timer);
}

const memo = new Map<string, RegsScrollMemo>();

/**
 * the memory's key for a water as opened — its item, part and the tapped reach (the reach picks the part when no part is
 * named, and is the whole key of an unnamed water); null when there is nothing to key on (nothing is remembered)
 */
export function regsScrollKey(item: string | null, part: number | null, tapSid: string | number | null): string | null {
  if (!item && tapSid == null) return null;
  return `${item ?? ""}|${part ?? ""}|${tapSid ?? ""}`;
}

/** (T1049 review) the water a memory key names (its item; an unnamed water: its tapped reach), null for none */
export function regsScrollItem(key: string | null): string | null {
  if (key == null) return null;
  const [item, , tap] = key.split("|");
  return item || (tap ? `reach:${tap}` : null);
}

export function rememberRegsScroll(key: string, y: number): void {
  memo.delete(key);                       // re-insert: the Map's order is the recency order
  memo.set(key, { y: Math.max(0, Math.round(y)) });
  while (memo.size > CAP) memo.delete(memo.keys().next().value!);
}

export function recallRegsScroll(key: string): RegsScrollMemo | null {
  return memo.get(key) ?? null;
}

/** tests only */
export function forgetRegsScroll(): void { memo.clear(); }
