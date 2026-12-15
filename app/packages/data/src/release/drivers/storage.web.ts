/** (T1582) The web reads no folders: see `storage.d.ts`. */
import type { PhoneStorage } from "@app/core";

export const readPhoneStorage: (() => PhoneStorage) | null = null;
