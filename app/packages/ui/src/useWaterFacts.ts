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
import { lakeLeavesBc, type WaterFactsOf } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import type { RegsStore } from "@app/data/regs";
import { useAsync, type Async } from "./async";
import { sourceKey } from "./conditionsColour";

export function useWaterFacts(source: WaterSource, ord: number | null): Async<WaterFactsOf | null> {
  return useAsync(async () => {
    const f = await source.waterFacts();
    return f === null || ord === null ? null : f.of(ord);
  }, `waterfacts:${sourceKey(source)}:${ord}`, ord !== null);
}

/** (T1658) An item's facts; `whole`: they are the WHOLE lake's (its own item and name), and the item is a part of it.
 *  (T1869) `outsideKm`: the km of the river below the B.C. border, when its mouth is outside B.C. */
export type ItemFacts = WaterFactsOf & { readonly whole?: { readonly item: ItemId; readonly name: string }; readonly outsideKm?: number;
  /** (T2136) a lake that goes on outside B.C. */ readonly leavesBc?: boolean };

/**
 * (T1332) THE FACTS OF A WATER BY ITS ITEM: the release's ord of `item` (`store.itemOrd`), then `useWaterFacts`'s read. No
 * store (a source with no release), no item or an item the release does not hold: null, nothing to show.
 * (T1658) A PART OF A SPLIT LAKE (Kootenay Lake — Main Body) has the facts of the lake: they are kept by the lake's own item,
 * which search and a tap never open, so its parts seemed to have no fish and no boat launch. `whole` names the lake, and
 * the page says so (`INFO_CARD_WORDS.wholeLake`).
 */
export function useItemFacts(source: WaterSource, store: RegsStore | null, item: string | null,
                             /** (T1682) a new number asks again (`useAskAgain`) */
                             retry = 0): Async<ItemFacts | null> {
  return useAsync(async () => {
    const ord = store && item !== null ? await store.itemOrd(item) : null;
    const f = ord === null ? null : await source.waterFacts();
    if (f === null || ord === null || !store) return null;
    const whole = await store.wholeWater(ord);
    if (whole) return { ...f.of(whole.ord), whole: { item: whole.item as ItemId, name: whole.name } };
    if (lakeLeavesBc(item!)) return { ...f.of(ord), leavesBc: true };
    const outsideKm = await store.kmOutsideBc(ord);
    return outsideKm !== null ? { ...f.of(ord), outsideKm } : f.of(ord);
  }, `itemfacts:${sourceKey(source)}:${item}:${store ? "store" : "none"}${retry ? `#${retry}` : ""}`, item !== null);
}
