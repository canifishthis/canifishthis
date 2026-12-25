/**
 * A SMALL FILE BESIDE THE RELEASE, read once for a page: the device's own copy is drawn at once and the newest replaces it when it
 * is in. An unchanged file is the same object, so nothing on the page moves. (T200 stocked fish, T1910 depth charts.)
 */
import { useEffect, useMemo, useState } from "react";
import { useAsync } from "./async";

/** the longest a page with no copy yet waits for the file before it is drawn without it */
const KEPT_FEED_WAIT_MS = 1500;

export interface KeptFeedSource<T> { kept(): T | null; latest(): Promise<T | null> }

/** `wanted`: a page that shows it is in front. `epoch`: a sync found something new, so it is asked again. `key`: the file's name. */
export function useKeptFeed<T>(i: { source: KeptFeedSource<T> | null; wanted: boolean; key: string; epoch?: number }): { readonly feed: T | null; readonly loading: boolean } {
  const [asked, setAsked] = useState(false);
  if (i.wanted && i.source && !asked) setAsked(true);
  const kept = useMemo(() => (asked ? i.source?.kept() ?? null : null), [asked, i.source]);
  const got = useAsync(() => i.source!.latest(), `${i.key}:${i.epoch ?? 0}`, asked && !!i.source, i.key);
  const feed = got.state === "ready" ? got.value : kept;
  const [late, setLate] = useState(false);
  const waiting = asked && feed === null && got.state === "loading";
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setLate(true), KEPT_FEED_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting]);
  const loading = waiting && !late;
  return useMemo(() => ({ feed, loading }), [feed, loading]);
}
