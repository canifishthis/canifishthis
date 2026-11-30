/**
 * (T232) The shared declaration for `./envStore`: a development build's run-time choice of data environment, kept on
 * the device and read SYNCHRONOUSLY at start (`config.ts` resolves the endpoints before anything renders). Bundlers
 * pick by platform extension, TypeScript does not.
 */
export declare const envStore: { read(): string | null; write(env: string): void /* throws when the write fails (T423) */ };

/** (T251) The update channel (`live` / `test`), kept the same way. */
export declare const channelStore: { read(): string | null; write(channel: string): void };

/**
 * (T1330) START THE APP AGAIN: a new environment or channel choice is read, and a downloaded data release is put in use
 * (one fresh JS context). The web reloads the page. A phone (every build, a release build included) asks `expo`'s
 * `reloadAppAsync`, watched (core `watchRestart`): still running after `RESTART_WATCH_MS`, or refused, it is reported and
 * `stuck` is told (the caller shows "close and reopen"). Only in the foreground: asked from the background it is refused
 * (reported, `stuck` told) — the activity may be gone. False: not asked.
 */
export declare function restart(stuck?: (e: Error) => void): boolean;
