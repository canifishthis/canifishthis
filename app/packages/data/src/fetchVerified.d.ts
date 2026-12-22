export declare class VerifyError extends Error {
}
/** Decode a gzip member if `bytes` is one, else return them unchanged. */
export declare function ungzip(bytes: Uint8Array): Uint8Array;
/** Hold fetched bytes to the manifest's `{bytes, sha256}`: the raw file, or throw naming the difference. */
export declare function verify(url: string, body: Uint8Array, expect: {
    bytes: number;
    sha256: string;
}): Uint8Array;
/** (T287) `ungzip` a slice at a time, the screen's turn between (a 2 MB member inflates for ~0.1–0.3 s on a phone). */
export declare function ungzipAsync(bytes: Uint8Array, slice?: number): Promise<Uint8Array>;
/** (T1584) gzip `bytes` a slice at a time (fflate's default level, 6), the screen's turn between: `ungzipAsync`'s twin, for
 *  a capture kept gzipped on a phone (`spots/runTimingStore.native.ts`). */
export declare function gzipAsync(bytes: Uint8Array, slice?: number): Promise<Uint8Array>;
/** (T287) `verify` without holding the JS thread: the same checks, the same errors, a slice at a time. */
export declare function verifyAsync(url: string, body: Uint8Array, expect: {
    bytes: number;
    sha256: string;
}): Promise<Uint8Array>;
export declare function fetchVerified(url: string, expect: {
    bytes: number;
    sha256: string;
}, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<Uint8Array>;
