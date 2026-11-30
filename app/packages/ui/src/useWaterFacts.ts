/**
 * (T1332) ONE WATER'S FACTS, as data (AGENTS 24/25: no element, no logic beyond the read): what the release's water-facts
 * files say of the water with core `item.ord` = `ord` — `@app/core` `WaterFactsOf`, units applied, absent = null.
 *
 *   loading     asked, not answered yet
 *   ready null  the release ships none of the three files (an older release, the fixture): no fact to show, never "none"
 *   ready facts the water's rows (a table whose file the release does not ship is null; one it ships with no row for the
 *               water is null / [])
 *   failed      a file is there and could not be read (another atlas's, malformed): a fault, reported by `useAsync`
 *
 * The files are read once per source (the source's loader holds them); `ord` null asks nothing.
 */
import type { WaterFactsOf } from "@app/core";
import type { WaterSource } from "@app/data";
import { useAsync, type Async } from "./async";
import { sourceKey } from "./conditionsColour";

export function useWaterFacts(source: WaterSource, ord: number | null): Async<WaterFactsOf | null> {
  return useAsync(async () => {
    const f = await source.waterFacts();
    return f === null || ord === null ? null : f.of(ord);
  }, `waterfacts:${sourceKey(source)}:${ord}`, ord !== null);
}
