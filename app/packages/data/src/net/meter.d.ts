/**
 * (T254) THE APP'S OWN NETWORK METER: bytes per second over the app's real downloads (release files, the synopsis), so
 * low-bandwidth mode follows the link the reader actually has — not what the platform claims (Chrome says "4g" on a
 * throttled line; a phone's "LTE" can be one bar).
 *
 * WIRE BYTES, NOT FILE BYTES: a release file is gzip on the wire and the browser may hand over the decoded body, three
 * times the size; the caller scales each chunk to the wire (`fetch.ts` `wireScale`) before it reaches the meter.
 *
 * THE RATE is the bytes that arrived in the last `WINDOW_MS`, over the time in that window when at least one download
 * was in flight (so idle time is not counted as slowness, and two downloads at once are one link, not two). A window
 * needs `MIN_BUSY_MS` of downloading to say anything; until then the last rate stands (null: never measured). A stall —
 * downloads in flight and nothing arriving — reads as a rate near nothing, which is what the reader is getting.
 */
export declare const WINDOW_MS = 8000;
export declare const MIN_BUSY_MS = 2000;
export interface NetMeter {
    /** A download began; returns its handle. */
    start(): number;
    /** `wireBytes` more arrived on download `h`. */
    chunk(h: number, wireBytes: number): void;
    /** Download `h` ended (done, failed or cancelled). */
    end(h: number): void;
    /** The measured rate, bytes per second; null: never measured. */
    bps(): number | null;
    /** Every change of the rate (at most once a second); returns the unsubscribe. */
    subscribe(on: () => void): () => void;
}
export declare function createNetMeter(o?: {
    now?: () => number;
    notifyEveryMs?: number;
}): NetMeter;
