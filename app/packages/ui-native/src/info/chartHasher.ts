/**
 * (T1911) The phone's native module, handed down by the app (ui-native names no native module): its sha256 checks a saved region's file
 * without holding the screen. Null: a build without it, or the web.
 */
import type { BackgroundNative } from "@app/data/release";

let native: BackgroundNative | null = null;
export function setChartHasher(m: BackgroundNative | null): void { native = m; }
export const chartHasher = (): BackgroundNative | null => native;
