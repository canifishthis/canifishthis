/**
 * (T1911) THE DEPTH CHARTS A READER SAVES BY REGION, for More > Offline maps ("Depth charts by region"). `.native.ts` is a phone's: its saver
 * (`./chartPacks.native.ts`), started with the app so a download goes on, held by the reader's Wi-Fi-only setting. `.web.ts` keeps none (the
 * web has no Offline maps), by file (AGENTS 34a).
 */
import type { KeptCharts } from "@app/core";
import type { DepthChartSource } from "@app/data";

/** `open`: the page is up, so the index is read. `wifiOnly`: null, not known yet (held as on). */
export declare function useChartSave(i: { source: DepthChartSource | null; open: boolean; wifiOnly: boolean | null }): KeptCharts | null;
