/**
 * (T1549) THE FOREGROUND SERVICE FOR A SATELLITE DOWNLOAD (modules/bg-download, Android): while a corridor downloads, a
 * service of type dataSync keeps the app's process alive after the reader leaves or swipes the app away, with a bar in
 * the notification shade (owner 2026-12-13 "android full, iphone resume"). Refused notifications hide only the notice:
 * the service, and the download, go on. `null` on the iPhone, the web and an old client (a download then resumes on open).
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
  fgStop?(): Promise<void>;
  askNotificationsOnce?(): Promise<boolean>;
}>("BgDownload");

/** a percent for the native side: -1 is "not known yet" (a bar that moves by itself) */
const pct = (p: number | null): number => p ?? -1;

export const corridorService: DownloadService | null = native?.fgStart ? {
  start: (n) => native.fgStart!(CORRIDOR_NOTICE_WORDS.channel, n.title, n.text, pct(n.percent), n.timeoutTitle, n.timeoutText),
  update: (n) => native.fgUpdate!(n.title, n.text, pct(n.percent)),
  finish: (n) => native.fgFinish!(n.title, n.text),
  fail: (n) => native.fgFail!(n.title, n.text),
  stop: () => native.fgStop!(),
  askNotifications: async () => { await native.askNotificationsOnce?.(); },
} : null;
