/**
 * (T1252) WHERE GL'S WORKER IS. GL 6 is ES modules only and starts its worker from a separate file it finds by its own
 * `import.meta.url`; inside Metro's bundle that names the bundle's folder, the worker 404s, and the map fetches each
 * archive's header and never a tile (the "pmtiles fails on 6" of deps.md: the protocol was never the cause). The file
 * is copied from the installed package into the web's `public/` when Metro starts (`apps/mobile/gl-worker.js`), in a
 * folder named by GL's version and how the copy is written (T1819: `-old1`, for older browsers), so the page and the worker are always the same release and a cached old worker is never
 * paired with a new page. A missing file is GL's own "Worker failed to load" on the map's `error` event; the map then
 * draws no tile, so `useMapInstance` SAYS so on every map (`@app/core` `MAP_WORKER_FAILED_WORDS`) and REPORTS it once a
 * page as `MapWorkerMissing` (through the first map's `onError`, or `reportFailure` without one); a web export without
 * the file fails its build (`tools/web-shell.mjs`). GL uses the same words for any uncaught error INSIDE its worker, so a
 * worker crash is filed as `MapWorkerMissing` too.
 */
export const glWorkerUrl = (version: string) => `/maplibre-gl-${version}-old1/maplibre-gl-worker.mjs`;

/** GL's words when its worker file did not load (maplibre-gl `src/util/actor.ts` `createActors`). */
export const isGlWorkerMissing = (e: Error) => /^Worker failed to load\b/.test(e.message);

/** A file's PATH only (never its origin or host): one GL version stays one crash kind whichever origin served the page. */
const pathOf = (file: string): string => new URL(file, "https://x.invalid").pathname;

/**
 * What a worker's `error` event says. A script that threw fires an `ErrorEvent` (message, file, line); a file that did not load
 * or parse fires a plain `Event` with none of them. The crash kind hashes the message with numbers out, so the file is its path.
 */
export function workerEventWords(ev: Event): string {
  const E = (globalThis as { ErrorEvent?: typeof ErrorEvent }).ErrorEvent;
  if (typeof E === "function" && ev instanceof E) return `worker error event "${ev.message}" at ${pathOf(ev.filename)}:${ev.lineno}`;
  return "worker error event with no details: the file did not load or parse";
}

/**
 * (T1375) WHY IT DID NOT LOAD. GL fires "Worker failed to load" for any `error` event of its worker and drops the event, so
 * the report could not tell a blocked or failed load, a browser that cannot run a module worker (GL 6 starts one), or an
 * error inside the worker. When GL says it, the page starts the same worker once itself, as a module, and says what the
 * worker's own `error` event holds (message, file, line) and whether the browser took the `type: "module"` option.
 * Resolves with those words; never throws, never waits longer than `ms`.
 */
export function probeGlWorker(url: string, ms = 4000): Promise<string> {
  const W = (globalThis as { Worker?: typeof Worker }).Worker;
  if (typeof W !== "function") return Promise.resolve("this browser has no Worker");
  let module = false;
  return new Promise((resolve) => {
    let w: Worker | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const done = (said: string) => {
      if (timer !== null) clearTimeout(timer);
      w?.terminate();
      resolve(`module workers ${module ? "read" : "not read"}; ${said}`);
    };
    try {
      w = new W(url, { get type() { module = true; return "module" as const; } });
    } catch (e) {
      done(`Worker constructor threw ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
      return;
    }
    w.onerror = (ev: Event) => done(workerEventWords(ev));
    timer = setTimeout(() => done(`no worker error event in ${ms} ms`), ms);
  });
}

/** The failure reported for it: one stable name per GL version, GL's error kept as the cause, `why` (`probeGlWorker`) in the words. */
export function glWorkerMissingError(cause: Error, version: string, why?: string): Error {
  const e = new Error(`GL's worker failed to load (${glWorkerUrl(version)})${why ? `: ${why}` : ""}`, { cause });
  e.name = "MapWorkerMissing";
  return e;
}
