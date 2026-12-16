/**
 * (T1582) WHAT THE PHONE HOLDS, read from the app's own folders: the Offline maps page's "Storage used" and the parts that
 * add up to it, as `@app/core` `PhoneStorage`. Never added up from the manifest: the folders are walked, so what the manifest
 * does not know (Mapbox's cache, satellite left by removed areas, feeds) is counted. Reads only; deletes nothing.
 *
 *   storage.native.ts   expo-file-system `Directory.size` over the app's data folder (Android: the data folder without its
 *                       cache and code cache, as Android's Storage page counts "User data"; iPhone: the app's container
 *                       without tmp and Library/Caches).
 *   storage.web.ts      null: a browser's storage is the release cache's own count (`regsKept`), not folders.
 */
import type { PhoneStorage } from "@app/core";

/** Walk the folders and say what they hold. Throws when a size cannot be read (the caller reports it, W46). */
export declare const readPhoneStorage: (() => PhoneStorage) | null;
