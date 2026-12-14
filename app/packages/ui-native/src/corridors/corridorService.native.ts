/** (T1549) The phone's handed-down foreground service (the declaration is `./corridorService.d.ts`). */
import type { DownloadService } from "./corridorService";

let current: DownloadService | null = null;

export function setCorridorService(s: DownloadService | null): void { current = s; }

export const corridorService = (): DownloadService | null => current;
