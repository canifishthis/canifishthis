/**
 * (T1549) THE BACKGROUND JOB FOR A SATELLITE DOWNLOAD (modules/bg-download, Android 14+): while a corridor downloads, a
 * user-initiated data transfer job (no foreground service; owner 2026-12-14 "lets switch it please. older phones can
 * just have the download resume when phone opens") keeps the app's process alive after the reader leaves the app, with a
 * bar in the notification shade. On Android 13 and older the module's calls do nothing: the download goes on while the
 * app is open and resumes when it is opened. `null` on the iPhone, the web and an old client (a download then resumes on open).
 * Handed to the saver by `setCorridorService` (ui-native names no native module).
 */
import { requireOptionalNativeModule } from "expo";
import { CORRIDOR_NOTICE_WORDS } from "@app/core/corridor-notice-words";
import type { DownloadService } from "@app/ui-native";

const native = requireOptionalNativeModule<{
  fgStart?(channel: string, title: string, text: string, percent: number, timeoutTitle: string, timeoutText: string): Promise<void>;
  fgUpdate?(title: string, text: string, percent: number): Promise<void>;
  fgFinish?(title: string, text: string): Promise<void>;
  fgFail?(title: string, text: string): Promise<void>;
  fgHold?(title: string, text: string): Promise<void>;
  fgStop?(): Promise<void>;
  askNotificationsOnce?(): Promise<boolean>;
}>("BgDownload");

/** a percent for the native side: -1 is "not known yet" (a bar that moves by itself) */
const pct = (p: number | null): number => p ?? -1;

export const corridorService: DownloadService | null = native?.fgStart && native.fgHold ? {
  start: (n) => native.fgStart!(CORRIDOR_NOTICE_WORDS.channel, n.title, n.text, pct(n.percent), n.timeoutTitle, n.timeoutText),
  update: (n) => native.fgUpdate!(n.title, n.text, pct(n.percent)),
  finish: (n) => native.fgFinish!(n.title, n.text),
  fail: (n) => native.fgFail!(n.title, n.text),
  hold: (n) => native.fgHold!(n.title, n.text),
  stop: () => native.fgStop!(),
  askNotifications: async () => { await native.askNotificationsOnce?.(); },
} : null;
