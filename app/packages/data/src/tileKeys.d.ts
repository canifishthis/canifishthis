/**
 * (T1446) THE TILE KEYS (`tile-keys`, format `tile-keys/1`, `pipeline/common/tile_keys.py`): the tiles' feature ids are
 * KEYS, append-only across tile builds, so a section added renumbers no other tile; the release's data keeps its dense,
 * water-ordered HANDLES. This file is the map between them, and the map engine's boundary is the one place it is read
 * (`@app/map` `tile-keys.ts`): a tapped or coloured feature's key becomes the handle every reader uses, and a handle's
 * state goes to its key's feature.
 *
 *   "BCTK" u8 1, 8 bytes section_handles, 8 bytes the key table's digest, then LEB128: handles, keys, runs, and per run
 *   its length and its first handle (0: a run of retired keys). Key 1 starts the first run; a run's keys name
 *   consecutive handles; every handle 1..handles is named by exactly one key.
 *
 * THE PAIR IS EXACT (rule 5): the tile version is `"<keys16>.<build>"` where `keys16` is the first 16 hex of this file's
 * sha256 (`tilesPaired`), and the file carries the release's section_handles (checked on decode). A file that does not
 * decode, names another release's handles, or does not name every handle exactly once is refused: a key resolved
 * through the wrong map is a wrong water's regulations shown, silently.
 */
import type { Manifest } from "./manifest";
export declare const TILE_KEYS_FILE = "tile-keys";
export declare class TileKeysError extends Error {
}
/** What the map engine's boundary needs: a feature's key -> its handle, a handle -> its feature's key (null: none). */
export interface TileKeysMap {
    /** The file's digest (`keys16`): the tile version's prefix. */
    readonly id: string;
    handle(key: number): number | null;
    key(handle: number): number | null;
}
/** Decode and check `tile-keys/1` against the release's `handles` (section_handles); `id` is the file's keys16. */
export declare function decodeTileKeys(b: Uint8Array, o: {
    handles: string;
    id: string;
}): TileKeysMap;
/**
 * THE SECTION NUMBERING the tiles' ids stand for (what every reader pairs on): tiles keyed by this release's
 * `tile-keys` stand for the release's own section_handles (the keys map onto them at the map's boundary); tiles with
 * no keys carry the handles themselves, as their version's prefix. A keyed prefix is never a handles value.
 */
export declare function tilesHandles(m: Pick<Manifest, "files"> | null | undefined, tiles: string): string;
/**
 * THE EXACT PAIRING of a manifest's data with a tile version (`<prefix>.<build>`), on top of `tiles.compatible`: tiles
 * keyed by THIS release's `tile-keys` (its sha256 begins with the prefix), or, a release with none, tiles whose ids are
 * this release's handles (the prefix is its section_handles). Null when paired; else why not.
 */
export declare function tilesPaired(m: Pick<Manifest, "files" | "data_release">, tiles: string): string | null;
