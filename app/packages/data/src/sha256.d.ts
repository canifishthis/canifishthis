/**
 * SHA-256 fed in pieces (P11): the native install verifies a 531 MB tile archive by reading it off disk in chunks, which
 * a one-shot hash over a whole `Uint8Array` cannot do on a phone. `sha256Hex` is this class over one piece.
 */
export declare class Sha256 {
    private readonly h;
    private readonly block;
    private readonly w;
    private fill;
    private length;
    private done;
    update(data: Uint8Array): this;
    /** The digest, as 64 lowercase hex digits. Ends the hash. */
    hex(): string;
    /**
     * (T741) One 64-byte block. The 64 rounds run eight at a time with the working variables RENAMED instead of moved (the
     * classic unrolling: no eight-way shuffle per round), Ch and Maj in their short forms, and every word kept in an
     * Int32Array: an interpreter (Hermes has no JIT) pays per operation, and a Uint32 read above 2^31 is a double.
     */
    private compress;
}
/** The SHA-256 of `data`, as 64 lowercase hex digits. */
export declare function sha256Hex(data: Uint8Array): string;
/** (T287) How much one turn of `sha256HexAsync` hashes: ~20 ms of the JS thread on Hermes (~12 MB/s, T272). */
export declare const HASH_SLICE: number;
/** (T287) The test bed's "before" build (`EXPO_PUBLIC_T287_BEFORE=1`): every hash and inflate in one go, as before. */
export declare const oneShot: () => boolean;
/**
 * (T287) `sha256Hex` that never holds the JS thread for long: a slice at a time, the screen's turn between. A release
 * file is up to ~6 MB; hashed in one go on a phone that is a ~0.5 s freeze, felt as the app hanging when a download
 * finishes. Same answer as `sha256Hex`.
 */
export declare function sha256HexAsync(data: Uint8Array, slice?: number): Promise<string>;
