/**
 * (T1928, Dawson 2026-12-25: "Could we make it more robust too") GL'S WORKER FILE WAS LOST: ASK AGAIN. One lost file left every map of the
 * page empty until the reader loaded the page again. The file is asked for after a wait that grows (`AGAIN_MS`, and as soon as the device is back
 * online); once it comes, every map is taken down and made again. All of them are down at one moment on purpose: GL shares its workers between
 * maps, and lets go of the dead ones only when the last map has gone.
 *
 * At most three times a page: a worker that fails with its file there (a browser that cannot run it) is not a lost file.
 */
import * as maplibregl from "maplibre-gl";
import { AGAIN_MS } from "../water-read";
import { glWorkerUrl } from "./glWorker";

/** how often the maps are made again; how long all of them are down (GL removes a map after React has) */
export const REMAKES = 3, DOWN_MS = 100;

/** `round`: a map's key, one more each time; `down`: no map is drawn now. */
export interface Remake { readonly round: number; readonly down: boolean }

export function workerAgain(o: { url: () => string; ask: (url: string) => Promise<boolean>; waits?: readonly number[] }) {
  const waits = o.waits ?? AGAIN_MS;
  let now: Remake = { round: 0, down: false }, tries = 0, timer: ReturnType<typeof setTimeout> | null = null, asking = false, lost = false;
  const heard = new Set<() => void>();
  const set = (r: Remake) => { now = r; for (const f of [...heard]) f(); };
  const run = async () => {
    if (timer !== null) { clearTimeout(timer); timer = null; }
    if (asking || !lost) return;
    asking = true;
    const came = await o.ask(o.url());
    asking = false;
    if (!came) { wait(); return; }
    lost = false;
    set({ round: now.round, down: true });
    setTimeout(() => set({ round: now.round + 1, down: false }), DOWN_MS);
  };
  const wait = () => { timer = setTimeout(() => void run(), waits[Math.min(tries++, waits.length - 1)]); };
  return {
    /** a map of the page says that its worker did not load */
    lost(): void { if (lost || now.down || now.round >= REMAKES) return; lost = true; wait(); },
    online: (): void => { if (lost) void run(); },
    get: (): Remake => now,
    subscribe: (f: () => void): (() => void) => { heard.add(f); return () => { heard.delete(f); }; },
  };
}

/** Longer than this and the request hangs: it is given up and asked for again. */
export const ASK_MS = 120_000;
/** Whether the file came WHOLE: on a weak line its first bytes arrive and the rest is lost, and maps made anew on that would fail again. */
export const askWhole = (url: string): Promise<boolean> =>
  fetch(url, { signal: AbortSignal.timeout(ASK_MS) }).then(async (r) => { await r.arrayBuffer(); return r.ok; }).catch(() => false);

/** The page's own: one for all its maps. A file that does not come was reported by the map that missed it (`reportWorkerOnce`). */
export const pageWorker = workerAgain({
  url: () => glWorkerUrl(maplibregl.getVersion()),
  ask: askWhole,
});
globalThis.addEventListener?.("online", pageWorker.online);
