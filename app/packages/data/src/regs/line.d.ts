/**
 * (T369, owner 2026-11-03) A PLACE ON A STREAM: the FWA stream key (`blue_line_key`) and a distance along it (the
 * downstream route measure, metres). A durable FWA location — NOT a section id (AGENTS rule 5): a link may carry it,
 * and the app resolves it to the section of the release it holds that spans the distance. Sections are re-cut between
 * releases; the stream key and its measures are FWA's and do not move.
 *
 * THE RELEASE FILE `lines` (`lines/1`; pipeline/deliver/release/lines.py — its writer, held to `encodeLineBlock` byte for
 * byte by `app/tools/section-line-parity.test.ts` / `test_section_line.py`). Its own file, fetched only when a link is made or opened; a
 * release cut before it has none, and then no link carries a place:
 *
 *   section_line (block INTEGER PRIMARY KEY, n INTEGER NOT NULL, blk0 INTEGER NOT NULL, m0 INTEGER NOT NULL,
 *                 b BLOB NOT NULL)          + INDEX section_line_head ON section_line (blk0, m0)
 *
 * One row per block of 4096 section handles (`h >> BLOCK_BITS`, as `section_akey`), stream handles only (a lake's
 * handle has no line). `n`: the slots used (the last stream block is short; slot i is handle `block << 12 | i`; slot 0
 * of block 0 — handle 0, no section — is a filler spanning nothing). `blk0` / `m0`: slot 0's stream key and start — the
 * block's head, so a place's block is ONE indexed read (the atlas's handles are sorted by stream key, then start: the
 * last head at or below the place).
 *
 * `b` (not deflated: the file ships gzipped) is columns of unsigned LEB128 varints; `zz` is zigzag for a signed value,
 * all of it ARITHMETIC (a stream key can be below −2^31, past 32-bit bit operations). A RUN is the slots in a row with
 * one stream key (slots are in strict (key, start) order):
 *
 *   R                                   the runs
 *   R × zz(key − previous run's key) × 8 + multi × 4 + closed × 2 + nonzero
 *                                       (first from 0); multi: 2+ slots; closed: the last slot's end is stored;
 *                                       nonzero: the first slot's start is not 0
 *   count, per multi run                its slots (they sum to n)
 *   starts                              per run: the first start (only when nonzero), then each next start − the last
 *   length, per closed run              its last slot's end − start
 *   E, then E × (slot gap, zz(end − next start))
 *                                       every other slot ends where the next starts but these (a lake between two
 *                                       pieces); slot gap = slot − the previous exception's − 1 (the first's from −1)
 *
 * A run not closed ends OPEN (`LINE_OPEN`): the stream has ONE section in this release (most streams), so its key alone
 * finds it; its place is its start (`lineMid`).
 *
 * `encodeLineBlock` is the writer's half, kept beside the reader so the format is pinned in one place (the pipeline's
 * writer is held to it; tests build fixture tables with it).
 */
export interface StreamPlace {
    readonly blk: number;
    readonly m: number;
}
/** A stream section's line: its stream key and its measure span [from, to), metres. */
export interface SectionLine {
    readonly blk: number;
    readonly from: number;
    readonly to: number;
}
/** The end of a stream's one section in this release: open, to the stream's end (no length is shipped for it). */
export declare const LINE_OPEN = 4294967295;
/** A section's middle, in whole metres: the place a link to it carries; an open section's (its stream's only one in this
 *  release), its start — a real point on the stream that this release resolves back to it. */
export declare const lineMid: (l: SectionLine) => StreamPlace;
export interface LineBlock {
    readonly n: number;
    readonly blk: Float64Array;
    readonly from: Uint32Array;
    readonly to: Uint32Array;
}
export declare function decodeLineBlock(b: Uint8Array, n: number): LineBlock;
/** The writer's half: `lines[i]` is slot i, in strict (key, start) order; only a run's last slot may end `LINE_OPEN`. */
export declare function encodeLineBlock(lines: readonly SectionLine[]): Uint8Array;
/** The slot of the section of `blk` whose span holds `m`, in a block whose head is at or below (blk, m); -1: none. */
export declare function slotAt(b: LineBlock, blk: number, m: number): number;
