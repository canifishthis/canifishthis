import type { PartFill, PartFs } from "./install";
/** One of this app's downloads, as the platform's downloader reports it. `total` is -1 until the server said. */
export interface BgJob {
    id: number;
    url: string;
    status: "pending" | "running" | "paused" | "done" | "failed";
    /** the platform's reason code (why paused / why failed) */
    reason: number;
    bytes: number;
    total: number;
    /** queued to use mobile data (false: waits for an unmetered network) */
    metered: boolean;
    /**
     * its file is on disk. A "done" job without one is stale: the app's data was cleared (the file with it) while the
     * system kept its record of the job — it is queued again, never claimed.
     */
    present?: boolean;
}
/** The platform's downloader (Android: `BgDownload`, the system's DownloadManager). */
export interface BackgroundNative {
    jobs(): Promise<BgJob[]>;
    /** `name`: its file in the downloader's folder; `title`/`text`: the notification's two lines. */
    enqueue(url: string, name: string, title: string, text: string, metered: boolean): Promise<number>;
    remove(id: number): Promise<void>;
    /** Move a finished job's file onto `toUri` (replacing it) and forget the job. */
    claim(id: number, toUri: string): Promise<void>;
    /** The sha256 (hex) of a file, natively. */
    sha256(uri: string): Promise<string>;
    /** (Android 13+) may the app notify — the system's download notification shows only then */
    notificationsAllowed?(): Promise<boolean>;
    /** Ask for it (the system's dialog); resolves whether it was granted. */
    askNotifications?(): Promise<boolean>;
}
/**
 * A file to queue: its absolute url, what it is (the notification says), its size and where it is installed. `whole`:
 * (T912) a data file — fetched whole by `fetch` (its body may come gzip or decoded, so its length is not known ahead).
 */
export interface BgItem {
    url: string;
    file: string;
    bytes: number;
    path: string;
    whole?: boolean;
}
export interface Background {
    /** Enqueue every file not yet in place; `metered`: may they use mobile data (false: they wait for Wi-Fi). */
    queue(items: BgItem[], metered: boolean): Promise<void>;
    /** The `PartFill` that waits on (or starts) a file's job and claims it onto the `.part`. */
    fill: PartFill;
    /** (T912) A data file's verified bytes, from its system job (queued now when it was not); (T1310) never in the app. */
    fetch(url: string, expect: {
        bytes: number;
        sha256: string;
    }): Promise<Uint8Array>;
}
interface BackgroundOptions {
    /** how often a job is polled */
    pollMs?: number;
    /** how often a FAILED job (or one of the wrong size, or gone) is queued again before the install fails */
    tries?: number;
    /** (T756) how long a kept Wi-Fi-only job may sit paused while mobile data is allowed before it is queued to use it */
    wifiWaitMs?: number;
    /**
     * (T760) how long a job may sit pending, or paused for a reason that is not a wait for a network, with no new byte,
     * before it is removed and queued again. Ten minutes: the downloader's own back-off after read errors is believed to
     * wait up to ~8 minutes before a try, and a removed job's bytes are lost (it cannot be resumed).
     */
    stuckMs?: number;
    /** (T760) how many such re-queues of one file before the install fails */
    stuckTries?: number;
}
export declare function background(bg: BackgroundNative, fs: PartFs & {
    uri(path: string): string;
    read(path: string): Promise<Uint8Array>;
}, o?: BackgroundOptions): Background;
export {};
