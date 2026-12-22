export declare class RegsBlobError extends Error {
    name: string;
}
/** The inflated bytes (exported for the codec test and T04's diagnostics). A raw blob comes back as is. */
export declare function inflateBlob(b: Uint8Array, dict: Uint8Array | null): Uint8Array;
/** A blob's JSON value. Throws RegsBlobError on a 0x02 blob with no dictionary, an empty blob, or bytes that are not JSON. */
export declare function unpackBlob(b: Uint8Array, dict: Uint8Array | null): unknown;
/** (T910) An inflated blob's JSON value (`unpackBlob`'s second half: the web inflates its rules off the page's thread). */
export declare function parseBlob(bytes: Uint8Array): unknown;
/**
 * UTF-8 → string without TextDecoder (Hermes has none). Chunked, never `String.fromCharCode(...hugeArray)`: the store's
 * statics inflate to ~200 KB. Same decoding as core statusIndex's private `utf8`, which stays core's own.
 */
export declare function utf8(b: Uint8Array): string;
