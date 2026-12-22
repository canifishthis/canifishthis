/**
 * (T199) THE RUN TIMING, over HTTP: `{base}/index.json` (runtiming-index/1) and the two files it names — the runs and
 * the paint index — each fetched VERIFIED against the index's decoded bytes and sha256 (`fetchVerified`). The local tile
 * server's `/runtiming/` in dev, R2's `runtiming/` on the data origin; the same bytes. NOT the release.
 *
 * READ LAZILY: nothing is asked until `latest()` is (the Map tab's Run timing mode, first chosen). THE LAST CAPTURE IS
 * KEPT: every whole set this device reads is written to `store` (the files are a few MB: the web keeps them in the
 * Cache API, a phone in a file); offline, or when a fetch fails, the last capture answers. An index whose files are
 * the capture's is answered from the capture without fetching them again. Every answer resolves, never rejects.
 *
 * (T552 item 5) ASKED AGAIN, like the other feeds: once per `ttlMs` (`RUN_TIMING_TTL_MS`, the salmon feed's hour), and
 * a null answer (the first ask offline with no capture) is never held — the next `latest()` asks again, so a Runs tab
 * opened once with no signal fills when the signal is back, and a new release's run timing is read without a restart.
 *
 * (T552 item 6) THE DEVICE'S OWN ATLAS WINS. `runtiming/index.json` is one key bound to ONE atlas (the newest release's,
 * published before its pointer flips). Given `handles` (the section handles of the tiles this device draws), a capture
 * bound to them is never overwritten by an index bound to another atlas: it answers, said as the capture, until the
 * device takes that release. With no capture of its own atlas the new set is read as before (the tab says "out of date").
 */
import { RunTimingFacts, type FeedGate } from "@app/core";
/** Whole text under one name — async, because a few MB does not belong in localStorage. */
export interface RunTimingStore {
    read(): Promise<string | null>;
    write(text: string): Promise<void>;
}
export interface RunTimingData {
    readonly facts: RunTimingFacts;
    /** "live": fetched now; "capture": the last capture (offline, or the origin failed) */
    readonly from: "live" | "capture";
}
export interface RunTimingSource {
    /** The newest whole set: fetched now, else the last captured, else null. */
    /**
     * `handles`: the section handles of the tiles the device draws NOW, said by the asker (the one place that knows, in the same
     * render as the tiles); else the source's own `opts.handles`. `fresh`: skip the hour's hold (a sync found something new).
     */
    latest(ask?: {
        handles?: string | null;
        fresh?: boolean;
    }): Promise<RunTimingData | null>;
}
export declare function httpRunTiming(base: string, store?: RunTimingStore, fetchImpl?: typeof fetch, opts?: {
    ttlMs?: number;
    now?: () => number;
    handles?: () => string | null;
    /** (T676 item 2) refuses an index newer than this app: the capture answers */
    gate?: FeedGate;
}): RunTimingSource;
