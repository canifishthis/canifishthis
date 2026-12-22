/**
 * HOW AN ANSWER IS MADE FROM ROWS (P11), once: the name ranking, the gauge link, the series join, the downstream walks.
 * `makeReleaseSource` (`../release/source.ts`) asks the release's files and hands the rows here; a test may hand rows
 * from any SQLite with the pipeline bundle's columns. (Its second reader, the dev bundle's, was retired in T61.)
 */
import { type Band, type Bbox, type ChartSpan } from "@app/core";
import { type Observations } from "../feed/http";
import type { Aged, GaugeLink, GaugeWaters, NameHit, NearHit, Parameter, PanelRoute, PointerHit, SectionId, Series, StationId } from "../index";
import { type Cell, type Row } from "./db";
/**
 * A section handle out of SQLite.
 *
 * ONE conversion, so nothing can decide for itself that a section is a string again. A
 * section is an integer handle into the atlas's section_handles.txt — see the SectionId
 * doc in ../index. A null handle is a build defect (every section-keyed row is keyed by a
 * NOT NULL column), so it fails here rather than becoming section 0, which exists and is a
 * real piece of river.
 */
export declare const sid: (v: Cell) => SectionId;
/**
 * Search candidates (rows of `SEARCH`) to the hits a reader sees: ONE row per ITEM — an item matched by both its name
 * and an alias is one result, and the better of the two matches is the one it keeps — in core's order (`rankWaters`).
 */
export declare function rankNameHits(query: string, rows: readonly Row[], limit: number): NameHit[];
/**
 * `SEARCH_POINTERS` rows (one per named row) to pointer hits — one per pointer row, its named waters in the book's
 * order (`ix`) — in core's order (`rankPointers`), at most `limit`.
 */
export declare function pointerHits(query: string, rows: readonly Row[], limit: number): PointerHit[];
/**
 * (T224) Each hit's name sources, from `name_source` rows (item_id, name, label): the shown name's (`nameSource`) and
 * the matched alias's (`matchedSource`). A name with no row is official (or the release predates the table): null.
 */
export declare function withNameSources(hits: NameHit[], rows: readonly Row[]): NameHit[];
/** Each hit's nearest-town line, from its rings (rows with item_id, name, kind, lat, lon, km; nearest first). */
export declare function withNear(hits: NameHit[], rings: readonly Row[]): NameHit[];
/** One `WATERS_NEAR`-shaped row to a hit, with its size signals. */
export declare function nearHit(r: Row): NearHit;
/**
 * One gauge row -> one GaugeLink, or null.
 *
 * Both gauge accessors funnel through here so a reach and a whole water can never describe
 * the same station differently — the failure the shared-logic rule exists to prevent.
 *
 * Both magnitudes are real and stored: `reach_mag` is this section's, `gauge_mag` the gauge
 * node's. Their ratio is what the trust band was cut from, so a sheet can show its working
 * — "this station drains 40x your reach" — rather than asserting a word. A 0 here means
 * the bundler had no magnitude for that node, which the trace model renders as "not known".
 */
export declare function link(r: Row | undefined, section: SectionId | null, live: ReadonlySet<string> | null): GaugeLink | null;
/**
 * The envelope blob to 73 pentads. `clim/1` (the bundle) is per pentad `u8 pentad, 5 × float32 LE`; `clim/2` the same
 * with float16 (MINIMAL-PACKAGING §4). A short or ragged blob is treated as no envelope rather than half of one: a band
 * built from a truncated read would be silently wrong at exactly one time of year.
 * (T686) `clim/3` (a climate/2 release) is clim/2's float16 bits transposed + delta (`release/packed.ts`): it is decoded
 * back to clim/2 first, and a blob that does not parse THROWS (the decoder's own check, W46). (T975) A release's
 * climatology is clim/3 alone: the climate/1 file (clim/2 stored as it is) is no longer read.
 */
export declare function pentadsOf(raw: Uint8Array | ArrayBuffer | null | undefined, codec: "clim/1" | "clim/2" | "clim/3"): (Band | null)[];
/** IEEE 754 half precision to a number (`DataView.getFloat16` is not on every engine the app runs on). */
export declare function f16(h: number): number;
/**
 * (T1039) A STATION'S SERIES: the feed's observations over the release's climatology blob for that quantity (clim/3, T975).
 * The one expression the release source's `gaugeSeries` and the gauge page's source (`stationChartSource`) answer with, so
 * the page and the app chart one gauge from the same arithmetic.
 */
export declare function climSeries(bands: Uint8Array | null | undefined, obs: Observations | null, span: ChartSpan, param: Parameter, model?: string): Aged<Series> | null;
/**
 * THE JOIN. Observations from the feed, envelope from the bundle, one axis.
 *
 * They live apart because they change apart: a reading is thirty minutes old and a
 * climatology is a year old, and putting the envelope in the feed would mean
 * republishing 440 stations' history every half hour to carry numbers that did not
 * move. Neither half is a chart on its own — a line with no envelope cannot say
 * whether today is unusual, and an envelope with no line does not say where today is.
 *
 * TWO SPANS, TWO DIFFERENT AXES:
 *
 *   72h    the observations, at 30-minute steps, over the envelope for those days.
 *          What is the river doing right now.
 *   year   the whole envelope, 73 pentads, with today's reading marked on it. There
 *          are NO observations here and that is honest rather than missing: the daily
 *          record for the current year is not published anywhere we read. The shape of
 *          the year and where today sits in it is the question, and it is answered.
 *   week   (T1206) the last 7 days: the feed's daily means for the days before its 30-minute
 *          readings start, then those readings (`fineFrom` says where), over the envelope.
 */
export declare function seriesOf(pentads: (Band | null)[], obs: Observations | null, span: ChartSpan, param: Parameter, model?: string, draft?: boolean): Aged<Series> | null;
/**
 * (T256) THE CHART BEFORE ITS ENVELOPE: the feed's observations and forecast as `seriesOf` lays them out, with no
 * normal-range band — what the Conditions chart draws while the release's climatology (`climate`, ~1.4 MB) is still on
 * its way on a poor line. NEVER an answer to keep: the UI asks it under its own key, and the series with the band
 * replaces it. Null with no observations. `param` absent: the quantity the observations declare (`shownParameter`).
 */
export declare function draftSeriesOf(obs: Observations | null, span: ChartSpan, param?: Parameter, model?: string): Aged<Series> | null;
/** The stored downstream pointer from a section, or null at the edge of the pointers. */
export type DownOf = (from: SectionId) => Promise<SectionId | null>;
/**
 * Walk the stored pointers from `from`. They exist only inside a gauge's watershed, which is
 * exactly the path this walks — so running out of pointers IS the end of the trace.
 */
export declare function traceDown(down: DownOf, from: SectionId): Promise<SectionId[]>;
/**
 * Every donor in a panel, placed on the map with the water between.
 *
 * ONE WALK SERVES BOTH DIRECTIONS, because the stored pointers only go downstream.
 *
 * A donor UPSTREAM of the spot is reached by walking down FROM THE GAUGE until the
 * spot turns up; a donor downstream by walking down from the spot until the gauge
 * does. Same walk, ends swapped — so there is one implementation and no chance of the
 * two directions disagreeing about what a route is.
 *
 * The walk stops at `stop` or at the edge of the pointers, and returns null if it
 * never arrives: a chain that runs past its target is not a route to it, and drawing
 * it would light up water the gauge has nothing to do with.
 */
export declare function routesOf(section: SectionId, members: readonly {
    station: StationId;
    role: "up" | "down";
}[], places: ReadonlyMap<string, {
    name: string;
    section: SectionId | null;
    lon: number | null;
    lat: number | null;
    tidal?: boolean;
    backwater?: boolean;
    diversion?: boolean;
}>, down: DownOf, along?: RouteFacts): Promise<PanelRoute[]>;
/**
 * (T252) THE UNIT OF `section_down.len` — the pipeline's `DOWN_LEN_UNIT_M` (pipeline/gauges/consume/shed.py), the one
 * number both sides agree on: a reach's length along the flow path is stored as a count of these.
 */
export declare const DOWN_LEN_UNIT_M = 100;
/** A stored `section_down.len` as metres; null for a row with none. */
export declare const decodeLen: (v: unknown) => number | null;
/** (T252) What `routesOf` may also read: each section's length along the flow path, and the water a section is on. */
export interface RouteFacts {
    /** (T296) Whether `s` is a lake (`section_down.lake`); null where the release does not say (one cut before it). */
    lakeOf?: (s: SectionId) => Promise<boolean | null>;
    /** Metres a walk down the pointers covers crossing `s` (`section_down.len`); null where the release has none. */
    lenOf?: (s: SectionId) => Promise<number | null>;
    /** The water `s` is on (its name and kind); null for an unnamed section. */
    nameOf?: (s: SectionId) => Promise<{
        name: string;
        kind: string;
    } | null>;
}
/**
 * (T252) METRES ALONG THE RIVER from the spot to the gauge, over `path` (spot first, gauge last). The spot is taken at
 * the middle of its reach, and a station stands at the DOWNSTREAM end of its own reach (schema.sql `section_gauge`):
 *   gauge downstream   half the spot + every reach after it, the gauge's own included (the walk crosses all of it)
 *   gauge upstream     every reach between + half the spot (the gauge's own reach lies above where it stands)
 *   on another water   half the spot + the spot's reaches down to the confluence, then the gauge's water's reaches
 *                      below the gauge down to it (the confluence reach itself, where they meet, counts 0)
 * Null when any length it needs is unknown — never a sum with a hole in it.
 */
export declare function alongMetres(path: readonly SectionId[], role: "up" | "down", join: number | undefined, lenOf: (s: SectionId) => Promise<number | null>): Promise<number | null>;
/**
 * (T252) WHICH WATER ENTERS AT THE CONFLUENCE: the side (`gauge` / `spot`) whose arriving reach is the TRIBUTARY, whose
 * mouth the confluence is — a stream on another water than the confluence reach's. The other side is the river going
 * on: the same water, or a lake it drains (Pitt Lake above the lower Pitt). Two streams both on other waters (two forks
 * making a third river): the gauge's side, the common case. `water` the tributary's name, absent when it is unnamed.
 */
export declare function joinWater(path: readonly SectionId[], join: number, nameOf: (s: SectionId) => Promise<{
    name: string;
    kind: string;
} | null>): Promise<{
    side: "spot" | "gauge";
    water: string | null;
} | null>;
/** `gaugePlaces` rows to the map `routesOf` reads. */
export declare function placesOf(rows: readonly Row[]): Map<string, {
    name: string;
    section: SectionId | null;
    lon: number | null;
    lat: number | null;
    tidal: boolean;
    backwater: boolean;
    diversion: boolean;
}>;
/** The station's own quantities, from `CLIM_PARAMETERS` rows: only discharge and level. */
export declare function parametersOf(rows: readonly Row[]): Parameter[];
/**
 * A water's box from its `part_geo` rows (w, s, e, n, mid_lon, mid_lat), `perDegree` units to a degree: 1 in the
 * bundle (REAL degrees), 1e6 in the release (integer microdegrees, the pack's units). One conversion for both readers.
 */
export declare function boxOfGeoRows(rows: readonly Row[], perDegree: 1 | 1_000_000): Bbox | null;
/**
 * (T293) A POINT ON A WATER from its `part_geo` rows: each part's `mid` is a point on that part's own line (the middle of
 * its main stem; a polygon's representative point — `topology.point_on`); of those, the one nearest the middle of the
 * water's box. Null with no rows. The same units as `boxOfGeoRows`. (T466) With the part's midpoint section
 * (`part_geo.mid_sid`, when the rows carry it): `sid`, the section the point is on — where the walkthrough's "Show me"
 * picks the water for a spot.
 */
export declare function pointOfGeoRows(rows: readonly Row[], perDegree: 1 | 1_000_000): {
    lat: number;
    lon: number;
    sid?: number;
} | null;
/**
 * THE WATERS JOINED TO THESE across `water_continue` (T168), both ways and transitively, as ords — one system, as
 * `build_panels.own_distances` reads a water's own gauges: a river that changes its name is one water (the Chilliwack
 * and the Vedder). `linked` answers the links touching a set of ords (`ord`, `next_ord` rows). Bounded: the province
 * has 17 links, and a cycle cannot loop because every ord is visited once.
 */
export declare function continuedOrds(start: readonly number[], linked: (ords: number[]) => Promise<readonly Row[]>): Promise<number[]>;
/** `gauge` rows (`station`, `item_id`, `sid`) and a section's waters, as `WaterSource.gaugeWaters` answers them. */
export declare function gaugeWatersOf(waters: readonly string[], rows: readonly Row[]): GaugeWaters;
