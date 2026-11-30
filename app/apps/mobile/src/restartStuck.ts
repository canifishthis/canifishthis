/**
 * (T1330 review) WHERE A RESTART THAT DID NOT HAPPEN IS SAID. The restart (`./envStore` `restart`) reports it itself
 * (core `watchRestart`); the reader is told on the app's toast, which App.tsx hands in here, so the callers outside
 * React (`config.ts`: the environment and channel switches) tell the reader too. Before the app has drawn (no toast yet)
 * the line goes to the log: the failure was reported either way.
 */
let sink: ((line: string) => void) | null = null;

/** App.tsx: where the line is said (its toast); returns the undo. */
export function setRestartStuckSink(s: ((line: string) => void) | null): () => void {
  sink = s;
  return () => { if (sink === s) sink = null; };
}

/** A `stuck` handler that says `line` (core words) where the app shows it. */
export const sayStuck = (line: string) => (e: Error): void => {
  if (sink) sink(line);
  else console.warn(`[restart] ${line} (${e.message})`);
};
