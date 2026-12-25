/**
 * (T200) THE STOCKED FISH, read once for the Facts tab and the Facts map (`useKeptFeed`).
 */
import type { StockingFeed } from "@app/core";
import type { StockingSource } from "@app/data";
import { useKeptFeed } from "./keptFeed";

export interface StockingVM { readonly feed: StockingFeed | null; readonly loading: boolean }

/** `wanted`: a Facts page or the Facts map is in front. `epoch`: a sync found something new, so it is asked again. */
export const useStocking = (i: { source: StockingSource | null; wanted: boolean; epoch?: number }): StockingVM => useKeptFeed({ ...i, key: "stocking" });
