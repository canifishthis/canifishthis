/**
 * (T1303 B) THE PHONE MAP'S KEPT LOOKS (`usePhoneStyle.ts`). A tab switched back to is not composed again: the style
 * (`nativeStyle`) and its paint-default pass (`labStyle`) held the JS thread 25-50 ms per switch (test bed, n1_pixel_b),
 * and the tabs a reader goes between are the same few looks. The last `keep` looks are held under the key that makes
 * them; a kept look is used only while the inputs read through refs (the gauge, route pin and route line data it was
 * composed with: not part of the key) are the very same objects, so a feed tick or a new route never meets a stale style.
 */
export interface Shown<V> { lab: unknown; corridors: unknown; theme: string; value: V }
interface Entry<L, V> { refs: readonly unknown[]; look: L; shown: Shown<V> | null }

export class LookCache<L extends object, V> {
  private readonly m = new Map<string, Entry<L, V>>();
  constructor(private readonly keep = 6) {}
  get size(): number { return this.m.size; }
  /** the look kept under `key` while `refs` are all the same objects it was composed with, else null; a hit is the newest */
  get(key: string, refs: readonly unknown[]): L | null {
    const e = this.m.get(key);
    if (!e || e.refs.length !== refs.length || e.refs.some((r, i) => r !== refs[i])) return null;
    this.m.delete(key); this.m.set(key, e);
    return e.look;
  }
  /** keep a freshly composed look (the oldest beyond `keep` goes) */
  put(key: string, refs: readonly unknown[], look: L): void {
    this.m.delete(key);
    this.m.set(key, { refs, look, shown: null });
    while (this.m.size > this.keep) this.m.delete(this.m.keys().next().value as string);
  }
  /** the paint-default / corridor pass kept for `look`, when composed with this lab, corridors and theme */
  shownFor(look: L, lab: unknown, corridors: unknown, theme: string): V | undefined {
    for (const e of this.m.values()) {
      if (e.look !== look) continue;
      const s = e.shown;
      return s && s.lab === lab && s.corridors === corridors && s.theme === theme ? s.value : undefined;
    }
    return undefined;
  }
  keepShown(look: L, lab: unknown, corridors: unknown, theme: string, value: V): void {
    for (const e of this.m.values()) if (e.look === look) { e.shown = { lab, corridors, theme, value }; return; }
  }
}
