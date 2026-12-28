/**
 * (T1411 step 2) THE PHONE'S ONE STORE OF SAVED SATELLITE CORRIDORS (`@app/core/corridors` `corridorStore`): the map's
 * outlines and plain ground, the key rows, the save window, the Offline maps rows and the storage used all read this one.
 * Its downloads (`saver()`, PR 2) fill it from the Maps SDK's own regions, the one source of truth.
 * Imported only by `*.native.*` files: the web has no corridor (owner 2026-12-05).
 */
import { corridorStore } from "@app/core/corridors";
import { openSatelliteSweepStore } from "@app/data/spots";
import { corridorPacks } from "@app/map/corridor-packs";
import { connectivity } from "../../connectivity";
import { corridorSaver, type CorridorSaver } from "./saver";
import { corridorService } from "../corridorService";

export const CORRIDORS = corridorStore();

/** (T1696) How often freeing removed pictures has ended this run: Offline maps reads the phone's folders again then. */
let freed = 0;
const freedSubs = new Set<() => void>();
export const FREED = {
  get: (): number => freed,
  subscribe(f: () => void): () => void { freedSubs.add(f); return () => { freedSubs.delete(f); }; },
};

let one: CorridorSaver | null = null;
/** The phone's corridor downloads, made on first use (the Maps SDK's module is asked for then: a build without it throws,
 *  named). A connection that cannot say whether it is metered is not metered (`Connectivity.metered`). */
export const saver = (): CorridorSaver => one ??= corridorSaver({
  packs: corridorPacks(), store: CORRIDORS,
  net: { metered: () => connectivity.metered?.() ?? false, watchMetered: (f) => connectivity.watchMetered?.(f) ?? (() => {}) },
  service: corridorService,
  freed: () => { freed += 1; for (const f of freedSubs) f(); },
  sweep: openSatelliteSweepStore(),   // (T1584 step 2) the pictures removed areas left before T1581, freed once
});
