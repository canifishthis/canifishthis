/**
 * (T1549, owner 2026-12-13: "also show in the bell inbox in app as it is happening") THE DOWNLOADS THE BELL LISTS: the satellite
 * corridors downloading or waiting now, and the ones that ended (saved or failed) while the app ran. `.native.ts` reads the one
 * store (`./native/store.ts`); `.web.ts` has none (the web has no corridor), by file (AGENTS 34a).
 */
import type { DownloadsVM } from "@app/core/corridor-download";

export function useCorridorDownloads(): DownloadsVM | null;
