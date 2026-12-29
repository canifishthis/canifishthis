/**
 * (T1411 step 2, PR 2) THE SATELLITE KEPT BY AREA, for More > Offline maps ("Satellite by area"). `.native.ts` is a
 * phone's: its saved corridors (the one store, `./native/store.ts`) as rows (`@app/core/corridor-save` `corridorRegions`),
 * Stop and Remove; it starts the phone's corridor downloads (listing what the Maps SDK keeps) and hands them the reader's
 * Wi-Fi-only setting. `.web.ts` keeps none (owner 2026-12-05: no corridors on the web), by file (AGENTS 34a).
 */
import type { KeptImagery } from "@app/core";

/** `wifiOnly`: the reader's "Download over mobile data" not on Always (null: not known yet, the update
 *  service still loading: held as on, so nothing downloads over mobile data before the reader's choice is read). */
export declare function useCorridorOffline(i: { wifiOnly: boolean | null }): KeptImagery | null;
