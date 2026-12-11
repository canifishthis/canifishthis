/**
 * (T1386, owner 2026-12-11) THE PHONE'S HALF OF THE MAPBOX USAGE GUARD. Mapbox bills a monthly user for VIEWING a map, so
 * before a phone map is drawn the app tells our worker it is starting one (`POST <url>`, app/workers/feeds src/mapguard.ts)
 * and keeps the answer: the owner's switch (`@app/core` `mapGuardView` turns it into what is allowed).
 *
 *   WHAT IS SENT: {id} and, once true, {had: true} (this phone has drawn a map before, or was installed before this guard;
 *   so a step 2 that "keeps current users' maps" keeps theirs even where the worker never saw them) — the random install id the app already makes (`@app/ui` `installId`, the one a crash or problem
 *   report carries): 16 hex characters made from nothing about the phone or the person. Never a location, a water, a spot,
 *   a search, a device or advertising id. The worker keeps a salted hash of it (the privacy page says how long).
 *   THE LAST ANSWER IS KEPT on the phone (`store`): offline, or with the worker down, the phone goes on with it. No answer
 *   at all (a first run, offline) means everything on: a broken worker never switches a map off. Asked at most every
 *   `everyMs` (30 min) unless forced; a failed ask changes nothing and is never reported (offline is the environment's).
 * Platform-free: the app hands in fetch, the id and a small text store.
 */
import { environmentError, GUARD_OPEN, mapGuardView, parseGuardAnswer, reportFailure, type GuardAnswer, type MapGuardView } from "@app/core";

export interface MapGuardStoreText { read(): string | null; write(text: string): void }

/** a new install (nothing kept) waits at most this long for the first answer before it draws the map */
export const MAP_GUARD_FIRST_WAIT_MS = 3_000;
const ASK_EVERY_MS = 30 * 60_000;

export interface MapGuard {
  /** what is allowed now (the kept answer, else everything) */
  view(): MapGuardView;
  /** the kept or latest answer, null before any */
  answer(): GuardAnswer | null;
  /** an answer is in or kept, or the first wait is over: the map may be drawn or held */
  settled(): boolean;
  /** a map was drawn: remembered for good (sent as `had`; a step-2 refusal never takes a map this phone has drawn) */
  drew(): void;
  /** tell the worker a map is about to start; resolves once the answer is in or the ask failed (never rejects) */
  start(force?: boolean): Promise<void>;
  /** told of every change of the view or of `settled`; returns the undo */
  subscribe(on: () => void): () => void;
}

type Fetch = (u: string, i?: RequestInit) => Promise<Response>;

export function createMapGuard(o: {
  /** the worker's `POST /map/start`; null: none (the web, a build with no worker): everything stays on */
  url: string | null; fetch: Fetch; id: string; store: MapGuardStoreText;
  now?: () => number; everyMs?: number; firstWaitMs?: number;
  /** nothing kept yet: is this phone already an install from before the guard (it has used the app: a first-run notice accepted)? */
  hadBefore?: () => boolean;
}): MapGuard {
  const now = o.now ?? Date.now;
  const everyMs = o.everyMs ?? ASK_EVERY_MS;
  let kept: GuardAnswer | null = null;
  let had = false;
  let fresh = true;   // no file yet: a first run of the guard
  try {
    const t = o.store.read();
    if (t) {
      fresh = false;
      const j = JSON.parse(t) as { step?: unknown; admitted?: unknown; at?: unknown; had?: unknown };
      kept = parseGuardAnswer({ ok: true, step: j.step, admitted: j.admitted }, Number(j.at) || 0);
      had = j.had === true;
    }
  } catch (e) { reportFailure(e); kept = null; }   // our own small file, unreadable: reported, the next ask replaces it
  if (fresh) { try { had = o.hadBefore?.() === true; } catch (e) { reportFailure(e); had = false; } }
  const save = () => { try { o.store.write(JSON.stringify({ ...(kept ? { step: kept.step, admitted: kept.admitted, at: kept.at } : {}), ...(had ? { had: true } : {}) })); } catch (e) { reportFailure(e); } };
  if (fresh) save();   // decided once: a later first-run notice never makes a new install look old
  let done = kept !== null || o.url === null;
  let last: number | null = null;
  let inflight: Promise<void> | null = null;
  const subs = new Set<() => void>();
  const tell = () => { for (const f of [...subs]) f(); };
  const ask = async (): Promise<void> => {
    // offline or the worker unreachable is the environment's (`reportFailure` filters it: shown nowhere, never reported); the kept answer stands
    let res: Response;
    try { res = await o.fetch(o.url!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(had ? { id: o.id, had: true } : { id: o.id }) }); }
    catch (e) { reportFailure(e instanceof Error ? environmentError(e) : e); return; }
    if (res.status < 200 || res.status >= 300) return;   // 429 / 503 / 5xx: the worker is busy or down: the kept answer stands
    try {
      const a = parseGuardAnswer(await res.json(), now());
      if (!a) { reportFailure(new Error("the map guard's answer is not one")); return; }
      kept = a;
      save();
    } catch (e) { reportFailure(e); }   // an answer that does not read: reported (everything stays on, as with no answer)
  };
  const settle = () => { if (!done) { done = true; tell(); } };
  return {
    // a step-2 refusal never takes a map this phone has drawn (the worker admits such a phone too; this holds when it could not say so)
    view: () => (kept ? mapGuardView(kept.step === 2 && had ? { step: 2, admitted: true } : kept) : GUARD_OPEN),
    drew() { if (!had) { had = true; save(); } },
    answer: () => kept,
    settled: () => done,
    subscribe: (on) => { subs.add(on); return () => { subs.delete(on); }; },
    start(force = false) {
      if (!o.url) return Promise.resolve();
      if (inflight) return inflight;
      if (!force && last !== null && now() - last < everyMs) return Promise.resolve();
      last = now();
      const was = kept;
      const wait = o.firstWaitMs ?? MAP_GUARD_FIRST_WAIT_MS;
      let timer: ReturnType<typeof setTimeout> | undefined;
      if (!done) timer = setTimeout(settle, wait);     // a first run with no answer waits only this long, then draws
      inflight = ask().then(() => {
        if (timer) clearTimeout(timer);
        const changed = kept?.step !== was?.step || kept?.admitted !== was?.admitted;
        if (!done) done = true;
        if (changed || was === null) tell();
      }).finally(() => { inflight = null; });
      return inflight;
    },
  };
}
