/** (T1549) The web has no corridor downloads (owner 2026-12-05): nothing is held. */
import type { DownloadService } from "./corridorService";

export function setCorridorService(_s: DownloadService | null): void {}

export const corridorService = (): DownloadService | null => null;
