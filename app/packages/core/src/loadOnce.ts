/**
 * (T1792) LOAD ONCE, AND TRY AGAIN AFTER A FAILURE. Something read once and kept (a decoded file, a store, a chunk of code) keeps its
 * ANSWER, never a failure: the asks made while it loads share the one read, and the first ask after a failed one reads again.
 * Written by hand in forty places before this, and six of them kept the failure: a few seconds with no signal, and the part stayed
 * broken until the app was started again (T1680, T1682). `tools/check-load-once.mjs` refuses a new promise kept by hand.
 */
export interface OnceOptions {
  /** a failure that IS the answer (a refusal that would be the same next time): kept like one. Absent: none is */
  readonly keep?: (e: unknown) => boolean;
}

export interface Once<T, A extends unknown[] = []> {
  /** the answer: read at the first ask (its arguments are that read's), the same promise after */
  (...a: A): Promise<T>;
  /** let go of what is held: the next ask reads again (a read under way still answers those who asked it) */
  forget(): void;
}

/** One thing, loaded at the first ask. `failed` runs at each failure, before any asker hears of it. */
export function loadOnce<T, A extends unknown[] = []>(load: (...a: A) => Promise<T>,
                                                      o: OnceOptions & { readonly failed?: (e: unknown) => void } = {}): Once<T, A> {
  const by = loadOnceBy<"it", T>({ keep: o.keep, failed: o.failed && ((_, e) => { o.failed!(e); }) });
  return Object.assign((...a: A) => by.get("it", () => load(...a)), { forget: () => { by.forget("it"); } });
}

export interface OnceBy<K, T> {
  /** the answer kept for `key`, else `load`'s, kept from now on */
  get<U extends T>(key: K, load: () => Promise<U>): Promise<U>;
  forget(key: K): void;
}

/**
 * One thing per key. `newest`: keep only that many keys, the oldest goes first.
 */
export function loadOnceBy<K, T>(o: OnceOptions & { readonly failed?: (key: K, e: unknown) => void; readonly newest?: number } = {}):
    OnceBy<K, T> & { has(key: K): boolean; clear(): void } {
  const held = new Map<K, Promise<T>>();
  const by = over(held, o, () => {
    while (o.newest !== undefined && held.size > o.newest) held.delete(held.keys().next().value!);
  });
  return { ...by, has: (key) => held.has(key), clear: () => { held.clear(); } };
}

/** One thing per object, let go of with it: `loadOnceBy` over a WeakMap. */
export function loadOnceFor<K extends object, T>(o: OnceOptions = {}): OnceBy<K, T> {
  return over(new WeakMap<K, Promise<T>>(), o);
}

function over<K, T>(held: { get(key: K): Promise<T> | undefined; set(key: K, p: Promise<T>): unknown; delete(key: K): unknown },
                    o: OnceOptions & { readonly failed?: (key: K, e: unknown) => void }, kept: () => void = () => {}): OnceBy<K, T> {
  return {
    get<U extends T>(key: K, load: () => Promise<U>): Promise<U> {
      const had = held.get(key) as Promise<U> | undefined;
      if (had) return had;
      const p = load();
      held.set(key, p);
      kept();
      p.catch((e: unknown) => {
        // forgotten or replaced meanwhile: what is held now is another read's
        if (held.get(key) === p && !o.keep?.(e)) held.delete(key);
        o.failed?.(key, e);
      });
      return p;
    },
    forget: (key) => { held.delete(key); },
  };
}
