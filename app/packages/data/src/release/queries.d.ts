export type PackName = "core" | "near" | "conditions" | "water" | "regs-sid" | "down" | "climate" | "geo";
/**
 * (T182) THE TABLES THAT MOVED INTO FILES OF THEIR OWN, and the file each was read from before: `section_down` (down)
 * and `gauge_clim` (climate) out of conditions, `part_geo` (geo) out of water. A query names its table's file now; a
 * release cut before the move (its manifest names no such file — the committed fixture releases, an older live one)
 * holds the table in the old file, and `fileFor` reads it there. Nothing else falls back: a file the manifest does not
 * name and that is not here is refused by the loader.
 */
export declare const MOVED_FROM: Readonly<Partial<Record<PackName, PackName>>>;
/** The file that holds a query's table in THIS release (`MOVED_FROM`). */
export declare const fileFor: (files: Readonly<Record<string, unknown>>, file: PackName) => PackName;
export interface ReleaseQuery {
    file: PackName;
    sql: string;
    /** The bundle form it must answer like. */
    bundle: string;
}
/**
 * Search, from `core` alone: `size` is `item.size` (the biggest reach's stream magnitude, which the bundle computed
 * through `section_gauge`), so no conditions file is needed to rank a search; `pieces` is `item.pieces` (its section
 * count, > 0 = it owns a section), precomputed so a match costs no subquery.
 */
export declare const SEARCH: string;
export declare const CROSS: {
    /** core: an item's ord (the key near and water are written in). */
    readonly ITEM_ORD: {
        readonly file: "core";
        readonly sql: "SELECT ord FROM item WHERE item_id = ?";
    };
    /**
     * core: a water's ord and the ords of the waters that are a PART OF it (a lake split into closure areas owns no
     * section of its own — Kootenay, Williston, Shannon) — the keys its geometry is read by (`PART_GEO_FOR_ORDS`).
     */
    readonly GEO_ORDS: {
        readonly file: "core";
        readonly sql: "SELECT ord FROM item WHERE item_id = ?1 UNION ALL SELECT ord FROM item WHERE part_of = ?1";
    };
    /** geo: the parts' boxes, integer microdegrees (`part_geo`'s primary key is (ord, part_ix)). */
    readonly PART_GEO_FOR_ORDS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly ORDS_FOR_ITEMS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly ITEMS_FOR_ORDS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly PLACES: (n: number) => {
        file: string;
        sql: string;
    };
    /** core: which items hold these sections (the lake road's first half). */
    readonly ITEMS_FOR_SECTIONS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly COUNTS: {
        readonly file: "core";
        readonly sql: "SELECT (SELECT COUNT(*) FROM item WHERE name <> '') AS waters, (SELECT COUNT(*) FROM item_section) AS reaches";
    };
    /** (T686) near/2: one town's packed waters (`packed.ts` decodeNear), and every town's (the by-water reads invert them
     *  once, `invertNear`). (T975) near/1's row reads are gone with it. */
    readonly NEAR_TOWN_BLOB: {
        readonly file: "near";
        readonly sql: "SELECT b FROM place_water WHERE place_id = ?";
    };
    readonly NEAR_ALL_BLOBS: {
        readonly file: "near";
        readonly sql: "SELECT place_id, b FROM place_water ORDER BY place_id";
    };
    /** (T686) down/2: one block of 4096 sids' pointers, lengths and lakes (`packed.ts` decodeDownBlock) — the only down
     *  read (T975). */
    readonly DOWN_BLOCK: {
        readonly file: "down";
        readonly sql: "SELECT b FROM section_down WHERE block = ?";
    };
    /**
     * (T182) core: each water's "near X" town(s) — the ring towns at the smallest distance + kind handicap, the ones
     * `describeBy` can name (pipeline `build.core_near`) — so a search's result lines read core, not near. Its primary key
     * is (ord, place_id). Absent from a core cut before it (`HAS_ITEM_NEAR`): rings are read from near as before.
     */
    readonly NEAR_TOWNS_FOR_ORDS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly HAS_ITEM_NEAR: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_near'";
    };
    /** (T182) conditions: the lake road per section (`lake_section`: the lowest station over every lake holding it). */
    readonly LAKE_SECTIONS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly ALL_LAKE_SECTIONS: {
        readonly file: "conditions";
        readonly sql: "SELECT sid, station FROM lake_section";
    };
    /** (T247) core: whether this release carries `item_area` (a core cut before it has no regions or units to search by). */
    /** (T555) core: the id an absorbed (old) item id names now — `item_alias` ships in every release (what an old id names now,
     *  for a saved link: a spot, an alert, a recent search). */
    readonly HAS_ITEM_ALIAS: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_alias'";
    };
    readonly ITEM_CURRENT: {
        readonly file: "core";
        readonly sql: "SELECT item_id FROM item_alias WHERE alias = ?";
    };
    readonly HAS_ITEM_AREA: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_area'";
    };
    /** (T247) core, whole: what the in-memory search index is built from (`WaterSource.searchIndex`), each read once. */
    readonly INDEX_ITEMS: {
        readonly file: "core";
        readonly sql: "SELECT ord, item_id, name, kind, area_ha, size, pieces FROM item WHERE pieces > 0 ORDER BY ord";
    };
    readonly INDEX_ALIASES: {
        readonly file: "core";
        readonly sql: "SELECT a.item_id, a.alias FROM alias a JOIN item i ON i.item_id = a.item_id WHERE i.pieces > 0 ORDER BY a.rowid";
    };
    readonly INDEX_PLACES: {
        readonly file: "core";
        readonly sql: "SELECT place_id, name, kind, pop, lat, lon FROM place WHERE lat IS NOT NULL AND name IS NOT NULL ORDER BY place_id";
    };
    readonly INDEX_NEAR: {
        readonly file: "core";
        readonly sql: string;
    };
    readonly INDEX_AREA: {
        readonly file: "core";
        readonly sql: "SELECT ord, regions, mus FROM item_area";
    };
    readonly INDEX_NAME_SOURCES: {
        readonly file: "core";
        readonly sql: "SELECT item_id, name, label FROM name_source";
    };
    /** (T927) core: whether this release carries `cut_place` (ADDITIVE in core/1: a core cut before it finds no places). */
    readonly HAS_CUT_PLACE: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'cut_place'";
    };
    /** (T927) core, whole: the book's boundary places on their waters (`build.core_cut_place`, ~500 rows). */
    readonly INDEX_CUTS: {
        readonly file: "core";
        readonly sql: string;
    };
    /** (T224) core: whether this release carries `name_source` (a core cut before it shows no name's source). */
    readonly HAS_NAME_SOURCE: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'name_source'";
    };
    /** (T796) core: whether this release carries `section_note` (ADDITIVE in core/1: a core cut before it has no notes). */
    readonly HAS_SECTION_NOTE: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'section_note'";
    };
    /** (T796) core: every section's note, Python's own sentence (`bundle.outside_note`); a few rows, read whole once. */
    readonly SECTION_NOTES: {
        readonly file: "core";
        readonly sql: "SELECT sid, note FROM section_note ORDER BY sid";
    };
    /** (T1425) core: whether this release carries `item_place` (ADDITIVE in core/1: a core cut before it has no points). */
    readonly HAS_ITEM_PLACE: {
        readonly file: "core";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_place'";
    };
    /** (T1425) core, whole: the point of every search water whose name another shares (`answers/place/facts.py`). */
    readonly INDEX_ITEM_PLACE: {
        readonly file: "core";
        readonly sql: "SELECT i.item_id, p.j FROM item_place p JOIN item i ON i.ord = p.item_ord ORDER BY p.item_ord";
    };
    /** (T1191) water: whether this release carries `part_place` (ADDITIVE in water/3: a water cut before it has none). */
    readonly HAS_PART_PLACE: {
        readonly file: "water";
        readonly sql: string;
    };
    /** (T1191) water: one water's place facts, by part (`answers/place/facts.py`). */
    readonly PART_PLACES: {
        readonly file: "water";
        readonly sql: "SELECT part_ix, j FROM part_place WHERE item_ord = ? ORDER BY part_ix";
    };
    /** (T1191) water: the words of every area the place facts name (the static `display.areas`). */
    readonly AREA_WORDS: {
        readonly file: "water";
        readonly sql: "SELECT j FROM static WHERE k = 'display.areas'";
    };
    /** (T224) core: where these waters' non-official names came from (`name_source`'s primary key is (item_id, name)). */
    readonly NAME_SOURCES_FOR_ITEMS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly HAS_LAKE_SECTION: {
        readonly file: "conditions";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'lake_section'";
    };
    /** (T376) conditions: whether this release carries the watershed groups by name and by place (`basin_grid`). */
    readonly HAS_BASIN_GRID: {
        readonly file: "conditions";
        readonly sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'basin_grid'";
    };
    /** (T376) conditions: the grid's frame, its rows, and every group's name as sourced, each read once (`basinGrid.ts`). */
    readonly BASIN_FRAME: {
        readonly file: "conditions";
        readonly sql: "SELECT w, s, dlon, dlat, cols, rows FROM basin_frame";
    };
    readonly BASIN_GRID_ROWS: {
        readonly file: "conditions";
        readonly sql: "SELECT row, b FROM basin_grid ORDER BY row";
    };
    readonly BASIN_NAMES: {
        readonly file: "conditions";
        readonly sql: "SELECT ix, basin_id, name FROM basin ORDER BY ix";
    };
    /** conditions: stations standing on these sections. */
    readonly GAUGES_AT: (n: number) => {
        file: string;
        sql: string;
    };
    /** conditions: the lake road's second half — the lowest station in each lake, stably. */
    readonly LAKE_STATIONS: (n: number) => {
        file: string;
        sql: string;
    };
    /** conditions: EVERY gauged lake and its lowest station — the Conditions map's lake classes, once per release. */
    readonly ALL_LAKE_STATIONS: {
        readonly file: "conditions";
        readonly sql: "SELECT item_id, min(station) AS station FROM lake_gauge GROUP BY item_id";
    };
    /** core: the sections of these items (the lake classes' second half). */
    readonly SECTIONS_FOR_ITEMS: (n: number) => {
        file: string;
        sql: string;
    };
    readonly GAUGE_PLACES: (n: number) => {
        file: string;
        sql: string;
    };
    /** conditions: each station's own water and reach (T168, `gaugeWaters`). */
    readonly GAUGE_WATERS: (n: number) => {
        file: string;
        sql: string;
    };
    /** water: the `water_continue` links touching these waters, both ways (T168, `gaugeWaters`). */
    readonly CONTINUE_LINKS: (n: number) => {
        file: string;
        sql: string;
    };
    /** water: the answer keys of a water's parts (part's primary key is (item_ord, part_ix)). */
    readonly AKEYS_FOR_ORD: {
        readonly file: "water";
        readonly sql: "SELECT DISTINCT akey FROM part WHERE item_ord = ? AND akey IS NOT NULL ORDER BY akey";
    };
};
/**
 * A file's own meta (format, section_handles, reach_digest, …), read by `info()` on core. Not in `RELEASE_QUERIES`, which
 * are held to the bundle's rows: each release file's meta is its own by design (the loader checks format and handles on
 * every open).
 */
export declare const META: {
    readonly file: "core";
    readonly sql: "SELECT k, v FROM meta";
};
/** (T823) One key of the conditions file's own meta (the small-water sentence, `SMALL_WATER_TEXT_KEY`). */
export declare const CONDITIONS_META: {
    readonly file: "conditions";
    readonly sql: "SELECT v FROM meta WHERE k = ?";
};
/** Every single-file read, by its bundle name. Same SQL where the tables moved whole. */
export declare const RELEASE_QUERIES: Record<string, ReleaseQuery>;
