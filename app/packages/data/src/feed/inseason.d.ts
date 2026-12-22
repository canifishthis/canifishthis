/**
 * (T230) THE PROVINCIAL IN-SEASON CHANGES, over HTTP: `{base}/index.json` (the T225 worker's `inseason-feed/1`) and
 * `{base}/matches.json` (`inseason-links/4`, ONE file for every release, T673; `pipeline.regs.inseason.publish`) — the local tile server's
 * `/feeds/inseason/` in dev, R2's `feeds/inseason/` in production, the same bytes.
 *
 * THE LAST CAPTURE IS KEPT, as for the DFO feed: every whole pair this device reads is written to `store`; offline, or
 * when a fetch fails, the last capture answers. A feed fetched without its links (links missing or unreadable) is
 * kept with the captured links, never with none: an outage of one file must not turn matched changes into the
 * "not on the map yet" notice. Asked once per `ttlMs`; every answer resolves, never rejects.
 */
import { type FeedGate, type InSeasonFeed, type InSeasonLinks } from "@app/core";
export interface InSeasonStore {
    read(): string | null;
    write(text: string): void;
}
export interface InSeasonData {
    readonly feed: InSeasonFeed;
    readonly links: InSeasonLinks | null;
}
export interface InSeasonSource {
    /** The newest pair: fetched now, else the last captured, else null. */
    latest(): Promise<InSeasonData | null>;
    /** (T231) The update service saw the feed move: forget what is held, so the next `latest()` fetches the pair. */
    refresh?(): void;
    /**
     * (T548) The update service's apply: the index it fetched, THROWING when it is not a readable `inseason-feed/1` (a
     * format bump; T548 item 4: a row the app cannot read is dropped, not the feed) — so the service shows and reports it and does not mark the feed seen —
     * else as `refresh`.
     */
    offer?(text: string): void;
    /**
     * (T700) Why the newest fetch could not be READ (an index in a format this app does not read), or null: the inbox
     * shows a line for it (`INBOX_WORDS.failure`) while the capture answers. Offline is not one. It is also reported.
     */
    failure?(): string | null;
    /** (T548 L5) the newest fetch was refused for its ROWS (more than half unreadable): how many of how many; else null */
    failureRows?(): {
        readonly unread: number;
        readonly of: number;
    } | null;
}
export declare const INSEASON_TTL_MS: number;
export declare function httpInSeason(base: string, store?: InSeasonStore, fetchImpl?: typeof fetch, opts?: {
    ttlMs?: number;
    now?: () => number;
    /** (T676 item 2) refuses an index newer than this app: the capture answers */
    gate?: FeedGate;
}): InSeasonSource;
