/**
 * (T1332) ONE WATER'S FACTS, as data (AGENTS 24/25: no element, no logic beyond the read): what the release's water-facts
 * files say of the water with core `item.ord` = `ord` — `@app/core` `WaterFactsOf`, units applied, absent = null.
 *
 *   loading     asked, not answered yet
 *   ready null  the release ships no water-facts file (an older release, the fixture): no fact to show, never "none"
 *   ready facts the water's rows (a table with no row for the water is null / [])
 *   failed      a file is there and could not be read (another atlas's, malformed): a fault, reported by `useAsync`
 *
 * The files are read once per source (the source's loader holds them); `ord` null asks nothing.
 */
import type { WaterFactsOf } from "@app/core";
import type { WaterSource } from "@app/data";
import type { RegsStore } from "@app/data/regs";
import { useAsync, type Async } from "./async";
import { sourceKey } from "./conditionsColour";

export function useWaterFacts(source: WaterSource, ord: number | null): Async<WaterFactsOf | null> {
  return useAsync(async () => {
    const f = await source.waterFacts();
    return f === null || ord === null ? null : f.of(ord);
  }, `waterfacts:${sourceKey(source)}:${ord}`, ord !== null);
}

/**
 * (T1332) THE FACTS OF A WATER BY ITS ITEM: the release's ord of `item` (`store.itemOrd`), then `useWaterFacts`'s read. No
 * store (a source with no release), no item or an item the release does not hold: null, nothing to show.
 */
export function useItemFacts(source: WaterSource, store: RegsStore | null, item: string | null,
                             /** (T1682) a new number asks again (`useAskAgain`) */
                             retry = 0): Async<WaterFactsOf | null> {
  return useAsync(async () => {
    const ord = store && item !== null ? await store.itemOrd(item) : null;
    const f = ord === null ? null : await source.waterFacts();
    return f === null || ord === null ? null : f.of(ord);
  }, `itemfacts:${sourceKey(source)}:${item}:${store ? "store" : "none"}${retry ? `#${retry}` : ""}`, item !== null);
}
