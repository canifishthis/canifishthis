/**
 * (T2181, owner 2027-01-01 "We want clarity to be included in new conditions look too.") THE CLARITY OF ONE STRETCH BY DAY, for its page. Undefined
 * while the feed offers none for the sections in use, has none for this stretch, or can't be read (reported there): the page then shows nothing of it.
 */
import { useMemo } from "react";
import { clarityOn, type ClarityStep } from "@app/core";
import type { SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { useAsync } from "./async";
import { useFeedVersion } from "./feedVersion";
import type { PanelFeed } from "./panel";

export function useClarity(feed: Pick<PanelFeed, "clarity"> | null | undefined, loader: Pick<ReleaseLoader, "handles"> | null, section: SectionId | null):
  ((day: string) => ClarityStep | null) | undefined {
  const v = useFeedVersion("gauges"), handles = loader?.handles ?? "";
  const got = useAsync(async () => (await feed?.clarity?.(handles)) ?? null, `clarity:${handles}#${v}`, !!feed?.clarity && handles !== "" && section !== null, `clarity:${handles}`);
  const file = got.state === "ready" ? got.value : null;
  return useMemo(() => {
    if (!file || section === null || !file.days.some((d) => clarityOn(file, section, d))) return undefined;
    return (day) => clarityOn(file, section, day)?.step ?? null;
  }, [file, section]);
}
