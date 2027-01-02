/**
 * A SMALL FILE BESIDE THE RELEASE, read once for a page: the device's own copy is drawn at once and the newest replaces it when it
 * is in. An unchanged file is the same object, so nothing on the page moves. A file lost on the way is asked for again by itself
 * (`useRetried`): it was once missing until the app was started again. (T200 stocked fish, T1910 depth charts.)
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync } from "./async";

/** the longest a page with no copy yet waits for the file before it is drawn without it */
const KEPT_FEED_WAIT_MS = 1500;

export interface KeptFeedSource<T> { kept(): T | null; latest(): Promise<T | null>; lost(): boolean;
  /** (T2211) gives up an ask that hangs, so the next `latest` sends a new one */
  resend?(): void;
  /** told that a newer copy may be there (a tapped alert): asked again */
  subscribe?(listener: () => void): () => void; looks?(): number }
const never = () => () => {};

export interface KeptFeed<T> { readonly feed: T | null; readonly loading: boolean;
  /** (T2211) there is no copy and the file was lost on the way: said until one is in, also while it is asked again */
  readonly lost: boolean; readonly again: () => void }

/** `wanted`: a page that shows it is in front. `epoch`: a sync found something new, so it is asked again. `key`: the file's name. */
export function useKeptFeed<T>(i: { source: KeptFeedSource<T> | null; wanted: boolean; key: string; epoch?: number }): KeptFeed<T> {
  const [asked, setAsked] = useState(false);
  if (i.wanted && i.source && !asked) setAsked(true);
  const looks = useSyncExternalStore(i.source?.subscribe ?? never, () => i.source?.looks?.() ?? 0, () => 0);
  const kept = useMemo(() => (asked ? i.source?.kept() ?? null : null), [asked, i.source, looks]);
  const ask = useAskAgain();
  // (a look is no plain refresh: the copy the check left is drawn while the server is asked)
  const got = useAsync(async () => { const feed = await i.source!.latest(); return { feed, lost: i.source!.lost() }; },
                       `${i.key}:${i.epoch ?? 0}:${looks}:${ask.n}`, asked && !!i.source, `${i.key}:${looks}`);
  const missing = useRetried(ask, got.state === "ready" && got.value.lost ? "failed" : got.state);
  const feed = got.state === "ready" ? got.value.feed : kept;
  const [late, setLate] = useState(false);
  const waiting = asked && feed === null && got.state === "loading";
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setLate(true), KEPT_FEED_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting]);
  const lost = missing && feed === null, loading = waiting && !late && !lost, askAgain = ask.again, source = i.source;
  const again = useCallback(() => { source?.resend?.(); askAgain(); }, [source, askAgain]);
  return useMemo(() => ({ feed, loading, lost, again }), [feed, loading, lost, again]);
}
