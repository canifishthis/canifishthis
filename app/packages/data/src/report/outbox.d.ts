/**
 * (T237) THE REPORT OUTBOX — a problem report the reader sent, POSTed to the report endpoint (the feeds worker's
 * `POST /report`), or kept on the device and sent later. Platform-free: the store (localStorage / a file) and the
 * network's word are injected.
 *
 *   SEND      `send(p)`: POST now. 2xx → sent. Offline (by the device's word, or a network error), a 5xx, a 408 or a
 *             429 (too many from this address) → QUEUED, kept in the store, and sent by `flush()`. (T558 item 4) ONLY a
 *             400 or 413 carrying a JSON `error` body, which our worker sends, is a refusal for good (too big,
 *             malformed): said (`reportFailure`) and returned, never queued. Any other answer (a 401, 403, 404, an HTML
 *             page from a proxy or a gateway) is not our worker's word on this report: it stays queued.
 *   FLUSH     `flush()`: every queued report, oldest first; stops at the first one that cannot go yet. The update
 *             service (T231) calls it on each check and the moment the network comes back (`UpdateOptions.outbox`), so
 *             a report made offline goes out with the app's own retry, not a timer of its own.
 *   KEPT      (T558 item 4) a report refused for good while flushing, that no `send()` is waiting on (it was queued
 *             earlier, and the reader was told it would go later), is not dropped: it moves to `refused()`, with the
 *             worker's words, in a store of its own (`refusedStore`), until `dismiss(id)`. The reader's text is not lost.
 *   ONCE      a payload carries its own id (made on the device); the endpoint stores by id, so a report re-sent after an
 *             answer was lost is stored once.
 */
import { type ReportPayload } from "@app/core";
export interface ReportStore {
    read(): string | null;
    write(text: string): void;
}
export type ReportSendResult = {
    kind: "sent";
} | {
    kind: "queued";
    offline: boolean;
} | {
    kind: "refused";
    error: string;
};
/** (T558 item 4) a queued report the endpoint refused for good after the reader was told it would go later */
export interface RefusedReport {
    readonly report: ReportPayload;
    readonly error: string;
}
export interface ReportOutbox {
    send(p: ReportPayload): Promise<ReportSendResult>;
    /** Send what is queued, oldest first. Resolves with how many went. Never throws. */
    flush(): Promise<number>;
    /** Reports waiting on this device. */
    pending(): number;
    /** (T558 item 4) queued reports refused for good while flushing, oldest first: kept for the reader until dismissed */
    refused(): readonly RefusedReport[];
    dismiss(id: string): void;
    subscribe(on: () => void): () => void;
}
export declare function createReportOutbox(o: {
    url: string;
    store?: ReportStore;
    /** (T558 item 4) where reports refused while flushing are kept for the reader (none: kept for this run only) */
    refusedStore?: ReportStore;
    fetch?: typeof fetch;
    online?: () => boolean;
    /** (T291) a tool's build: every report it sends is tagged `test` (the staging worker stores those apart and ignores them) */
    test?: boolean;
}): ReportOutbox;
/** A report id: random, 16 hex characters (the endpoint's key; not a secret). */
export declare function reportId(rand?: () => number): string;
