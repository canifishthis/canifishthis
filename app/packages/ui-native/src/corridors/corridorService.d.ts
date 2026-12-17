/**
 * (T1549) THE BACKGROUND JOB THE SHELL HANDS DOWN: Android 14+'s `bg-download` module (a user-initiated data transfer job, no
 * foreground service) keeps a satellite download going after the reader leaves the app (the shell wires it, `apps/mobile/src/corridorService.native.ts`: ui-native never names
 * a native module). None on the iPhone or Android 13 and older (the module takes the calls and does nothing there): a download resumes when the app opens. `.web.ts` holds nothing: no corridors on the
 * web (owner 2026-12-05), by file (AGENTS 34a).
 */

/** What the shade shows while a download runs (`update` carries the same). `timeout*`: said if Android stops the job. */
export interface ServiceNotice { title: string; text: string; percent: number | null; timeoutTitle: string; timeoutText: string }

/** (T1549) The phone's background job for a download (Android's `bg-download` module, handed down by the app shell;
 *  none on the iPhone or the web). Calls are fire-and-forget: they never wait on the engine. */
export interface DownloadService {
  start(n: ServiceNotice): Promise<void>;
  update(n: ServiceNotice): Promise<void>;
  /** the end, as a notice that stays: saved / not finished */
  finish(n: { title: string; text: string }): Promise<void>;
  fail(n: { title: string; text: string }): Promise<void>;
  /** the end with no notice (a Stop, a Wi-Fi hold) */
  stop(): Promise<void>;
  /** (T1549, 1.0.1) the end of the bar with a notice that waits: the download is held for Wi-Fi (Android: the job ends, the notice stays until a start, an end or a stop) */
  hold(n: { title: string; text: string }): Promise<void>;
  /** Android 13+: ask to show notices, once (the module remembers it asked); never throws on a refusal */
  askNotifications(): Promise<void>;
}

/** the shell sets it once at start (null: none) */
export declare function setCorridorService(s: DownloadService | null): void;

/** what the saver asks for at each call (read late: the shell sets it after this module loads) */
export declare const corridorService: () => DownloadService | null;
