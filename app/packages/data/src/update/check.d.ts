/** What was last seen of an object: its ETag (the origin's validator) and the sha256 of its bytes. */
export interface Seen {
    etag: string | null;
    sha256: string | null;
}
/** (T251) `status` (the HTTP answer; null when none came) and `got` (bytes received) for the Updates log. */
export type Checked = {
    kind: "unchanged";
    etag: string | null;
    status: number;
    got: number;
} | {
    kind: "changed";
    bytes: Uint8Array;
    etag: string | null;
    sha256: string;
    status: number;
    got: number;
} | {
    kind: "failed";
    error: string;
    offline: boolean;
    status: number | null;
};
export declare function checkObject(url: string, seen: Seen | null, fetchImpl?: typeof fetch, signal?: AbortSignal): Promise<Checked>;
