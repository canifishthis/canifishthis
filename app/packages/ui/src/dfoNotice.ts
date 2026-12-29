/**
 * (T521, owner 2026-11-09) THE BELL'S DFO SECTION: the live DFO feed's rules on a water no curated binding knows (a
 * completely new water), read through the SAME feed source as the Salmon card (`httpSalmonFeed`: one fetch, one
 * capture). Words and rows are core's (`dfoNoticeRows`); a list the feed could not read is a row of its own, counted.
 * Asked again when the feed moves (`version`: a feed the update service took).
 */
import { dfoNoticeRows, feedReadAt, salmonFeedOf, type DfoNoticeVM, type SalmonFacts } from "@app/core";
import type { SalmonFeedSource } from "@app/data";
import { useAsync } from "./async";

const NONE: DfoNoticeVM = dfoNoticeRows(null);

export function useDfoNotice(source: SalmonFeedSource | null | undefined): DfoNoticeVM {
  const a = useAsync(() => source!.latest(), `dfo-notice:${source?.version?.() ?? 0}`, !!source);
  return a.state === "ready" ? dfoNoticeRows(a.value) : NONE;
}

/**
 * (T526, owner 2026-11-09) WHEN DFO WAS LAST READ, for the More tab's Data line (stale past a day, `STALE_AFTER.dfo`): the feed's
 * run, or (T2083) the oldest region's last good read, the time the map's bar and the water page go by (core `feedReadAt`). Never DFO's content time. No feed read, or a stamp that is not a time, is a FAILURE
 * (thrown, so `useAsync` reports it) and the line reads unknown — never the changed time, never the release's date.
 */
export function useDfoCheckedAt(source: SalmonFeedSource | null | undefined,
                                loader?: { salmon(regions?: readonly string[]): Promise<SalmonFacts | null> } | null): string | null {
  const a = useAsync(async () => {
    const f = await source!.latest();
    if (!f) throw new Error("dfo feed: no feed read, so no checked time");
    if (!Number.isFinite(Date.parse(f.at))) throw new Error(`dfo feed: checked time "${f.at}" is not a time`);
    // (T620 G14) THE SAME PICK AS THE CARD AND THE LEGEND (`pickSalmon`): when the release was cut from DFO pages newer
    // than this capture the release's own file is what they show, and then no "checked" time is claimed here either
    // (T808) NO REGIONS ASKED: the pick reads only the head (each region's `asof`; `pickSalmon`), so the head is all
    // this needs. `salmon()` with no argument read EVERY `salmon-<r>` shard, on every web visit once the feed answered.
    if (loader && !salmonFeedOf(await loader.salmon([]))) return null;
    return feedReadAt(f);
  }, `dfo-checked:${source?.version?.() ?? 0}:${loader ? "picked" : "feed"}`, !!source);
  return a.state === "ready" ? a.value : null;
}
