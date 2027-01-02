/**
 * The shared declaration for `./sentPhoto` (T2171), as `backupSet.d.ts` is for the backup: a photo made small and plain on a phone (`.native.ts`); the website
 * sends none (`.web.ts`). Bundlers pick by platform extension, TypeScript does not.
 */
/** null: this platform sends no photo. The photo at `uri` drawn anew and small, as base64 WebP. */
export declare const sentPhoto: ((uri: string) => Promise<string>) | null;
