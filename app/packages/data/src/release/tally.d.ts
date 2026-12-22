import type { BgJob } from "./bgDownload";
/** A byte count as a platform hands it: a number, or (iOS, an Int64 through expo) a BigInt. Below 0: not known yet. */
export type Bytes = number | bigint;
/**
 * One file's bytes had, 0..`size`. A count below 0 is the platforms' "not known yet" (-1 before the server said): none
 * had yet. A count that is not a number at all is a defect of the feeder and is thrown, never shown as a figure.
 */
export declare function had(n: Bytes, size: number): number;
/** THE SUM: every file's bytes had, each held to its size, the whole to `of`. */
export declare function bytesHad(files: readonly {
    n: Bytes;
    size: number;
}[], of: number): number;
/** What the device holds of a big file before its turn: the finished file's size, its `.part`, its system download. */
export interface Look {
    file: number;
    part: number;
    job: BgJob | null;
}
/**
 * What of a big file of `size` bytes a `Look` says is down. The finished file in place (`size` bytes) is all of it; a
 * live system job is its own count (the downloader writes elsewhere, and its file replaces the `.part` when claimed);
 * a job that failed or whose file is gone is fetched again from nothing (`bgDownload` queues it again); no job: the
 * `.part` the app's own transfer resumes from.
 */
export declare function lookHad(l: Look, size: number): Bytes;
/**
 * One install's running figure. `set` a file's latest count (it replaces the last one); `real` is the sum as it is
 * (what decides the last byte is down); `shown` is what the bar says: never above `of`, and never back within the run
 * (a transfer that starts a file again holds the figure until it has caught up).
 */
export declare function downloadTally(total: number): {
    set(key: string, n: Bytes, size: number): void;
    real: () => number;
    /** (T1447) the sum to reach grew: a patch that failed is followed by its whole archive */
    grow(by: number): void;
    shown(): number;
};
