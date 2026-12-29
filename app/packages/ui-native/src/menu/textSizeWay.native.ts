/**
 * (T2144) The phone's settings, as near the text size as the phone lets an app go: Android's Display page. An iPhone opens only
 * the app's own page in Settings.
 */
import { Linking, Platform } from "react-native";
import { reportFailure } from "@app/ui";
import { openAppSettings } from "../openLink";

export function openTextSize(): Promise<void> {
  if (Platform.OS !== "android") return openAppSettings();
  return Linking.sendIntent("android.settings.DISPLAY_SETTINGS").catch((e: unknown) => { reportFailure(e); return openAppSettings(); });   // a phone without that page
}
