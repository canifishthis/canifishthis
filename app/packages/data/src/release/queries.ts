/**
 * THE QUERIES, IN THE RELEASE'S FORM (P08): what each bundle query in `../sql/queries.ts` becomes when the bundle is
 * the release's files (`pack.generated.ts`). Each runs on ONE file. `tools/release-parity.test.ts` holds every one to the
 * bundle form: the same rows, a SEARCH plan (never a SCAN), and the perf budget.
 *
 * NOT HERE, AND WHY: the reads that cross two files become two keyed reads in the release reader (P11 / T04), never a
 * join across files (`CROSS` below):
 *   a water's nearest towns, a town's waters      near (place_water) → core (item, place); a search row's one town
 *                                                 is core's own `item_near` + `place` (T182)
 *   the gauges on a water                         core (item_section) → conditions (gauge)
 *   the lake road                                 conditions' `lake_section` (T182); before it, conditions + core
 *                                                 (section → item → lake_gauge)
 *   panels, basins                                paint (decoded arrays, not SQL) + flow-area
 *   STOCKED_ON_ITEM, CHARTS_FOR_ITEM, RELEASES_FOR_NAME   PREPARED, NOT FED: not in the release (the reader answers empty)
 */
import * as B from "../sql/queries";

export type PackName = "core" | "near" | "conditions" | "water" | "regs-sid" | "down" | "climate" | "geo";

/**
 * (T182) THE TABLES THAT MOVED INTO FILES OF THEIR OWN, and the file each was read from before: `section_down` (down)
 * and `gauge_clim` (climate) out of conditions, `part_geo` (geo) out of water. A query names its table's file now; a
 * release cut before the move (its manifest names no such file — the committed fixture releases, an older live one)
 * holds the table in the old file, and `fileFor` reads it there. Nothing else falls back: a file the manifest does not
 * name and that is not here is refused by the loader.
 */
export const MOVED_FROM: Readonly<Partial<Record<PackName, PackName>>> = { down: "conditions", climate: "conditions",
                                                                            geo: "water" };

/** The file that holds a query's table in THIS release (`MOVED_FROM`). */
export const fileFor = (files: Readonly<Record<string, unknown>>, file: PackName): PackName =>
  files[file] ? file : MOVED_FROM[file] ?? file;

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
export const SEARCH =
  "SELECT m.item_id, m.name, m.kind, m.matched_as, min(m.tier) AS tier, " +
  "       m.pieces AS pieces, m.size AS size, m.area_ha " +
  "FROM ( " +
  "  SELECT i.ord, i.item_id, i.name, i.kind, i.area_ha, i.size, i.pieces, NULL AS matched_as, " +
  "         (CASE WHEN " + B.NAME_KEY + " LIKE ?1 ESCAPE '\\' THEN 0 " +
  "               WHEN " + B.NAME_KEY + " LIKE ?1 || '%' ESCAPE '\\' THEN 2 " +
  "               WHEN ' ' || " + B.NAME_KEY + " LIKE '% ' || ?1 || '%' ESCAPE '\\' THEN 4 " +
  "               ELSE 6 END) AS tier " +
  "  FROM item i WHERE i.pieces > 0 AND " + B.NAME_KEY + " LIKE '%' || ?1 || '%' ESCAPE '\\' " +
  "  UNION ALL " +
  "  SELECT i.ord, i.item_id, i.name, i.kind, i.area_ha, i.size, i.pieces, a.alias AS matched_as, " +
  "         (CASE WHEN " + B.ALIAS_KEY + " LIKE ?1 ESCAPE '\\' THEN 2 " +
  "               WHEN " + B.ALIAS_KEY + " LIKE ?1 || '%' ESCAPE '\\' THEN 3 " +
  "               WHEN ' ' || " + B.ALIAS_KEY + " LIKE '% ' || ?1 || '%' ESCAPE '\\' THEN 5 " +
  "               ELSE 7 END) AS tier " +
  "  FROM alias a JOIN item i USING(item_id) WHERE i.pieces > 0 AND " + B.ALIAS_KEY + " LIKE '%' || ?1 || '%' ESCAPE '\\' " +
  ") m GROUP BY m.item_id, m.matched_as " +
  "ORDER BY tier, COALESCE(size, m.area_ha) IS NULL, COALESCE(size, m.area_ha) DESC, " +
  "         length(m.name), m.name LIMIT ?2";

/** A read whose rows come as ONE text (`packedRows` of source.ts opens it): what it reads, and its columns in order. */
export interface PackedRead { readonly file: "core"; readonly sql: string; readonly cols: readonly string[] }
/**
 * Many rows as one JSON text, made by SQLite off the app's own thread. Handed over one by one, tens of thousands of rows held a slow
 * phone's screen for a second. `rest` ends in a LIMIT (-1: all): without one SQLite may drop the order of rows it gathers.
 * A REAL is written to 15 digits by the web's SQLite: `area_ha` holds far fewer; one that needs more is read plain, as a place's lat and lon are.
 * Called as PURE: a bundle that reads none of these (the gauge page's chart) then leaves them all out.
 */
const packed = (cols: readonly string[], rest: string): PackedRead => {
  const as = cols.map((c) => c.slice(c.indexOf(".") + 1));
  return { file: "core", cols: as, sql:
    `SELECT json_group_array(json_array(${as.join(", ")})) AS j FROM (SELECT ${cols.map((c, i) => `${c} AS ${as[i]}`).join(", ")} ${rest})` };
};

/**
 * THE KEYED HALVES OF THE CROSS-FILE READS (P11). Each runs on ONE file; `release/source.ts` joins their rows in code,
 * so no read ever spans two files. `IN (...)` lists are bound, never interpolated, and chunked by the caller.
 */
const ids = (n: number) => B.placeholders(n);
export const CROSS = {
  /** core: an item's ord (the key near and water are written in). */
  ITEM_ORD: { file: "core", sql: "SELECT ord FROM item WHERE item_id = ?" },
  /**
   * core: a water's ord and the ords of the waters that are a PART OF it (a lake split into closure areas owns no
   * section of its own — Kootenay, Williston, Shannon) — the keys its geometry is read by (`PART_GEO_FOR_ORDS`).
   */
  GEO_ORDS: { file: "core", sql:
    "SELECT ord FROM item WHERE item_id = ?1 UNION ALL SELECT ord FROM item WHERE part_of = ?1" },
  /** geo: the parts' boxes, integer microdegrees (`part_geo`'s primary key is (ord, part_ix)). */
  PART_GEO_FOR_ORDS: (n: number) => ({ file: "geo", sql:
    `SELECT w, s, e, n, mid_lon, mid_lat, mid_sid FROM part_geo WHERE ord IN (${ids(n)})` }),
  /** (T200) the ords many waters' geometry and sections are read by, each with the water it is of (`GEO_ORDS`, for a list) */
  GEO_ORDS_FOR_ITEMS: (n: number) => ({ file: "core", sql: `SELECT ord, item_id AS of FROM item WHERE item_id IN (${ids(n)})` }),
  PART_ORDS_FOR_ITEMS: (n: number) => ({ file: "core", sql: `SELECT ord, part_of AS of FROM item WHERE part_of IN (${ids(n)})` }),
  /** (T2125) and their names */
  NAMES_FOR_ITEMS: (n: number) => ({ file: "core", sql: `SELECT item_id AS of, name FROM item WHERE item_id IN (${ids(n)}) AND name IS NOT NULL` }),
  SECTIONS_FOR_ORDS: (n: number) => ({ file: "core", sql: `SELECT ord, sid FROM item_section WHERE ord IN (${ids(n)}) ORDER BY sid` }),
  GEO_FOR_ORDS: (n: number) => ({ file: "geo", sql:
    `SELECT ord, w, s, e, n, mid_lon, mid_lat, mid_sid FROM part_geo WHERE ord IN (${ids(n)})` }),
  /** (T1152) the parts whose middle lies in a box (integer microdegrees): a scan of geo, some 21,000 small rows */
  PARTS_IN_BOX: { file: "geo", sql:
    "SELECT ord, part_ix, mid_lon, mid_lat FROM part_geo WHERE mid_lat BETWEEN ? AND ? AND mid_lon BETWEEN ? AND ?" },
  PART_MID: { file: "geo", sql: "SELECT mid_lon, mid_lat FROM part_geo WHERE ord = ? AND part_ix = ?" },
  /**
   * The page's own water, then those near it that share a region with it. Its own ord leads the WHERE on purpose: a region's slice of core that
   * holds the page's water answers (`focus.ts` `sliceKeys`), and it is complete for that region, so the box reads alike from a slice and from
   * the whole file, and no page reads the whole file (1.5 MB) to name a water over the region's line. `own`: 1 on the water's own row.
   */
  NEARBY_FOR_ORDS: (n: number) => { const of = (own: 0 | 1) => "SELECT i.ord, i.item_id, i.name, i.kind, i.area_ha, i.size, i.pieces, i.gauged, i.has_rows, " +
    `COALESCE(i.part_of, i.item_id) AS whole, a.regions, ${own} AS own FROM item i LEFT JOIN item_area a ON a.ord = i.ord WHERE i.ord`;
    return { file: "core" as const, sql: `${of(1)} = ? UNION ALL ${of(0)} IN (${ids(n)})` }; },
  ORDS_FOR_ITEMS: (n: number) => ({ file: "core", sql: `SELECT ord, item_id FROM item WHERE item_id IN (${ids(n)})` }),
  ITEMS_FOR_ORDS: (n: number) => ({ file: "core", sql:
    "SELECT ord, item_id, name, kind, area_ha, size, pieces, gauged, has_rows FROM item " +
    `WHERE ord IN (${ids(n)})` }),
  PLACES: (n: number) => ({ file: "core", sql:
    `SELECT place_id, name, kind, lat, lon FROM place WHERE place_id IN (${ids(n)}) AND lat IS NOT NULL` }),
  /** core: which items hold these sections (the lake road's first half). */
  ITEMS_FOR_SECTIONS: (n: number) => ({ file: "core", sql:
    `SELECT s.sid, i.item_id FROM item_section s JOIN item i ON i.ord = s.ord WHERE s.sid IN (${ids(n)})` }),
  COUNTS: { file: "core", sql:
    "SELECT (SELECT COUNT(*) FROM item WHERE name <> '') AS waters, (SELECT COUNT(*) FROM item_section) AS reaches" },
  /** (T686) near/2: one town's packed waters (`packed.ts` decodeNear), and every town's (the by-water reads invert them
   *  once, `invertNear`). (T975) near/1's row reads are gone with it. */
  NEAR_TOWN_BLOB: { file: "near", sql: "SELECT b FROM place_water WHERE place_id = ?" },
  NEAR_ALL_BLOBS: { file: "near", sql: "SELECT place_id, b FROM place_water ORDER BY place_id" },
  /** (T686) down/2: one block of 4096 sids' pointers, lengths and lakes (`packed.ts` decodeDownBlock) — the only down
   *  read (T975). */
  DOWN_BLOCK: { file: "down", sql: "SELECT b FROM section_down WHERE block = ?" },
  /**
   * (T182) core: each water's "near X" town(s) — the ring towns at the smallest distance + kind handicap, the ones
   * `describeBy` can name (pipeline `build.core_near`) — so a search's result lines read core, not near. Its primary key
   * is (ord, place_id). Absent from a core cut before it (`HAS_ITEM_NEAR`): rings are read from near as before.
   */
  NEAR_TOWNS_FOR_ORDS: (n: number) => ({ file: "core", sql:
    `SELECT ord, place_id, ckm FROM item_near WHERE ord IN (${ids(n)}) ORDER BY ckm, place_id` }),
  HAS_ITEM_NEAR: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_near'" },
  /** (T182) conditions: the lake road per section (`lake_section`: the lowest station over every lake holding it). */
  LAKE_SECTIONS: (n: number) => ({ file: "conditions", sql:
    `SELECT sid, station FROM lake_section WHERE sid IN (${ids(n)})` }),
  ALL_LAKE_SECTIONS: { file: "conditions", sql: "SELECT sid, station FROM lake_section" },
  /** (T247) core: whether this release carries `item_area` (a core cut before it has no regions or units to search by). */
  /** (T555) core: the id an absorbed (old) item id names now — `item_alias` ships in every release (what an old id names now,
   *  for a saved link: a spot, an alert, a recent search). */
  HAS_ITEM_ALIAS: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_alias'" },
  ITEM_CURRENT: { file: "core", sql: "SELECT item_id FROM item_alias WHERE alias = ?" },
  HAS_ITEM_AREA: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_area'" },
  /** (T247) core, whole: what the in-memory search index is built from (`WaterSource.searchIndex`), each read once. */
  // these, whole tables, come packed and a page at a time (params: the last ord read, how many; the towns and regions of a page's
  // waters: that ord and the page's last), so a phone's one queue of reads is never long under search's list
  INDEX_ITEMS: /* @__PURE__ */ packed(["ord", "item_id", "name", "kind", "area_ha", "size", "pieces"], "FROM item WHERE pieces > 0 AND ord > ? ORDER BY ord LIMIT ?"),
  INDEX_ALIASES: /* @__PURE__ */ packed(["a.item_id", "a.alias"],
    "FROM alias a JOIN item i ON i.item_id = a.item_id WHERE i.pieces > 0 ORDER BY a.rowid LIMIT -1"),
  INDEX_PLACES: { file: "core", sql:
    "SELECT place_id, name, kind, pop, lat, lon FROM place WHERE lat IS NOT NULL AND name IS NOT NULL ORDER BY place_id" },
  INDEX_NEAR: /* @__PURE__ */ packed(["ord", "place_id", "ckm"], "FROM item_near WHERE ord > ? AND ord <= ? ORDER BY ord, ckm, place_id LIMIT -1"),
  INDEX_AREA: /* @__PURE__ */ packed(["ord", "regions", "mus"], "FROM item_area WHERE ord > ? AND ord <= ? ORDER BY ord LIMIT -1"),
  /**
   * core: the waters of one water's name, itself among them (param: item id): what tells it apart is worked out from these alone.
   * They lie in any region, so no region's slice may answer: `? = item_id`, this way round, is no key to `sliceKeys` (pinned in focus.test.ts).
   */
  SAME_NAME_ITEMS: { file: "core", sql:
    "SELECT ord, item_id, name, kind, area_ha, size, pieces FROM item WHERE pieces > 0 AND COALESCE(name_key, lower(name)) = " +
    "(SELECT COALESCE(name_key, lower(name)) FROM item WHERE ? = item_id) ORDER BY ord" },
  NEAR_FOR_ORDS: (n: number) => ({ file: "core", sql:
    "SELECT n.ord, p.name, p.kind, p.lat, p.lon, n.ckm FROM item_near n JOIN place p ON p.place_id = n.place_id " +
    `WHERE p.lat IS NOT NULL AND n.ord IN (${ids(n)}) ORDER BY n.ord, n.ckm, p.place_id` }),
  AREA_FOR_ORDS: (n: number) => ({ file: "core", sql: `SELECT ord, regions, mus FROM item_area WHERE ord IN (${ids(n)})` }),
  ITEM_PLACE_FOR_ORDS: (n: number) => ({ file: "core", sql:
    `SELECT i.item_id, p.j FROM item_place p JOIN item i ON i.ord = p.item_ord WHERE p.item_ord IN (${ids(n)}) ORDER BY p.item_ord` }),
  /** (T927) core: whether this release carries `cut_place` (ADDITIVE in core/1: a core cut before it finds no places). */
  HAS_CUT_PLACE: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'cut_place'" },
  /** (T927) core, whole: the book's boundary places on their waters (`build.core_cut_place`, ~500 rows). */
  INDEX_CUTS: { file: "core", sql:
    "SELECT i.item_id, c.words, c.alt, c.generic, c.blk, c.m, c.lon, c.lat FROM cut_place c JOIN item i ON i.ord = c.ord " +
    "WHERE i.pieces > 0 ORDER BY c.ord, c.m, c.words" },
  /** (T796) core: whether this release carries `section_note` (ADDITIVE in core/1: a core cut before it has no notes). */
  HAS_SECTION_NOTE: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'section_note'" },
  /** (T1940) cw-through: whether this release says which classes are the law's word (ADDITIVE in cw-through/1, T1876). */
  HAS_SECTION_LAW: { file: "cw-through", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'section_law'" },
  /** (T796) core: every section's note, Python's own sentence (`bundle.outside_note`); a few rows, read whole once. */
  SECTION_NOTES: { file: "core", sql: "SELECT sid, note FROM section_note ORDER BY sid" },
  /** (T1923) core: whether this release carries `other_name` (ADDITIVE in core/1: a core cut before it names none). */
  HAS_OTHER_NAME: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'other_name'" },
  /** (T1923) core: one water's other names in the list's order (`bundle.other_names`; param: item id). */
  OTHER_NAMES: { file: "core", sql: "SELECT name, srcs, url, survey FROM other_name WHERE item_id = ? ORDER BY ix" },
  /** (T1425) core: whether this release carries `item_place` (ADDITIVE in core/1: a core cut before it has no points). */
  HAS_ITEM_PLACE: { file: "core", sql: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'item_place'" },
  /** (T1425) core, a page at a time (params: the last ord read, how many): the point of every search water whose name another shares (`answers/place/facts.py`). */
  INDEX_ITEM_PLACE: /* @__PURE__ */ packed(["i.ord", "i.item_id", "p.j"],
    "FROM item_place p JOIN item i ON i.ord = p.item_ord WHERE p.item_ord > ? ORDER BY p.item_ord LIMIT ?"),
  /** (T1191) water: whether this release carries `part_place` (ADDITIVE in water/3: a water cut before it has none). */
  // (T1611, T1638) asked in the read of the water's own row (param: item_ord): the keyed read opens the web slice holding the
  // water, so the presence check beside it is that slice's answer, and the page pays one call, not a probe and a check
  HAS_PART_PLACE: { file: "water", sql: "SELECT item_ord, (SELECT 1 FROM sqlite_master WHERE type = 'table' "
    + "AND name = 'part_place') AS has FROM item WHERE item_ord = ?" },
  /** (T1191) water: one water's place facts, by part (`answers/place/facts.py`). */
  PART_PLACES: { file: "water", sql: "SELECT part_ix, j FROM part_place WHERE item_ord = ? ORDER BY part_ix" },
  /** (T1191) water: the words of every area the place facts name (the static `display.areas`). */
  AREA_WORDS: { file: "water", sql: "SELECT j FROM static WHERE k = 'display.areas'" },
  HAS_LAKE_SECTION: { file: "conditions", sql:
    "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'lake_section'" },
  /** (T376) conditions: whether this release carries the watershed groups by name and by place (`basin_grid`). */
  HAS_BASIN_GRID: { file: "conditions", sql:
    "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'basin_grid'" },
  /** (T376) conditions: the grid's frame, its rows, and every group's name as sourced, each read once (`basinGrid.ts`). */
  BASIN_FRAME: { file: "conditions", sql: "SELECT w, s, dlon, dlat, cols, rows FROM basin_frame" },
  BASIN_GRID_ROWS: { file: "conditions", sql: "SELECT row, b FROM basin_grid ORDER BY row" },
  BASIN_NAMES: { file: "conditions", sql: "SELECT ix, basin_id, name FROM basin ORDER BY ix" },
  /** conditions: stations standing on these sections. */
  GAUGES_AT: (n: number) => ({ file: "conditions", sql:
    `SELECT lat, lon FROM gauge WHERE sid IN (${ids(n)}) AND lat IS NOT NULL AND lon IS NOT NULL` }),
  /** conditions: the lake road's second half — the lowest station in each lake, stably. */
  LAKE_STATIONS: (n: number) => ({ file: "conditions", sql:
    `SELECT item_id, min(station) AS station FROM lake_gauge WHERE item_id IN (${ids(n)}) GROUP BY item_id` }),
  /** conditions: EVERY gauged lake and its lowest station — the Conditions map's lake classes, once per release. */
  ALL_LAKE_STATIONS: { file: "conditions", sql:
    "SELECT item_id, min(station) AS station FROM lake_gauge GROUP BY item_id" },
  /** core: the sections of these items (the lake classes' second half). */
  SECTIONS_FOR_ITEMS: (n: number) => ({ file: "core", sql:
    `SELECT s.sid, i.item_id FROM item_section s JOIN item i ON i.ord = s.ord WHERE i.item_id IN (${ids(n)})` }),
  /** core: those same sections as one row a water, its sids one JSON text. */
  SECTIONS_BY_ITEM: (n: number) => ({ file: "core", sql:
    `SELECT i.item_id, json_group_array(s.sid) AS j FROM item_section s JOIN item i ON i.ord = s.ord WHERE i.item_id IN (${ids(n)}) GROUP BY i.item_id` }),
  /** (T2200) regs-sid: the answer keys of these blocks of 4096 section handles. */
  AKEY_BLOCKS: (n: number) => ({ file: "regs-sid", sql: `SELECT block, b FROM section_akey WHERE block IN (${ids(n)})` }),
  GAUGE_PLACES: (n: number) => ({ file: "conditions", sql: B.gaugePlaces(n) }),
  /** conditions: each station's own water and reach (T168, `gaugeWaters`). */
  GAUGE_WATERS: (n: number) => ({ file: "conditions", sql: B.gaugeWatersFor(n) }),
  /** (T1851) conditions: the gauges standing on these waters (`gaugesOnWater`). */
  GAUGES_ON_WATERS: (n: number) => ({ file: "conditions", sql: B.gaugesOnWaters(n) }),
  /** water: the `water_continue` links touching these waters, both ways (T168, `gaugeWaters`). */
  CONTINUE_LINKS: (n: number) => ({ file: "water", sql: B.continueLinks(n) }),
  /** water: the answer keys of a water's parts (part's primary key is (item_ord, part_ix)). */
  AKEYS_FOR_ORD: { file: "water", sql:
    "SELECT DISTINCT akey FROM part WHERE item_ord = ? AND akey IS NOT NULL ORDER BY akey" },
} as const;

/**
 * A file's own meta (format, section_handles, reach_digest, …), read by `info()` on core. Not in `RELEASE_QUERIES`, which
 * are held to the bundle's rows: each release file's meta is its own by design (the loader checks format and handles on
 * every open).
 */
export const META = { file: "core", sql: B.META } as const;
/** (T823) One key of the conditions file's own meta (the small-water sentence, `SMALL_WATER_TEXT_KEY`). */
export const CONDITIONS_META = { file: "conditions", sql: "SELECT v FROM meta WHERE k = ?" } as const;

/** Every single-file read, by its bundle name. Same SQL where the tables moved whole. */
export const RELEASE_QUERIES: Record<string, ReleaseQuery> = {
  ITEM: { file: "core", sql: B.ITEM, bundle: B.ITEM },
  SECTIONS_FOR_ITEM: { file: "core", sql: B.SECTIONS_FOR_ITEM, bundle: B.SECTIONS_FOR_ITEM },
  ITEM_FOR_SECTION: { file: "core", sql: B.ITEM_FOR_SECTION, bundle: B.ITEM_FOR_SECTION },
  SEARCH: { file: "core", sql: SEARCH, bundle: B.withArea(B.SEARCH, true) },
  SEARCH_PLACES: { file: "core", sql: B.SEARCH_PLACES, bundle: B.SEARCH_PLACES },
  /** The group names that only point: `see_pointer` is copied whole, so the SQL is the bundle's. */
  SEARCH_POINTERS: { file: "core", sql: B.SEARCH_POINTERS, bundle: B.SEARCH_POINTERS },
  GAUGE_FOR_SECTION: { file: "conditions", sql: B.GAUGE_FOR_SECTION, bundle: B.GAUGE_FOR_SECTION },
  GAUGE_POINTS: { file: "conditions", sql: B.GAUGE_POINTS, bundle: B.GAUGE_POINTS },
  LAKE_GAUGES: { file: "conditions", sql: B.LAKE_GAUGES, bundle: B.LAKE_GAUGES },
  CLIM_PARAMETERS: { file: "climate", sql: B.CLIM_PARAMETERS, bundle: B.CLIM_PARAMETERS },
  /** The bands are clim/3 in the release (float16, transposed: `packed.ts`); the parity test compares the decoded values.
   *  (T975) No DOWN_FROM: down/2's pointers are read by block (`CROSS.DOWN_BLOCK`), never by row. */
  CLIMATOLOGY: { file: "climate", sql: B.CLIMATOLOGY, bundle: B.CLIMATOLOGY },
};
