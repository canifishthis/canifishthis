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
import { type GuardAnswer, type MapGuardView } from "@app/core";
export interface MapGuardStoreText {
    read(): string | null;
    write(text: string): void;
}
/** a new install (nothing kept) waits at most this long for the first answer before it draws the map */
export declare const MAP_GUARD_FIRST_WAIT_MS = 3000;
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
export declare function createMapGuard(o: {
    /** the worker's `POST /map/start`; null: none (the web, a build with no worker): everything stays on */
    url: string | null;
    fetch: Fetch;
    id: string;
    store: MapGuardStoreText;
    now?: () => number;
    everyMs?: number;
    firstWaitMs?: number;
    /** nothing kept yet: is this phone already an install from before the guard (it has used the app: a first-run notice accepted)? */
    hadBefore?: () => boolean;
}): MapGuard;
export {};
