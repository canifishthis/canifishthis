import type { Manifest } from "../manifest";
import type { ReleaseFs } from "./install";
/** The raw bytes at a url (gzip decoded), or throw: nothing is verified here — the caller holds them to a digest. */
export type RawFetch = (url: string) => Promise<Uint8Array>;
export type AssetsBlock = NonNullable<Manifest["tiles"]["assets"]>;
/** `fetch` as a `RawFetch`: a body that is not 2xx throws. */
export declare function rawFetch(fetchImpl?: typeof fetch): RawFetch;
/** The manifest's `tiles.assets.files_sha256` of a file list (`assets.py` `files_sha256`), byte for byte. */
export declare function assetsDigest(files: Readonly<Record<string, string>>): string;
/** The on-disk folder of an assets block (`release/<url>`, ending in "/"). */
export declare const assetsDir: (a: Pick<AssetsBlock, "url">) => string;
/**
 * Install the assets folder `a` names into `assetsDir(a)`, every byte verified. `from`: the held set's assets folder
 * (files with the same sha are copied from it). Throws (a VerifyError naming the file) on any bytes that are not the
 * manifest's; what was placed before stays, verified, for the next attempt.
 */
export declare function installAssets(fs: ReleaseFs, raw: RawFetch, base: string, a: AssetsBlock, from?: string | null, onFile?: (done: number, of: number) => void): Promise<void>;
/**
 * (T919 c) Inflate a zlib stream (RFC 1950) a slice at a time, the screen's turn between (the live pack: 6.1 MB to 13 MB).
 * Throws a VerifyError on bytes that are not one whole zlib stream.
 */
export declare function unzlibAsync(bytes: Uint8Array, what: string, slice?: number): Promise<Uint8Array>;
/**
 * (T919 c) The members of an uncompressed ustar archive, in order: regular files only (what `write_pack` writes). Throws
 * a VerifyError on anything else — a link, a directory, a cut or padded-wrong archive — never a partial list.
 */
export declare function untar(b: Uint8Array): [string, Uint8Array][];
/**
 * (T919 c) Place the map assets from their pack at `packPath` (already held to the manifest's `pack` bytes + sha256 by the
 * download) into `assetsDir(a)`: its `assets.json` held to `files_sha256`, every member to its sha256 in it, and nothing
 * the list does not name (an extra, a missing or a doubled member is refused). The list is placed last, as
 * `installAssets` does: a folder with its assets.json is whole. Throws a VerifyError naming what is wrong.
 */
export declare function unpackAssets(fs: ReleaseFs, packPath: string, a: AssetsBlock, onFile?: (done: number, of: number) => void): Promise<void>;
