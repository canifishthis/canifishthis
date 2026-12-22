/**
 * (T211 part 2) THE LIVE DFO SALMON FEED, over HTTP: `{base}/index.json` (`dfo-feed/3`, `pipeline/regs/dfo_salmon/
 * live.py`) — the local tile server's `/feeds/dfo/` in dev, R2's `feeds/dfo/` in production, the same bytes.
 *
 * THE LAST CAPTURE IS KEPT (owner 2026-10-27). Every feed this device reads whole is written to `store` (a small file on
 * a phone, a browser storage key on the web); offline, or when the fetch fails, the last capture answers — with its own
 * time on the card. Only a device that has never captured one reads the release's salmon file alone. A capture that is
 * not a whole `dfo-feed/3` is never kept and never read.
 *
 * Asked once per `ttlMs` (the publisher runs every 6 h in season); every answer resolves, never rejects.
 *
 * (T521) ONE LOAD PATH for DFO's places no curated location knows: when the index counts any (`unplaced`), its
 * `unplaced.json` is read beside it, in the same fetch, and kept in the same capture (`unplacedRows`). A failed read
 * is reported (`reportFailure`) and the feed answers without the rows — the card's feed line says how many could not
 * be read (`salmonFeedLine`), never an empty list passed off as none.
 */
import type { Region } from "../pack.generated";
import { type FeedGate, type SalmonFacts, type SalmonFeed } from "@app/core";
export interface SalmonFeedStore {
    read(): string | null;
    write(text: string): void;
}
export interface SalmonFeedSource {
    /** The newest feed: fetched now, else the last captured, else null. */
    latest(): Promise<SalmonFeed | null>;
    /**
     * (T231) The update service fetched a changed feed whole: take it (kept as the capture, answered from now on without a
     * fetch). Throws when it is not a whole `dfo-feed/3`: nothing is changed.
     */
    offer?(text: string): void;
    /** (T231) Bumped by every feed taken (`offer`): what holds an answer built from the feed asks again when it moves. */
    version?(): number;
}
export declare const SALMON_FEED_TTL_MS: number;
export declare function httpSalmonFeed(base: string, store?: SalmonFeedStore, fetchImpl?: typeof fetch, opts?: {
    ttlMs?: number;
    now?: () => number;
    /** (T676 item 2) refuses an index newer than this app: the capture answers */
    gate?: FeedGate;
}): SalmonFeedSource;
export declare function withLiveSalmon<L extends {
    salmon(regions?: readonly Region[]): Promise<SalmonFacts | null>;
}>(loader: L, feed?: SalmonFeedSource): L;
