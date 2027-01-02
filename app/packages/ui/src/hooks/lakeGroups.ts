/** (T2200) Which lakes among search's results are one result (core `lakeGroups.ts`), read from the release. */
import { useMemo } from "react";
import { lakeRulesKey, loadOnceFor, nearLakesSteps, runSliced, SEARCH_SLICE_MS, type LakeRules, type SalmonFacts, type StatusIndex } from "@app/core";
import type { ItemId, NameHit, WaterSource } from "@app/data";
import { useAsync } from "../async";
import { idOfSource, searchIndexOf } from "./water";

/** What the map knows of the day, as the rows' dots read it. */
export interface MapAnswers { readonly index: StatusIndex | null; readonly salmon: SalmonFacts | null }

type Cluster = readonly string[];
interface Near { readonly of: ReadonlyMap<string, Cluster>; readonly regions: ReadonlyMap<string, readonly string[]> }
const NEAR = loadOnceFor<WaterSource, Near>();
/** Every lake with a neighbour of its name, once per source. */
const nearLakesOf = (source: WaterSource) => NEAR.get(source, async () => {
  const { waters } = await searchIndexOf(source), of = await runSliced(nearLakesSteps(waters, await source.itemPoints()), SEARCH_SLICE_MS);
  return { of, regions: new Map(waters.flatMap((w) => (of.has(w.item) ? [[w.item, w.regions] as const] : []))) };
});

/** A query that finds more groups than this is a word half typed ("la"), no lake's name ("twin lake" finds the most, 13; the release test counts):
 *  their rules are not read, and each lake keeps its row. */
export const MOST_GROUPS = 16;

/** The rules read so far, by cluster: the next letter typed finds them in its first render. */
const READ = new WeakMap<WaterSource, Map<Cluster, ReadonlyMap<string, LakeRules>>>();
const readOf = (source: WaterSource) => READ.get(source) ?? READ.set(source, new Map()).get(source)!;

/** Each found lake that is one of a group -> the group's id. Empty until the release has answered, and where it can't: every lake then has its row. */
export function useLakeGroups(source: WaterSource, waters: readonly NameHit[], open: boolean, map: MapAnswers): ReadonlyMap<ItemId, string> {
  const near = useAsync(() => nearLakesOf(source), `near-lakes:${idOfSource(source)}`, open).value;
  const clusters = useMemo(() => {
    const seen = new Map<Cluster, NameHit[]>();
    for (const w of waters) { const c = near?.of.get(w.item); if (c) (seen.get(c) ?? seen.set(c, []).get(c)!).push(w); }
    const two = [...seen].filter(([, found]) => found.length > 1);
    return two.length > MOST_GROUPS ? [] : two;
  }, [near, waters]);
  const rules = useAsync(async () => {
    const had = readOf(source);
    for (const [c] of clusters) if (!had.has(c)) had.set(c, await source.lakeRules(c, [...new Set(c.flatMap((i) => near?.regions.get(i) ?? []))]));
    return true;
  }, `lake-rules:${idOfSource(source)}:${clusters.map(([c]) => c[0]).join()}`, open && clusters.length > 0);
  return useMemo(() => {
    const out = new Map<ItemId, string>(), had = readOf(source);
    for (const [c] of clusters) {
      const first = new Map<string, string>(), rulesOf = had.get(c);
      for (const item of c) {
        const key = lakeRulesKey(rulesOf?.get(item), map.index, map.salmon);
        if (key === null) continue;
        if (!first.has(key)) first.set(key, item);
        out.set(item as ItemId, first.get(key)!);
      }
    }
    return out;
    // `rules.state`: the read that fills `had`
  }, [source, clusters, rules.state, map.index, map.salmon]);
}
