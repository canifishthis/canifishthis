/**
 * THE STORE READS (T04): every question the Regulations page asks of the release, each one or two keyed SQL reads on
 * the file that holds its table, returning the answers-file values exactly as `pipeline/deliver/answers/encode.py`'s
 * codecs decode them — so the TS side sees the same `RowsValue` / `LicenceValue` / `StatusFrame` the Python reference
 * and page v36 see. The per-family interning is undone here, never in core (rows 30: a row's year strip, held once
 * per distinct strip in the static `rows.strips` and named by the rows frame's fifth slot, goes back on its row here).
 *
 *   core       itemOrd (core `item.item_id` is UNIQUE: one indexed read — core's ord IS water's item_ord, P08); sectionNotes
 *              (T796, `section_note`: ADDITIVE in core/1, so asked for first — a core cut before it has no notes)
 *   water      item, parts, picker, akey, segStarts, segMoments, ruleset, rules, lics, statics, str, place, sectionPart,
 *              partLines (T388)
 *   regs-<r>   cell, cells and the five frame families (and, T810 M, the optional trout section's four when the store
 *              holds it), in the file water's `akey_region` names for the KEY — a frame
 *              id is the store's, the same in every region file that holds it, but only those files hold it; so every
 *              frame read is asked with the key it was reached from (`ladder(akey, id)`, not `ladder(id)`)
 *   regs-sid   sectionAkey, sectionPlace (one 8 KB / 4 KB block per lookup, cached), and so unnamedName; sectionTidal
 *              (T672 1b, `section_tidal`: ADDITIVE in regs-sid/1, so asked for first — a release cut before it says null)
 *
 * CACHING: the promise, not the value (two concurrent taps share one read). Statics, rules, lics and str once per store;
 * every id-keyed family unbounded per store (ids are immutable within a release, a session touches a few hundred).
 * `close()` drops them all.
 *
 * Ports: `pipeline/deliver/store/decode.py` `Store.answers` / `export_subset` / `_cell` / `place_of` / `unnamed_name` /
 * `akey_of`; `pipeline/deliver/answers/encode.py` `LadderCodec.decode_frame` (to WIRE verdicts: core T07 reads them as
 * page v36 `verdictList` does), `RowsCodec.decode_frame`, `LicenceCodec.decode_frame`, `FrameCodec.decode_frame`;
 * `store/common.py` `BLOCK_BITS = 12`.
 */
import type { AkeyRow, AnswersPlace, CellIds, Confidence, ContinueRow, DisplayFrame, ExportRule, GearValue, LadderFrameWire, LicenceValue, Moment, OptionalSectionName, PartFacts, Picker, RowsValue, RuleFacts, RuleWhen, Statics, TroutValue } from "@app/core";
import type { Cell, Db } from "../sql/db";
import { type AreaWords, type PartPlaces } from "./placeFacts";
export interface ItemRow {
    readonly ord: number;
    readonly id: string;
    readonly name: string;
    readonly kind: string;
    readonly shown: boolean;
    readonly picker: number | null;
    readonly sections: number;
    readonly outsideBc: number;
    readonly steelhead: 1 | 2 | null;
    readonly entries: readonly number[];
    readonly x: Record<string, unknown> | null;
}
export interface PartRow {
    readonly itemOrd: number;
    readonly partIx: number;
    readonly akey: number | null;
    /** null when part.ord IS NULL (outside B.C.) — decode.py `Store.answers` shape. */
    readonly facts: PartFacts | null;
    readonly sections: number;
    /** (T517) the part's rule-set group (the picker's one choice) and its connected run in it: parts sharing both are one
     *  run the DFO salmon chain cuts (the regular map joins them) */
    readonly grp: number;
    readonly run: number;
    /** (T278; owner T166 2026-10-28: no parts on tidal water) a tidal cut's piece: no key, every section tidal (its
     *  `xpart.province_except` holds "tidal"). The store keeps it at its part index; nothing lists it as a part. */
    readonly tidal: boolean;
}
export interface PlaceRow extends AnswersPlace {
    readonly place: number;
}
/**
 * (T388) ONE RUN OF A PART'S OWN STREAM (water `part_line`; pipeline `release/part_line.py`): the part's stream sections
 * that lie end to end on one blue line, as the span [m0, m1) metres along stream key `blk` — the units of `lines` /
 * `StreamPlace`. Only a water whose links carry a place has rows (two or more parts); a part with no stream section (a
 * lake) has none.
 */
export interface PartLine {
    readonly partIx: number;
    readonly blk: number;
    readonly m0: number;
    readonly m1: number;
}
export interface RulesetRow {
    readonly sections: number;
    readonly reach: readonly number[];
    readonly trib: readonly number[];
}
export interface StoredRule {
    readonly rix: number;
    readonly export: ExportRule;
    readonly facts: RuleFacts;
}
/** The store's statics (`static` rows) — `pdfPages` too: the release ships the synopsis's printed → PDF page map
 *  (`export.pdf_pages`, the export guide's `pdf_pages`, pipeline.common.synopsis_pages); the app never computes one. */
export type StoreStatics = Statics;
/**
 * (T810 M) One stored cell: its frame ids (the generated `CellIds`; the trout table's null where the cell has none,
 * contract 2.1 `cell.trout INTEGER NULL`, Q-D3), and, ONLY when the store holds an optional section, that section's id
 * (null: none). A key absent from the object: not held.
 */
export type StoredCell = CellIds & {
    readonly [K in OptionalSectionName]?: number | null;
};
export interface Frames {
    readonly ladder: LadderFrameWire;
    readonly rows: RowsValue;
    readonly gear: GearValue;
    readonly licence: LicenceValue;
    readonly display: DisplayFrame;
}
export interface RegsReads {
    itemOrd(itemId: string): Promise<number | null>;
    item(itemOrd: number): Promise<ItemRow>;
    parts(itemOrd: number): Promise<readonly PartRow[]>;
    picker(id: number): Promise<Picker>;
    akey(akey: number): Promise<AkeyRow>;
    segStarts(seg: number): Promise<readonly number[]>;
    /** segmom.ix → statics.moments[i] */
    segMoments(mom: number): Promise<readonly Moment[]>;
    cell(akey: number, s: number): Promise<StoredCell>;
    /** Every segment's cell of the key, index = s (= 0..nseg-1, else damaged). */
    cells(akey: number): Promise<readonly StoredCell[]>;
    ladder(akey: number, id: number): Promise<LadderFrameWire>;
    rows(akey: number, id: number): Promise<RowsValue>;
    gear(akey: number, id: number): Promise<GearValue>;
    licence(akey: number, id: number): Promise<LicenceValue>;
    /** StatusFrame | TidalStatus (a tidal key's display frame has status "tidal"). */
    display(akey: number, id: number): Promise<DisplayFrame>;
    /** (T810 M) The trout section's frame `id`, decoded (`TroutCodec.decode_frame`): the table body with each row's
     *  fish sheet back on it, the date set (null: none), `covers`. Asked only of a store that holds the section. */
    trout(akey: number, id: number): Promise<TroutValue>;
    /** The five frames of one cell. */
    frames(akey: number, cell: CellIds): Promise<Frames>;
    ruleset(setId: number): Promise<RulesetRow>;
    /** Every rule (rule + display_rule), by rix, once. */
    rules(): Promise<ReadonlyMap<number, StoredRule>>;
    /** Every licensing record, by lix, once. */
    lics(): Promise<ReadonlyMap<number, unknown>>;
    statics(): Promise<StoreStatics>;
    str(id: number): Promise<string>;
    /** A section handle's key; 0 = outside B.C. */
    sectionAkey(handle: number): Promise<number>;
    /** A section handle's place index; null = outside B.C. */
    sectionPlace(handle: number): Promise<number | null>;
    /** (T672 1b) Whether a section handle is tidal water (regs-sid `section_tidal`, the bundle's `tidal`): a key-less
     *  tidal section is tidal water, not outside B.C. null: the release was cut before the table (it cannot say). */
    sectionTidal(handle: number): Promise<boolean | null>;
    place(ix: number): Promise<PlaceRow>;
    /** (T796) Every section's note (core `section_note`, Python's own sentence: "Mostly outside <reserve>: its closure (rule
     *  book p.9) does not apply here."), read whole once. Empty: none — or a core cut before the table (ADDITIVE in core/1),
     *  asked of the file's own `sqlite_master`, never inferred from a failed read. */
    sectionNotes(): Promise<ReadonlyMap<number, string>>;
    /** (T973) Every section's carried Classified Waters unit (release `cw-through`: Python's answer, one per section),
     *  read whole once. Empty: none — or a release without the file (OPTIONAL: said by the manifest, never by a failed
     *  read). Sections sharing a note share one object. */
    carriedUnits(): Promise<ReadonlyMap<number, CarriedNote>>;
    /** An unnamed section's whole name ("Unnamed stream · Region 5"); null outside B.C. */
    unnamedName(handle: number): Promise<string | null>;
    /** The part of item `itemOrd` section `sid` belongs to (water `part_section`, P09; its `ord` is the item_ord);
     *  null: the section is not one of the item's. */
    sectionPart(itemOrd: number, sid: number): Promise<number | null>;
    /**
     * (T387) Each section of part `partIx` of item `itemOrd`, with its length along the water in metres (water
     * `part_section.m`: a line's length, a polygon's half perimeter — pipeline `bundle/access.py`); a section the build did
     * not measure has null.
     */
    partLengths(itemOrd: number, partIx: number): Promise<ReadonlyMap<number, number | null>>;
    /**
     * (T388) Item `itemOrd`'s part runs (water `part_line`, by part, stream key, start): what a named water's link place
     * is made from and resolved by, with no `lines` file. Empty: the water has none (one part, or no stream section).
     */
    partLines(itemOrd: number): Promise<readonly PartLine[]>;
    /**
     * (T1191) Item `itemOrd`'s place facts (water `part_place`, pipeline `answers/place/facts.py`, spec
     * `tickets/T1191-files/place-fact.md` v1) by part_ix, with the words of the areas they name (static `display.areas`).
     * null: a release cut before them (ADDITIVE in water/3, asked of the file's `sqlite_master`), never a fallback value.
     * A water with the table and no row of its own is a damaged release (every part has a row).
     */
    partPlaces(itemOrd: number): Promise<PartPlaces | null>;
    /**
     * (T1191) The words of every area the place facts name (static `display.areas`), read whole once and asked by the
     * prewarm (`warmRegsStore`), so a tap's `partPlaces` does not pay a call for them. null: the release carries none (a
     * release cut before `part_place`); `partPlaces` throws if it holds `part_place` and this is null.
     */
    areaWords(): Promise<Readonly<Record<string, AreaWords>> | null>;
    /**
     * THE WATER MAP'S ROWS (P15) for item `itemOrd`, each one keyed read on its table's primary key: `part_geo` (box,
     * midpoint — microdegrees as degrees; its `part_ix` is river order, mouth first), `part_mark` (boundaries: down part,
     * up parts), `part_section` (the sids of each part) and `water_exit` (the receiving item, named from core; one core
     * does not hold: damaged), and `water_continue` both ways (the stream this one goes on as, and the one it goes on
     * from — the same watercourse under another name; pipeline `continuation.py`).
     */
    navRows(itemOrd: number): Promise<NavRows>;
    /**
     * The ords of the items `part_of` the same water as `itemOrd` (a split lake's closure areas), itself included; for
     * the split lake itself (it owns no part), itself and its closure areas.
     */
    siblingOrds(itemOrd: number): Promise<readonly number[]>;
}
/** `navRows`: what the water map reads of one item beyond its `item` / `part` rows. */
export interface NavRows {
    readonly geo: readonly {
        readonly partIx: number;
        readonly midSid: number;
        readonly mid: readonly [number, number];
        readonly box: readonly [number, number, number, number] | null;
    }[];
    readonly marks: readonly {
        readonly lon: number;
        readonly lat: number;
        readonly token: string | null;
        readonly down: number;
        readonly up: readonly number[];
        /** T207: the named cut's confidence where it is not high (`part_mark.confidence`) */
        readonly confidence?: Confidence;
    }[];
    readonly sections: readonly {
        readonly sid: number;
        readonly partIx: number;
    }[];
    readonly exit: {
        readonly ord: number;
        readonly part: number | null;
        readonly item: string;
        readonly name: string;
        /** (T985) the mouth's place, [lon, lat] in degrees (`water_exit.lon` / `lat`): where the map labels
         *  "Flows into <water>". Absent: a release cut before it (ADDITIVE in water/3) */
        readonly at?: readonly [number, number];
    } | null;
    /** `water_continue`: the other water (named from core; one core does not hold: damaged), this water's part at the
     *  junction (`part`) and the other's (`otherPart`). */
    readonly continuesAs: ContinueRow | null;
    readonly continuesFrom: ContinueRow | null;
}
/** (T973) One `cw-through` note: the carried designation's unit name, class and classified period (null: all year), and
 *  the names of the waters with their own line and no unit it passed, up from the classified water. */
export interface CarriedNote {
    readonly unitName: string;
    readonly classified: string;
    readonly when: RuleWhen | null;
    readonly through: readonly string[];
    /** (owner 13:22) the section's licence year as if the unit held: [start reading day, licence value], starts ascending
     *  from 1 (`cw_year`, Python's `carried_year`) */
    readonly year: readonly (readonly [number, LicenceValue])[];
}
/** What the reads stand on (store.ts hands them its own). */
export interface ReadBase {
    water(): Promise<Db>;
    region(akey: number): Promise<Db>;
    sid(): Promise<Db>;
    core(): Promise<Db>;
    /** (T182) the file holding `part_geo`: geo. */
    geo(): Promise<Db>;
    /** (T973) the carried units' file (`cw-through`), held to water's atlas; null: the release has none. Optional so a
     *  hand-built base need not carry it (none). */
    cw?(): Promise<Db | null>;
    val<T = unknown>(table: string, blob: Cell): T;
    /** (T910) a table's preset dictionary (what `val` inflates with): the web's rules worker is handed it */
    dict?(table: string): Uint8Array | null;
    /** (T810 M0) the optional sections the store holds (`RegsMeta.optional`); absent: none */
    readonly optional?: {
        readonly [K in OptionalSectionName]?: number;
    };
}
/** `store/common.py` BLOCK_BITS: a section handle's block is `h >> 12`, its slot `h & 4095`. */
export declare const BLOCK_BITS = 12;
export declare function makeReads(base: ReadBase): RegsReads & {
    clear(): void;
};
