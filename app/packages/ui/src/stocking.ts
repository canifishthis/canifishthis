/**
 * (T200) THE STOCKED FISH, read once for the Facts tab and the Facts map. The device's own copy is drawn at once and the newest
 * replaces it when it is in; an unchanged file is the same object, so nothing on the page moves.
 */
import { useEffect, useMemo, useState } from "react";
import type { StockingFeed } from "@app/core";
import type { StockingSource } from "@app/data";
import { useAsync } from "./async";

/** the longest a Facts page with no copy yet waits for the file before it is drawn without it */
const STOCKING_WAIT_MS = 1500;

export interface StockingVM { readonly feed: StockingFeed | null; readonly loading: boolean }

/** `wanted`: a Facts page or the Facts map is in front. `epoch`: a sync found something new, so it is asked again. */
export function useStocking(i: { source: StockingSource | null; wanted: boolean; epoch?: number }): StockingVM {
  const [asked, setAsked] = useState(false);
  if (i.wanted && i.source && !asked) setAsked(true);
  const kept = useMemo(() => (asked ? i.source?.kept() ?? null : null), [asked, i.source]);
  const got = useAsync(() => i.source!.latest(), `stocking:${i.epoch ?? 0}`, asked && !!i.source, "stocking");
  const feed = got.state === "ready" ? got.value : kept;
  const [late, setLate] = useState(false);
  const waiting = asked && feed === null && got.state === "loading";
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setLate(true), STOCKING_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting]);
  const loading = waiting && !late;
  return useMemo(() => ({ feed, loading }), [feed, loading]);
}
