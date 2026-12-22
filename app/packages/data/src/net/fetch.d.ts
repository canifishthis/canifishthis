/**
 * (T254) A DOWNLOAD THAT SURVIVES A BAD LINE: per-size timeouts, retries with backoff, and resume from where it stopped.
 *
 *   TIMEOUTS     `timeoutsFor` (policy.ts): no response within `firstByteMs`, or no new byte for `stallMs`, cuts the try;
 *                so does the whole-file limit. A body that keeps arriving, however slowly, is never cut by the stall rule.
 *   RETRIES      a cut, a network error, a 5xx / 408 / 429 is tried again after `backoffMs`, up to `attempts` tries. A
 *                4xx is an answer, not a failure of the line: thrown at once. While the device says it is OFFLINE the
 *                next try waits for it to come back (`waitOnline`) instead of spending its tries on a dead line — so a
 *                page that asked while the line was down fills itself in when it returns.
 *   RESUME       the bytes a cut try received are kept, and the next try asks for the rest (`Range: bytes=N-`) — only
 *                when the body is the stored bytes themselves (`resumable(head)`: the caller knows the file's first
 *                bytes, e.g. gzip's magic or "%PDF"). A body the browser decoded on the way (`Content-Encoding: gzip`)
 *                has no offsets the server knows, so it starts again from 0. A server that answers a Range with 200
 *                sends the whole file: the kept bytes are dropped. The caller verifies the result (sha256, P10): a
 *                resumed file that is wrong is never accepted.
 *   NOT BLOCKING every wait is a timer and every try is abortable (`signal`): nothing here holds the UI.
 *   THE CUT IS THIS FILE'S OWN (T760): every wait on the transport (the response, a chunk, the whole body) is raced
 *                against the try's abort, and a cut body's reader is cancelled. A cut used to rely on the transport
 *                honouring the signal it was handed; `shareFetch` runs the request under its own, and React Native's
 *                HTTP client has no read timeout, so a body that stalled after its headers was never cut: the timers
 *                fired, nothing moved, and a first install sat on one small file for ever, without a word.
 *
 * The meter (`meter.ts`) is told every chunk, scaled to the wire (`wireScale`), so the app's measured rate is the link's.
 */
import { type Timeouts } from "./policy";
import type { NetMeter } from "./meter";
export declare class NetError extends Error {
    readonly kind: "timeout" | "stalled" | "network" | "http" | "offline";
    readonly status: number | null;
    readonly attempts: number;
    /** (T368) the line, not a defect — offline, dropped, timed out — is shown, never reported (core `isEnvironment`); an
     *  HTTP answer (a 404, a 500) is the server's and is reported */
    readonly environment: boolean;
    constructor(message: string, kind: "timeout" | "stalled" | "network" | "http" | "offline", status?: number | null, attempts?: number);
}
export interface ResilientOptions {
    fetchImpl?: typeof fetch;
    /** about how many bytes arrive on the wire (the timeouts are sized by it); null: unknown */
    wireBytes?: number | null;
    signal?: AbortSignal;
    /** bytes received so far in all, and the expected total when known (Content-Length, else `wireBytes`) */
    onProgress?: (loaded: number, total: number | null) => void;
    meter?: NetMeter | null;
    /** body bytes → wire bytes for the meter (a decoded gzip body is larger than what crossed the line); default 1 */
    wireScale?: (res: Response, head: Uint8Array) => number;
    /** whether a body that starts with `head` is the stored file itself (so a Range into it means what it says) */
    resumable?: (head: Uint8Array) => boolean;
    attempts?: number;
    /** the limits (default `timeoutsFor(wireBytes)`) */
    limits?: Timeouts;
    /** resolves when the device is online again; absent: the device is never known to be offline */
    waitOnline?: (signal?: AbortSignal) => Promise<void>;
    isOnline?: () => boolean;
    /** extra request headers (the app version, T251) */
    headers?: Record<string, string>;
    /** fetch init beyond headers / signal (e.g. `cache: "force-cache"`) */
    init?: RequestInit;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
    rand?: () => number;
    /** an event per retry, for the Updates log (T251) */
    onRetry?: (e: {
        attempt: number;
        waitMs: number;
        why: string;
        resumeAt: number;
    }) => void;
}
export declare const sleepFor: (ms: number, signal?: AbortSignal) => Promise<void>;
/** Download `url` whole, through cuts, stalls and drops; throws `NetError` (or the abort) when it cannot. */
export declare function fetchResilient(url: string, o?: ResilientOptions): Promise<Uint8Array>;
/**
 * (T254) A SMALL JSON FILE over a bad line (the gauge feed's index and station files): the response and its body within
 * `limits.totalMs`, else the try is cut; tried `attempts` times with backoff. A 4xx answers at once (`{ status }`, not an
 * error: a 404 means "not transmitting"); a dead line throws `NetError`. The body is read with `res.json()`, so any
 * fetch that answers JSON will do. (T741) `headers` are sent as given (a conditional GET's `If-None-Match`: its 304 is a
 * `{ ok: false, status: 304 }` answer); a 200 carries the origin's `ETag` (null when none was sent).
 */
export declare function fetchJsonResilient<T>(url: string, o?: {
    fetchImpl?: typeof fetch;
    attempts?: number;
    limits?: Timeouts;
    cache?: RequestCache;
    headers?: Record<string, string>;
    sleep?: (ms: number) => Promise<void>;
    rand?: () => number;
}): Promise<{
    ok: true;
    value: T;
    etag: string | null;
} | {
    ok: false;
    status: number;
}>;
