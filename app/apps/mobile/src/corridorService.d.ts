/** (T1549) The phone's foreground service for a satellite download: `.native.ts` binds Android's module (null elsewhere);
 *  `.web.ts` is null (no corridors on the web, owner 2026-12-05). */
import type { DownloadService } from "@app/ui-native";

export declare const corridorService: DownloadService | null;
