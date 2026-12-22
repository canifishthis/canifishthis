/**
 * (T555 item 5) WHAT THE READER KEEPS BY ITEM ID FOLLOWS `item_alias`, AND IS REWRITTEN ONCE.
 *
 * An item id is durable (AGENTS 5) but not eternal: a later build can absorb a water into another (a slough folded into
 * its river), and the release then ships `core.item_alias` (old id → the id it became). Every by-id READ follows the
 * alias already (`WaterSource.currentItem`'s rule: `water`, `locate`, `waterBox`, the regulations). But what is KEPT on
 * the device — a spot's water, a gauge alert's water — would go on holding the old id, and everything that compares ids
 * (a water's own spots, its in-season notices, its alerts) would miss it. So after each boot the kept ids are asked
 * once and the absorbed ones rewritten to the id in use.
 *
 * Recent searches hold the TEXT the reader typed, never an id (`@app/core` recentSearches): nothing to follow there.
 * An id that is gone with NO alias is left as it is: the spot keeps its coordinate and its name, and nothing is guessed.
 */
import type { ItemId } from "./types";
import type { WaterSource } from "./source";
import type { Spot } from "./spots/model";
import type { NotifyState } from "./notify/settings";
/** Of `ids`, those this release names by ANOTHER id now: old → current. Unknown ids (gone, no alias) are not in it. */
export declare function savedItemRenames(source: Pick<WaterSource, "currentItem">, ids: Iterable<string | null | undefined>): Promise<Map<string, ItemId>>;
/** The spot with its water's id as this release names it — THE SAME OBJECT when nothing moved (`useSpots.refresh`'s rule). */
export declare function spotWithCurrentItem(spot: Spot, renames: ReadonlyMap<string, ItemId>): Spot;
/** The alert settings with every alert's water id as this release names it — the same object when nothing moved. */
export declare const alertsWithCurrentItems: (renames: ReadonlyMap<string, ItemId>) => (s: NotifyState) => NotifyState;
/** What `followSavedItems` reads and writes: the spots (the app's serialised writer, `useSpots.refresh`) and the alert settings. */
export interface SavedItemStores {
    spots: {
        list(): Promise<readonly Spot[]>;
        rewrite(fill: (s: Spot) => Promise<Spot>): Promise<void>;
    };
    /** null: no alerts on this platform (the web) */
    alerts: {
        read(): NotifyState;
        update(fn: (s: NotifyState) => NotifyState): unknown;
    } | null;
}
/**
 * ONCE PER RELEASE OPENED (a cold start and an applied update alike, the one path): every kept item id is asked of the
 * release in use, and the absorbed ones are rewritten. Resolves to how many ids moved (0: nothing was written). A failed
 * read or write throws — the caller reports it (`reportFailure`); the kept ids stay as they were and the reads still
 * follow the alias, so nothing opens wrong meanwhile.
 */
export declare function followSavedItems(source: Pick<WaterSource, "currentItem">, kept: SavedItemStores): Promise<number>;
