/**
 * (T686, owner 2026-11-16: "(a) Three lossless changes") THE THREE PACKED RELEASE TABLES, decoded. The writer is
 * pipeline/deliver/release/packed.py (its module doc is the layout); the encoders here are the same format written the
 * other way, so ONE fixture holds both sides byte for byte (dev/packed-parity.json: `app/tools/packed-parity.test.ts`
 * and `pipeline/tests/test_release_packed.py`). Every decoder THROWS on a blob that does not parse (AGENTS W46): a
 * half-read pointer or town list would be a wrong answer, never "nothing here".
 *
 *   near/2      `place_water (place_id, b)`: one row per town; `b` its waters (ords as gaps, ckm as two byte planes)
 *   down/2      `section_down (block, b)`: one row per 4096 sids; `b` each sid's down_sid, len and lake
 *   clim/3      `gauge_clim.bands` of a climate/2 file: clim/2's float16 bits transposed + delta
 *
 * (T975) These are the ONLY forms the app reads: near/1, down/1 and climate/1 (clim/2 blobs) were retired once the
 * packed formats were live (data release 0.8.5, oldest supported app 0.8.4). A release naming an old form is refused by
 * the manifest's `readsRelease` and never opened (`boot.ts`, T403: a held one is installed over before the map opens).
 */
export declare const NEAR_FORMAT = "near/2";
export declare const DOWN_FORMAT = "down/2";
export declare const CLIMATE_FORMAT = "climate/2";
export declare const CLIM_CODEC = "clim/3";
export declare const DOWN_BLOCK_BITS = 12;
/** One town's waters: `ord[i]` at `ckm[i]` hundredths of a km, sorted by (ckm, ord) — near/1's primary-key order. */
export interface NearTown {
    readonly ord: Int32Array;
    readonly ckm: Uint16Array;
}
export declare function decodeNear(b: Uint8Array): NearTown;
/** The writer's half (tests, the parity fixture): one town's `[ckm, ord]` rows → its blob. */
export declare function encodeNear(rows: readonly (readonly [number, number])[]): Uint8Array;
/**
 * EVERY town's waters, inverted: per water ord, the towns it comes near (`place`, `ckm`) — what near/1 once answered
 * by a scan. Built once from all the blobs; typed arrays, ~2.4 MB for 392k pairs.
 */
export interface NearByOrd {
    /** The towns of water `ord`, as [from, to) into `place` / `ckm` (in town order: place_id ascending). */
    range(ord: number): readonly [number, number];
    readonly place: Int32Array;
    readonly ckm: Uint16Array;
}
export declare function invertNear(rows: readonly {
    place_id: number;
    b: Uint8Array;
}[]): NearByOrd;
/** One block of down pointers: row i is `sid[i]` → `down[i]`, its length (`len`, null: none) and whether it is a lake. */
export interface DownBlock {
    readonly sid: Int32Array;
    readonly down: Float64Array;
    readonly len: readonly (number | null)[];
    readonly lake: Uint8Array;
}
export declare function decodeDownBlock(block: number, b: Uint8Array): DownBlock;
/** The row of `s` in its block (binary search over the block's sids); -1: no pointer from `s`. */
export declare function downSlot(b: DownBlock, s: number): number;
export type DownRow = readonly [sid: number, down: number, len: number | null, lake: 1 | null];
/** The writer's half (tests, the parity fixture): one block's rows, sid ascending, → its blob. */
export declare function encodeDownBlock(block: number, rows: readonly DownRow[]): Uint8Array;
/** A clim/3 blob → the clim/2 blob it was made from ([u8 pentad, 5 × f16 LE] records), byte for byte. */
export declare function unclim3(b: Uint8Array): Uint8Array;
/** The writer's half (tests, the parity fixture): a clim/2 blob → clim/3. */
export declare function clim3(clim2: Uint8Array): Uint8Array;
