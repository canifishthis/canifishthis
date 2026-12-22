/**
 * (T256 item 1) THE ANSWER SLICES, READ BY WHAT THEY COVER. A release cut with slices (pipeline
 * `deliver/release/slices.py`) carries, per region, `core-<r>` and `water-<r>`: the whole file's rows for every water
 * of that region (and the waters those name), complete, ~1/4 of the bytes. On a poor line a named water's page read core
 * + water + regs-<r> ≈ 3.9 MB; from its region's slices it is ≈ 1.2 MB.
 *
 * A slice is only ever read for a key it COVERS — present in it is complete, absent means "ask the whole file" — so a
 * key outside it costs bytes, never a wrong answer:
 *
 *   ords      core `item.ord` / water `item.item_ord` present: every row of that water, in every sliced table
 *   items     core `item.item_id` present: the same water
 *   sids      core `cover_sid` bit set: every water holding that section (or none: an unnamed stream) is held; or the
            section is in a held water's `item_section` (a section is held by ONE water: `slices.covered_ords` refuses
            a release where it is not)
 *   places    core `place.place_id` present (the towns the held `item_near` rows name)
 *   strs      water `str.id` present; pickers: water `picker.id` present
 *   (none)    (T796) core `section_note`, a few rows, whole in every core slice; a read of tables every region reads WHOLE (rules, statics, akeys, …): `water-shared` (T370: one web
 *             file, cut beside the slices; they were byte-identical in all nine water slices). `meta` and `sqlite_master`
 *             are in every one. A release cut before it holds them in each slice, and any slice answers.
 *
 * Which keys a read names is read off its SQL (`sliceKeys`): the tables it names must all be the slice's, and its first
 * WHERE predicate must be a covered key column (`= ?` or `IN (?, …)`) — anything else (search, counts, a scan, a
 * column no slice is keyed by) is the whole file's. This keeps the readers' SQL as it is: the store and the release
 * source read through `ReleaseLoader.routed`, which routes each read.
 */
import type { Db } from "../sql/db";
export interface SliceKeys {
    /** (T370) the read names only region-wide water tables: `water-shared` answers it */
    shared?: true;
    /** (T1611) whether the release holds a table the slices carry and `water-shared` does not (`part_place`): any slice
     *  answers it, never `water-shared`, which would say "absent" */
    slice?: true;
    ords?: readonly number[];
    items?: readonly string[];
    sids?: readonly number[];
    places?: readonly number[];
    strs?: readonly number[];
    pickers?: readonly number[];
}
export type SliceKind = keyof SliceKeys;
export type Sliced = "core" | "water";
/**
 * The keys a read names, for the slice of `file` — or null: this read is not one a slice may answer (it reads a table
 * the slice lacks, scans, or filters on a column no slice is complete by). `{}`: it reads only tables a slice holds whole.
 */
export declare function sliceKeys(file: Sliced, sql: string, params: readonly (string | number | null)[]): SliceKeys | null;
/** Whether an open slice covers every key named (module docstring). */
export declare function covers(file: Sliced, d: Db, keys: SliceKeys): Promise<boolean>;
/** A Db whose every read goes to the file `pick` chooses for it (`ReleaseLoader.routed`). */
export declare function routedDb(pick: (sql: string, params: readonly (string | number | null)[]) => Promise<Db>): Db;
