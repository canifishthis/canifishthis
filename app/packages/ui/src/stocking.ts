/**
 * (T200) THE STOCKED FISH, read once for the Facts tab and the Facts map (`useKeptFeed`).
 */
import type { StockingFeed } from "@app/core";
import { useKeptFeed, type KeptFeed, type KeptFeedSource } from "./keptFeed";

export type StockingVM = KeptFeed<StockingFeed>;

/** `wanted`: a Facts page or the Facts map is in front. `epoch`: a sync found something new, so it is asked again. */
export const useStocking = (i: { source: KeptFeedSource<StockingFeed> | null; wanted: boolean; epoch?: number }): StockingVM => useKeptFeed({ ...i, key: "stocking" });
