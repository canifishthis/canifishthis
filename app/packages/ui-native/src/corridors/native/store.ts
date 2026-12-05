/**
 * (T1411 step 2) THE PHONE'S ONE STORE OF SAVED SATELLITE CORRIDORS (`@app/core/corridors` `corridorStore`): the map's
 * outlines and plain ground, the key rows, the save window, the Offline maps rows and the storage used all read this one.
 * Imported only by `*.native.*` files: the web has no corridor (owner 2026-12-05).
 */
import { corridorStore } from "@app/core/corridors";

export const CORRIDORS = corridorStore();
