/**
 * (T376) THE WATERSHED GROUPS BY NAME AND BY PLACE: which group a point is in, and what the group is called — the
 * release's `conditions` tables `basin`, `basin_frame` and `basin_grid`, written by `pipeline/deliver/bundle/basin_grid.py`
 * (the format is stated there; `pipeline/tests/test_basin_grid.py` pins the same row bytes this file's test decodes).
 *
 * A basin is a watershed group: its id is the tiles' `basin_id` and `basinStandings`' key (the FWA WATERSHED_GROUP_CODE),
 * its name the layer's WATERSHED_GROUP_NAME as sourced ("Chilliwack River") — never reworded here.
 *
 * A grid cell is the group holding its centre (1/32° × 1/64°, ~2 × 1.7 km): a point within about a kilometre of a divide
 * may be answered with the group next door. Outside the grid, or in a cell no group holds (the sea): null.
 */
/** One watershed group: the id the map, `basinMembers` and `basinStandings` use, and its name as the source gives it. */
export interface Basin {
    readonly id: string;
    readonly name: string;
}
/** The grid's frame, in degrees (`basin_frame`). */
export interface BasinFrame {
    readonly w: number;
    readonly s: number;
    readonly dlon: number;
    readonly dlat: number;
    readonly cols: number;
    readonly rows: number;
}
/** The groups, decoded once: the group a point is in, and every group's name. */
export interface BasinGrid {
    /** The group holding the point's cell; null outside every group. A non-finite point is a caller's error: thrown. */
    at(lon: number, lat: number): Basin | null;
    /**
     * (T417) THE GROUP WITH THE LARGEST SHARE OF A BOX (west, south, east, north — the map's visible bounds): every cell
     * the box touches, each counted at its true ground area (a cell's width shrinks with cos(latitude)); null only when no
     * group holds any of them (open sea, outside B.C.). A box that is a single point is that point's cell — `at`. Equal
     * shares go to the group under the box's centre, then to the lower id, so the answer never depends on order.
     * A non-finite or inverted box is a caller's error: thrown.
     */
    mostIn(box: readonly [number, number, number, number]): Basin | null;
    /** Every group, by id. */
    readonly basins: ReadonlyMap<string, Basin>;
}
/** One row's runs as (exclusive end column, ix) — refused unless they cover the frame's columns exactly. */
export declare function decodeBasinRow(b: Uint8Array, cols: number): {
    ends: Uint32Array;
    ix: Uint32Array;
};
/**
 * The release's three tables, decoded. Every row of the frame must be present and every ix a row of `basin` names:
 * a grid that names a group the table does not would answer a group with no name, so it is refused here.
 */
export declare function decodeBasinGrid(frame: BasinFrame, rows: readonly {
    row: number;
    b: Uint8Array;
}[], names: readonly {
    ix: number;
    id: string;
    name: string;
}[]): BasinGrid;
