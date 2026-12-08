/**
 * (T566, changed by T1303 B) THE KEY MOVES AT ONCE; THE BUTTON SAYS IT WAITS. T566 held the key at the colouring the map
 * last said it drew, so a new key never sat over old colours. The owner changed that on 2026-12-07 (T1303, "B: key moves
 * at once"): a colouring change re-lays out every tile on screen (about 0.5 s) and the map draws the previous colours until
 * it has (`@app/map` `look-drawn.ts`), but the new tab's key shows in the same render as the tap. The wait stays shown (W46):
 * while the map has not said it drew the asked look (`MapProps.lookKey` / `onLookDrawn`), `painting` is true and the
 * pressed button says it is busy. Nothing is faked: `drawn` still moves only on the map's word.
 *
 * `heldLook` is the pure step (tested as plain code, `heldLook.test.ts`). `HeldLookStore` holds it for a screen: the
 * screen ASKS on each render (`ask`), the map's word (`drawn`) notifies ONLY the subscribers (`usePainting`: the button).
 */
import { useMemo, useSyncExternalStore } from "react";

export interface HeldLook<T> {
  /** the look the caller asks for now */
  readonly want: string;
  /** the look the map last said it drew (null: none of `want` yet) */
  readonly drawn: string | null;
  /** what the key shows: always the newest value (T1303 B: the key moves at once) */
  readonly shown: T;
  /** the newest value for `want` */
  readonly latest: T;
}

export const heldLook = {
  start: <T>(value: T, key: string): HeldLook<T> => ({ want: key, drawn: key, shown: value, latest: value }),
  /** A render asking for `key` with `value` (the same state back when nothing moved). */
  asked<T>(s: HeldLook<T>, value: T, key: string): HeldLook<T> {
    if (key === s.want) {
      return value === s.latest ? s : { ...s, latest: value, shown: value };
    }
    // a new look: the key shows its value at once (T1303 B); `drawn` null says the map is still painting it
    return { want: key, drawn: null, latest: value, shown: value };
  },
  /** The map said it drew `key`. */
  drawn<T>(s: HeldLook<T>, key: string): HeldLook<T> {
    return key === s.want && s.drawn !== key ? { ...s, drawn: key } : s;
  },
};

/** One screen's held key: asked each render, told by the map, read by the key and the button. */
export class HeldLookStore<T> {
  private s: HeldLook<T> | null = null;
  /** the map was not on screen at the last ask (the Spots or More tab): nothing is drawn, so nothing is held */
  private away = false;
  private readonly subs = new Set<() => void>();
  /**
   * The screen's render: the look it asks of the map now, and the key's value for it. (T1369) `mapOnScreen` false (the
   * Spots and More tabs take the map's place): no colouring is drawn, so there is none to hold. The first render with the map
   * back starts fresh at the look it asks, never at the look the map had before it went (Info -> Spots -> Conditions drew
   * Info's key for a second). A map that stays under a page is on screen: it keeps its hold.
   */
  ask(value: T, key: string, mapOnScreen = true): void {
    const fresh = this.s === null || !mapOnScreen || this.away;
    this.away = !mapOnScreen;
    this.s = fresh ? heldLook.start(value, key) : heldLook.asked(this.s!, value, key);
  }
  /** The map's `onLookDrawn`. */
  readonly drawn = (key: string): void => {
    if (this.s === null) return;
    const next = heldLook.drawn(this.s, key);
    if (next === this.s) return;
    this.s = next;
    for (const f of [...this.subs]) f();
  };
  readonly subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  readonly get = (): HeldLook<T> => {
    if (this.s === null) throw new Error("HeldLookStore read before the screen asked for a look");
    return this.s;
  };
}

const NO_SUBSCRIBE = () => () => {};
const NOT_PAINTING = () => false;
/** Whether the map is still painting the asked-for look (no store: never). For the pressed button. */
export function usePainting(store?: HeldLookStore<unknown>): boolean {
  return useSyncExternalStore(store?.subscribe ?? NO_SUBSCRIBE,
    store ? () => { const s = store.get(); return s.drawn !== s.want; } : NOT_PAINTING);
}

/** One store for the life of a screen (the screen asks it each render). */
export function useHeldLookStore<T>(): HeldLookStore<T> {
  return useMemo(() => new HeldLookStore<T>(), []);
}

/** The value the key shows, and whether the map is still painting the asked-for look. */
export function useHeldLook<T>(store: HeldLookStore<T>): { shown: T; painting: boolean } {
  const s = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { shown: s.shown, painting: s.drawn !== s.want };
}
