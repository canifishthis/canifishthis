/**
 * (T1330) THE APP RESTARTS ITSELF, WATCHED. A downloaded data release is put in use by starting the app again (one fresh
 * JS context: every reader opens on the new release), and the development switches (environment, channel) are applied
 * the same way. The phone's reload (`expo` `reloadAppAsync`) returns quietly when it cannot reload (no activity, no
 * host), so the restart is WATCHED: still running `RESTART_WATCH_MS` later, the app did not restart — that is reported
 * (W46) and `stuck` is told, which shows the reader "close and reopen". A reload that rejects is the same failure, at once.
 * Platform-free: the platform's reload is handed in (`apps/mobile` `envStore.native.ts`).
 */
import { reportFailure } from "./failure";

/** How long a restart may take before the app, still running, says it did not restart. */
export const RESTART_WATCH_MS = 5000;

/** Ask `reload`; report and tell `stuck` if this JS context is still alive `ms` later (or the reload rejected). */
export function watchRestart(reload: () => Promise<void>, stuck: (e: Error) => void, ms = RESTART_WATCH_MS): void {
  let said = false;
  const fail = (e: Error) => {
    if (said) return;
    said = true;
    clearTimeout(timer);
    reportFailure(e);
    stuck(e);
  };
  const timer = setTimeout(() => fail(new Error(`restart: the app was still running ${ms} ms after it asked to restart`)), ms);
  reload().catch((e: unknown) => fail(new Error(`restart: the reload was refused: ${e instanceof Error ? e.message : String(e)}`,
                                                { cause: e })));
}
