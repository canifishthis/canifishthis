import { type ResilientOptions } from "./fetch";
import type { FetchPriority } from "./policy";
import type { Net } from "./index";
/** gzip's first two bytes: the body is the stored `.gz` itself (not decoded on the way), so a Range means what it says */
export declare const isGzip: (head: Uint8Array) => boolean;
export interface VerifiedVia {
    net: Net;
    /** the activity / gate key (the release file's name) */
    key: string;
    priority: FetchPriority;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
    /** (T866) the try's timeouts and the backoff's wait, as `fetchResilient` takes them (default: by size; a real wait) */
    limits?: ResilientOptions["limits"];
    sleep?: ResilientOptions["sleep"];
}
/**
 * (T256 item 4) THE SAME DOWNLOAD WITHOUT AN APP `Net` (a phone's first install, `install.native.ts`): per-size timeouts,
 * retries with backoff, Range resume of a stored gzip body, then `verify`; bytes that do not verify are fetched once
 * more whole, then refused. `isOnline` / `waitOnline`: an offline spell is waited out instead of spending tries.
 */
export declare function fetchVerifiedResilient(url: string, expect: {
    bytes: number;
    sha256: string;
}, o?: Pick<ResilientOptions, "fetchImpl" | "signal" | "isOnline" | "waitOnline" | "sleep" | "rand" | "onRetry" | "onProgress">): Promise<Uint8Array>;
export declare function fetchVerifiedVia(url: string, expect: {
    bytes: number;
    sha256: string;
}, o: VerifiedVia): Promise<Uint8Array>;
