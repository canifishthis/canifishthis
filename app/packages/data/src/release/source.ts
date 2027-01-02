/**
 * THE RELEASE READER (P11): a WaterSource over the release's files, through the loader (lazy, verified, per file).
 *
 * THE APP'S ONE DATA READER (the dev bundle reader was retired, T61). It asks each file for its own tables: a query
 * cannot JOIN across two files, and the reads that matter most here are exactly those — search's nearest towns
 * (near → core), the gauge for a water (core → conditions), the lake road (core → conditions), the panels (paint's
 * arrays, which are not SQL at all). Everything that turns rows into an ANSWER lives in `../sql/shared` (the SQL in
 * `../sql/queries`, written in the pipeline bundle's table names) and is held to one conformance suite
 * (`app/conformance`), run against a hand-written fixture and a release cut by the builder.
 *
 *   single-file reads    `RELEASE_QUERIES` (`./queries.ts`), each on the file the contract says holds its table
 *   cross-file reads     two KEYED reads joined in code (`CROSS`), never a join across files
 *   panels, basins       paint's decoded arrays (`Paint.panelOf`, `members`, `basins`) + flow-area's target areas
 *   lake modes           `lakes` (`lakeFacts`): per lake section, surveyed and last stocked — the map's Depth / Stocked
 *   water facts          (T1332) `water-facts` (`waterFacts`): per water ord, the Info tab's facts
 *   charts, stocking     no per-lake sheet or release list is shipped: `lakeInfo` null, `stockingHistory` empty,
 *                        search's `stocked` false
 *   regulations          `regulationKeys`: core → water → the key's region file (`loader.regionDb`)
 *
 * What it opens, and when, is the loader's to say: paint at start, core on the first tap or search (a result's "near X"
 * is core's `item_near`), near on the first near-search, conditions on the first gauge question (the lake road is its
 * `lake_section`), down on the first downstream walk, climate on the first chart, flow-area on the first panel, geo on
 * the first water map or box, water and regs-<region> on the first water opened in that region. A release cut before
 * T182 holds down / climate / geo's tables in their old files and has no `item_near` / `lake_section`: each read then
 * goes the old way (`fileFor`; the two has-table checks below).
 */
import { describeBy, nextTurn, now, shownParameter, SEARCH_SLICE_MS, SMALL_WATER_TEXT_KEY, NEAR_STEPS, NEARBY, type IndexCut, type IndexWater, type LakeRules, type NearPlace, type SearchIndexData, type WaterFix, OTHER_NAME_SOURCES, type OtherName, loadOnce, loadOnceBy, salmonBankLabels } from "@app/core";
import { num, str, type Db, type Row } from "../sql/db";
import * as BQ from "../sql/queries";
import { boxOfGeoRows, climSeries, pointOfGeoRows, continuedOrds, gaugeWatersOf, link, nearHit, ownStations, parametersOf, placesOf, pointerHits, rankNameHits, routesOf, sid,
         traceDown, withNear, decodeLen, type DownOf, type RouteFacts } from "../sql/shared";
import type { Observations } from "../feed/http";
import type { SameNames, WaterPlace } from "../source";
import type { Aged, BasinMember, BundleCounts, BundleInfo, GaugeLink, ItemId, NameHit, NearHit, Panel, PanelMember,
              PlaceHit, PlaceId, PointerHit, Reading, WaterSource, SectionId, StationId, Water } from "../index";
import type { DbName, ReleaseLoader } from "./loader";
import type { SalmonOnDevice } from "../feed/salmon";
import { buildStandingClasses, type StandingClasses } from "../standing";
import { buildTemperatureClasses, type OwnGaugedSection, type TemperatureClasses } from "../temperature";
import { decodeBasinGrid, type BasinGrid } from "../basinGrid";
import { parseItemPoint } from "../regs/placeFacts";
import { CONDITIONS_META, CROSS, fileFor, META, RELEASE_QUERIES as R, type PackName, type PackedRead } from "./queries";
import { decodeDownBlock, decodeNear, DOWN_BLOCK_BITS, downSlot, invertNear, type DownBlock,
         bandsOf, type NearByOrd } from "./packed";

/** The lowest SQLite parameter ceiling any driver may have been compiled with. */
const CHUNK = 500;

async function chunked<T>(keys: readonly T[], each: (part: T[]) => Promise<Row[]>): Promise<Row[]> {
  const out: Row[] = [];
  for (let i = 0; i < keys.length; i += CHUNK) out.push(...await each(keys.slice(i, i + CHUNK)));
  return out;
}

/** One town as search reads it. */
const indexPlace = (r: Row): PlaceHit => ({ place: str(r.place_id) as PlaceId, name: str(r.name), kind: str(r.kind),
                                            lat: Number(r.lat), lon: Number(r.lon), pop: num(r.pop) });

/** The waters of `items` as search reads them, each with its town and its regions and units. */
async function indexWaters(items: readonly Row[], near: readonly Row[], areas: readonly Row[]): Promise<IndexWater[]> {
  const nearOf = new Map<number, NearPlace[]>();
  // (T1578) the rows are tens of thousands: a phone is offered its turn between slices (`eachSliced`), never held a second
  await eachSliced(near, (r) => {
    const list = nearOf.get(Number(r.ord)) ?? [];
    list.push({ name: str(r.name), kind: str(r.kind), lat: Number(r.lat), lon: Number(r.lon), km: Number(r.ckm) / 100 });
    nearOf.set(Number(r.ord), list);
  });
  const areaOf = new Map(areas.map((r) => [Number(r.ord), r]));
  const csv = (v: unknown): string[] => (v == null || v === "" ? [] : String(v).split(","));
  return mapSliced(items, (r): IndexWater => {
    const a = areaOf.get(Number(r.ord));
    return { item: str(r.item_id), name: str(r.name), kind: str(r.kind), size: num(r.size), areaHa: num(r.area_ha),
             pieces: Number(r.pieces ?? 0), regions: a ? csv(a.regions) : [], mus: a ? csv(a.mus) : [],
             near: describeBy(nearOf.get(Number(r.ord)) ?? []) };
  });
}

/** SQLite's BINARY collation on ASCII-and-beyond names, as the bundle's `ORDER BY ... name` sorted them. */
const binary = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** What a source is handed beside its data. */
export interface SourceOptions {
  /** The live feed. Absent means conditions render as "we could not check", never as a number. */
  feed?: LiveReads & { toKeep?(): LiveReads };
}

/** What the source asks the live feed. */
interface LiveReads {
  now(station: StationId): Promise<Aged<Reading> | null>;
  /** Raw observations, with no envelope — this source supplies the other half. */
  observations?(station: StationId): Promise<Observations | null>;
  /**
   * The stations transmitting right now — membership IS the answer.
   *
   * The release deliberately holds no liveness column: any boolean it baked in would be right the week it was cut
   * and wrong months later. This is the resident index the map already loads to colour its dots, so asking it costs
   * a set lookup.
   *
   * Absent means we could not check. Then nothing is preferred over anything else, which is correct — an unknown
   * must not read as "not transmitting".
   */
  live?(): Promise<ReadonlySet<string> | null>;
  /** (T1769) The stations that may report, a quiet one included (`GaugeFeed.realtime`). */
  realtime?(): Promise<ReadonlySet<string> | null>;
}

/** (T1578) `f` over `rows`, the event loop offered its turn every `SEARCH_SLICE_MS` of work (a phone's JS thread is never held long). */
async function eachSliced<R>(rows: readonly R[], f: (r: R) => void): Promise<void> {
  let start = now();
  for (const r of rows) {
    f(r);
    if (now() - start >= SEARCH_SLICE_MS) { await nextTurn(); start = now(); }
  }
}
async function mapSliced<R, T>(rows: readonly R[], f: (r: R) => T): Promise<T[]> {
  const out: T[] = [];
  await eachSliced(rows, (r) => { out.push(f(r)); });
  return out;
}

/** How many rows one packed read asks for: a few milliseconds in the phone's one queue of reads, and as few to open. */
export const PACKED_PAGE = 2000;

export function makeReleaseSource(loader: ReleaseLoader & Partial<SalmonOnDevice>, opts: SourceOptions = {}): WaterSource {
  // (T256) core and water are read routed: each read from the whole file or the focus region's answer slice covering it
  const db = (n: DbName): Promise<Db> =>
    (n === "core" || n === "water") && loader.routed ? Promise.resolve(loader.routed(n)) : loader.db(n);
  /** The file a query's table is in, in this release (T182 `MOVED_FROM`). */
  const at = (q: { file: string }) => fileFor(loader.manifest.files, q.file as PackName) as DbName;
  const all = async (q: { file: string; sql: string }, ...p: (string | number | null)[]) =>
    (await db(at(q))).all(q.sql, ...p);
  const get = async (q: { file: string; sql: string }, ...p: (string | number | null)[]) =>
    (await db(at(q))).get(q.sql, ...p);
  /** The rows of a packed read (`queries.ts` `packed`), as the plain read would give them. */
  const packedRows = async (q: PackedRead, ...p: number[]): Promise<Row[]> =>
    (JSON.parse(str((await get(q, ...p))!.j)) as Row[string][][]).map((v) => {
      const r: Row = {};
      q.cols.forEach((c, i) => { r[c] = v[i]!; });
      return r;
    });
  /** `f` over a packed read's pages, by `ord`: a page's rows lie after ord `after`, up to `last`. */
  const eachPage = async (q: PackedRead, f: (rows: readonly Row[], after: number, last: number) => Promise<void>): Promise<void> => {
    for (let after = -1; ;) {
      const rows = await packedRows(q, after, PACKED_PAGE);
      if (!rows.length) return;
      const last = Number(rows[rows.length - 1]!.ord);
      await f(rows, after, last);
      if (rows.length < PACKED_PAGE) return;
      after = last;
    }
  };
  /** Whether a file holds a table added after the committed fixture releases were cut (T182), asked once. */
  const has = (q: { file: string; sql: string }): (() => Promise<boolean>) => loadOnce(() => get(q).then((r) => !!r));
  const hasItemNear = has(CROSS.HAS_ITEM_NEAR), hasLakeSection = has(CROSS.HAS_LAKE_SECTION);
  const hasItemAlias = has(CROSS.HAS_ITEM_ALIAS);
  /** (T555) What `item_alias` says an id became (null: no alias, or a core cut before the table). Asked only for an id
   *  the release does not hold, so a current id costs no extra read. */
  const aliasOf = async (id: string): Promise<ItemId | null> => {
    if (!(await hasItemAlias())) return null;
    const a = await get(CROSS.ITEM_CURRENT, id);
    return a ? (str(a.item_id) as ItemId) : null;
  };
  /**
   * (T555) THE ONE RESOLVER of a saved item id: the id itself when core holds it, else what `item_alias` says it became
   * (an id a later build absorbed), else null. Every by-id entry point goes through here, so a saved spot, alert or recent
   * search follows an absorbed water. A core cut before `item_alias` has no aliases.
   */
  const currentItem = async (id: string, held: (id: string) => Promise<Row | undefined | null>): Promise<[string, Row] | null> => {
    const own = await held(id);
    if (own) return [id, own];
    const now = await aliasOf(id);
    const row = now === null ? null : await held(now);
    return now !== null && row ? [now, row] : null;
  };
  /** (T555) The id `id` names in this release (itself, or what absorbed it), or null: `currentItem` over the item's ord. */
  const nowId = async (id: ItemId): Promise<ItemId | null> =>
    ((await currentItem(id, (i) => get(CROSS.ITEM_ORD, i)))?.[0] as ItemId | undefined) ?? null;
  /** core: the ords a water's geometry is read by (`GEO_ORDS`) — (T555) an id the release no longer holds follows item_alias. */
  const geoOrds = async (item: ItemId): Promise<number[]> => {
    const of = async (id: string) => (await all(CROSS.GEO_ORDS, id)).map((r) => Number(r.ord));
    const own = await of(item);
    if (own.length) return own;
    const now = await aliasOf(item);
    return now ? of(now) : [];
  };
  const hasItemArea = has(CROSS.HAS_ITEM_AREA);
  /** (T927) the boundary places search finds; none from a core cut before `cut_place`. */
  const hasCutPlace = has(CROSS.HAS_CUT_PLACE);
  /** (T1425) the shared-name waters' points; none from a core cut before `item_place`. */
  const hasItemPlace = has(CROSS.HAS_ITEM_PLACE);
  const hasOtherName = has(CROSS.HAS_OTHER_NAME);
  /**
   * (T686) down/2: the pointers in blocks of 4096 sids, each block read and decoded once (a walk stays in a few blocks).
   * (T975) the only form read: a release cut before T182 holds the same blocks in conditions (`fileFor`).
   */
  const downBlocks = loadOnceBy<number, DownBlock | null>();
  const downBlock = (block: number): Promise<DownBlock | null> => downBlocks.get(block, () =>
    get(CROSS.DOWN_BLOCK, block).then((r) => {
      if (!r) return null;
      if (!(r.b instanceof Uint8Array)) throw new Error(`down/2: block ${block} is not bytes`);
      return decodeDownBlock(block, r.b);
    }));
  /** down/2: the block and row of `s`'s pointer; null: `s` has none. */
  const downRow = async (s: SectionId | number): Promise<[DownBlock, number] | null> => {
    const n = Number(s), b = await downBlock(Math.floor(n / 2 ** DOWN_BLOCK_BITS));
    const i = b ? downSlot(b, n) : -1;
    return b && i >= 0 ? [b, i] : null;
  };
  const down: DownOf = async (at) => {
    const r = await downRow(at);
    return r ? sid(r[0].down[r[1]]!) : null;
  };
  /** (T252) a route's facts beyond its path: reach lengths and lakes (down) and water names (core). */
  const routeFacts = async (): Promise<RouteFacts> => {
    // (T2149) the reaches of these ways are on few waters: each water is read once per question
    const items = loadOnceBy<string, Row | undefined>();
    return {
      // (T686) down/2 always carries both (a NULL len is packed as such)
      lenOf: async (s: SectionId) => { const r = await downRow(s); return r ? decodeLen(r[0].len[r[1]]) : null; },
      lakeOf: async (s: SectionId) => { const r = await downRow(s); return r ? r[0].lake[r[1]] === 1 : false; },
      nameOf: async (s: SectionId) => {
        const r = await get(R.ITEM_FOR_SECTION!, s);
        const id = r ? str(r.item_id) : null;
        const item = id === null ? null : await items.get(id, () => get(R.ITEM!, id));
        return item ? { name: str(item.name), kind: str(item.kind) } : null;
      },
    };
  };
  const live = async () => (await opts.feed?.live?.()) ?? null;

  /** The sections of a water (core), in the water's own order. */
  const sectionsOf = async (item: ItemId): Promise<SectionId[]> =>
    (await all(R.SECTIONS_FOR_ITEM!, item)).map((r) => sid(r.sid));

  /** every town, read once for search and for the waters of one name */
  const townRows = loadOnce(() => all(CROSS.INDEX_PLACES).then((rs) => rs.map(indexPlace)));
  /**
   * (T686) near/2: one packed row per town. A town's waters are its own blob; the by-water reads (a water's towns, and
   * how many) read every blob once and invert them (`invertNear`). Each answers in the rows and order near/1's SQL gave
   * (T975: near/1 itself is no longer read), so everything after reads them as before.
   */
  const nearByOrd = loadOnce((): Promise<NearByOrd> => all(CROSS.NEAR_ALL_BLOBS).then((rows) =>
    invertNear(rows.map((r) => {
      if (!(r.b instanceof Uint8Array)) throw new Error(`near/2: town ${String(r.place_id)} is not bytes`);
      return { place_id: Number(r.place_id), b: r.b };
    }))));
  /** The towns of one chunk of ords: rows (ord, place_id, ckm) by (ckm, place_id). */
  const ringsOfOrds = async (ords: readonly number[]): Promise<Row[]> => {
    const ix = await nearByOrd(), out: { ord: number; place_id: number; ckm: number }[] = [];
    for (const o of new Set(ords)) {
      const [a, z] = ix.range(o);
      for (let k = a; k < z; k++) out.push({ ord: o, place_id: ix.place[k]!, ckm: ix.ckm[k]! });
    }
    // ORDER BY ckm, place_id (rows equal on both keep no order in SQL either: one town names a water once)
    return out.sort((x, y) => x.ckm - y.ckm || x.place_id - y.place_id || x.ord - y.ord);
  };
  const townCounts = async (ords: readonly number[]): Promise<Row[]> => {
    const ix = await nearByOrd();
    return [...new Set(ords)].flatMap((o) => { const [a, z] = ix.range(o); return z > a ? [{ ord: o, n: z - a }] : []; });
  };
  /** A town's waters, nearest first (ckm, then ord), at most `limit`. */
  const nearPlace = async (id: string | number, limit: number): Promise<Row[]> => {
    const r = await get(CROSS.NEAR_TOWN_BLOB, id);
    if (!r) return [];
    if (!(r.b instanceof Uint8Array)) throw new Error(`near/2: town ${String(id)} is not bytes`);
    const t = decodeNear(r.b), n = Math.min(limit, t.ord.length);
    return Array.from({ length: n }, (_, i) => ({ ord: t.ord[i]!, ckm: t.ckm[i]! }));
  };

  /** The towns these waters come near (near → core), nearest first; rows shaped like the bundle's NEAR_FOR_ITEMS. */
  async function ringsFor(items: readonly string[], perItem = Infinity): Promise<Row[]> {
    const ords = await chunked(items, (c) => all(CROSS.ORDS_FOR_ITEMS(c.length), ...c));
    if (!ords.length) return [];
    const itemOf = new Map(ords.map((r) => [Number(r.ord), str(r.item_id)]));
    const rings = await chunked([...itemOf.keys()], (c) => ringsOfOrds(c));
    const placeIds = [...new Set(rings.map((r) => Number(r.place_id)))];
    const places = new Map((await chunked(placeIds, (c) => all(CROSS.PLACES(c.length), ...c)))
      .map((p) => [Number(p.place_id), p]));
    const taken = new Map<number, number>();
    const out: Row[] = [];
    for (const r of rings) {
      const p = places.get(Number(r.place_id));
      if (!p) continue;                                   // a town with no position is not a ring
      const o = Number(r.ord), n = taken.get(o) ?? 0;
      if (n >= perItem) continue;
      taken.set(o, n + 1);
      out.push({ item_id: itemOf.get(o)!, name: p.name, kind: p.kind, lat: p.lat, lon: p.lon,
                 km: Number(r.ckm) / 100 });
    }
    return out;
  }

  /**
   * A search row's town(s) for these waters (core: `item_near`, then `place`), rows shaped like `ringsFor`'s: what
   * `describeBy` names from every ring is among them (pipeline `build.core_near`). A core without `item_near` reads
   * every ring from near, as before.
   */
  async function townsFor(items: readonly string[]): Promise<Row[]> {
    if (!(await hasItemNear())) return ringsFor(items);
    const ords = await chunked(items, (c) => all(CROSS.ORDS_FOR_ITEMS(c.length), ...c));
    if (!ords.length) return [];
    const itemOf = new Map(ords.map((r) => [Number(r.ord), str(r.item_id)]));
    const near = await chunked([...itemOf.keys()], (c) => all(CROSS.NEAR_TOWNS_FOR_ORDS(c.length), ...c));
    const placeIds = [...new Set(near.map((r) => Number(r.place_id)))];
    const places = new Map((await chunked(placeIds, (c) => all(CROSS.PLACES(c.length), ...c)))
      .map((p) => [Number(p.place_id), p]));
    return near.flatMap((r) => {
      const p = places.get(Number(r.place_id));
      return p ? [{ item_id: itemOf.get(Number(r.ord))!, name: p.name, kind: p.kind, lat: p.lat, lon: p.lon,
                    km: Number(r.ckm) / 100 }] : [];
    });
  }

  /**
   * sid → the lowest station in a lake holding it: conditions' `lake_section` (T182); a conditions cut before it, the
   * two keyed halves (core: section → items; conditions: items → lake_gauge).
   */
  async function lakeRoad(sections: readonly SectionId[]): Promise<Map<SectionId, StationId>> {
    const out = new Map<SectionId, StationId>();
    if (!sections.length) return out;
    if (await hasLakeSection()) {
      for (const r of await chunked(sections, (c) => all(CROSS.LAKE_SECTIONS(c.length), ...c)))
        out.set(sid(r.sid), str(r.station) as StationId);
      return out;
    }
    const owners = await chunked(sections, (c) => all(CROSS.ITEMS_FOR_SECTIONS(c.length), ...c));
    const items = [...new Set(owners.map((r) => str(r.item_id)))];
    const lakes = new Map((await chunked(items, (c) => all(CROSS.LAKE_STATIONS(c.length), ...c)))
      .map((r) => [str(r.item_id), str(r.station)]));
    for (const r of owners) {
      const st = lakes.get(str(r.item_id));
      if (st === undefined) continue;
      const s = sid(r.sid), had = out.get(s);
      if (had === undefined || st < had) out.set(s, st as StationId);   // min over every lake the section is in
    }
    return out;
  }

  /** paint's section order (flow-area's), as prefix sums over its runs. */
  const indexOf = loadOnce(() => loader.paint().then((p) => {
    const { starts, counts } = p.runs;
    const before = new Uint32Array(starts.length);
    for (let i = 1; i < starts.length; i++) before[i] = before[i - 1]! + counts[i - 1]!;
    return (s: number) => {
      let lo = 0, hi = starts.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (s < starts[mid]!) hi = mid - 1;
        else if (s >= starts[mid]! + counts[mid]!) lo = mid + 1;
        else return before[mid]! + (s - starts[mid]!);
      }
      return null;
    };
  }));
  /** paint's members by panel, in member order. */
  const membersOf = loadOnce(() => loader.paint().then((p) => {
    const out = new Map<number, PanelMember[]>();
    for (const m of [...p.members].sort((a, b) => a.panel - b.panel || a.ord - b.ord)) {
      const list = out.get(m.panel) ?? [];
      list.push({ station: m.station as StationId, role: m.role, areaKm2: m.areaKm2, years: m.years,
                  regulated: m.regulated, sameRiver: m.sameRiver, ...(m.lead ? { lead: m.lead } : {}),
                  ...(m.lake ? { throughLake: true as const } : {}) });
      out.set(m.panel, list);
    }
    return out;
  }));
  /** paint's basins, by basin. */
  const basinsOf = loadOnce(() => loader.paint().then((p) => {
    const out = new Map<string, BasinMember[]>();
    for (const b of p.basins) {
      const list = out.get(b.basin) ?? [];
      list.push({ station: b.station as StationId, areaKm2: b.areaKm2, years: b.years, regulated: b.regulated, insideKm2: b.insideKm2 });
      out.set(b.basin, list);
    }
    return out;
  }));
  /**
   * (T376) THE WATERSHED GROUPS BY NAME AND BY PLACE — conditions' `basin`, `basin_frame`, `basin_grid`, decoded once. A
   * release cut before them is REFUSED (thrown, and asked again next time), never answered as "in no group".
   */
  const hasBasinGrid = has(CROSS.HAS_BASIN_GRID);
  const basinGrid = loadOnce(async (): Promise<BasinGrid> => {
    if (!(await hasBasinGrid()))
      throw new Error("basins: this release carries no watershed groups (its conditions file has no basin_grid, cut before T376)");
    const [f, rows, names] = await Promise.all([get(CROSS.BASIN_FRAME), all(CROSS.BASIN_GRID_ROWS), all(CROSS.BASIN_NAMES)]);
    if (!f) throw new Error("basins: the release's basin_frame is empty");
    const n = (v: Row[string], what: string): number => {
      const x = num(v);
      if (x === null || !Number.isFinite(x)) throw new Error(`basins: ${what} is not a number`);
      return x;
    };
    return decodeBasinGrid(
      { w: n(f.w, "w"), s: n(f.s, "s"), dlon: n(f.dlon, "dlon"), dlat: n(f.dlat, "dlat"), cols: n(f.cols, "cols"),
        rows: n(f.rows, "rows") },
      rows.map((r) => {
        if (!(r.b instanceof Uint8Array)) throw new Error(`basins: basin_grid row ${String(r.row)} is not bytes`);
        return { row: n(r.row, "a grid row"), b: r.b };
      }),
      names.map((r) => {
        if (r.basin_id == null || r.name == null) throw new Error(`basins: basin ${String(r.ix)} has no id or name`);
        return { ix: n(r.ix, "a basin ix"), id: str(r.basin_id), name: str(r.name) };
      }));
  });
  /**
   * THE LAKE ROAD, whole: every section of a gauged lake, the lowest station over every lake holding it —
   * conditions' `lake_section` as it is (T182), or, cut before it, built from lake_gauge + core's sections.
   */
  async function wholeLakeRoad(): Promise<Map<number, StationId>> {
    const lakes = new Map<number, StationId>();
    if (await hasLakeSection()) {
      for (const r of await all(CROSS.ALL_LAKE_SECTIONS)) lakes.set(Number(r.sid), str(r.station) as StationId);
      return lakes;
    }
    const stationOf = new Map((await all(CROSS.ALL_LAKE_STATIONS)).map((r) => [str(r.item_id), str(r.station)]));
    for (const r of await chunked([...stationOf.keys()], (c) => all(CROSS.SECTIONS_FOR_ITEMS(c.length), ...c))) {
      const st = stationOf.get(str(r.item_id))!, s = Number(r.sid), had = lakes.get(s);
      if (had === undefined || st < had) lakes.set(s, st as StationId);
    }
    return lakes;
  }

  /**
   * (T2143) THE GAUGES NEARBY BY SECTION: `at` its row or -1, `near` the row's list as a panel holds it (one object per list, so the map's
   * classes can key on it), `small` the row's gauges much bigger than the water. Null: the release has none.
   */
  const nearOf = loadOnce(() => loader.flowNear().then((f) => {
    if (!f) return null;
    const kept = new Map<number, NonNullable<Panel["near"]>>(), flags = new Map<number, readonly StationId[]>();
    return {
      ...f,
      at(s: number): number {
        let lo = 0, hi = f.sids.length - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1, v = f.sids[mid]!;
          if (v < s) lo = mid + 1; else if (v > s) hi = mid - 1; else return mid;
        }
        return -1;
      },
      near(i: number): NonNullable<Panel["near"]> {
        const key = f.list[i]! * 2 + f.alone[i]!;
        let got = kept.get(key);
        if (!got) kept.set(key, (got = {
          members: f.lists[f.list[i]!]!.map((m) => ({ station: m.station as StationId, role: "up" as const, areaKm2: m.areaKm2,
                                                      years: { discharge: m.years, level: 0 }, regulated: m.regulated, sameRiver: m.sameRiver, near: m.share / NEAR_STEPS })),
          ...(f.alone[i] ? { alone: true as const } : {}),
          ...(f.points?.[f.list[i]!]?.length ? { points: f.points[f.list[i]!]!.map((p) => ({ id: p.id, areaKm2: p.areaKm2, near: p.share / NEAR_STEPS })) } : {}),
          ...(f.estimates?.[f.list[i]!] ? { estimate: f.estimates[f.list[i]!]! } : {}) }));
        return got;
      },
      bigger(i: number): readonly StationId[] {
        const mask = f.small[i]!;
        if (!mask) return [];
        const key = f.list[i]! * 2 ** 20 + mask;
        let got = flags.get(key);
        if (!got) flags.set(key, (got = f.lists[f.list[i]!]!.filter((_, k) => (mask >>> k) & 1).map((m) => m.station as StationId)));
        return got;
      },
    };
  }));
  /** (T2143) The small-water warning of a panel with gauges nearby: the panel's own and theirs, one object per pair (it keys a class). */
  const smallWith = (() => {
    const kept = new Map<Panel["small"], Map<readonly StationId[], NonNullable<Panel["small"]>>>();
    return (own: Panel["small"], more: readonly StationId[], text: string): Panel["small"] => {
      if (!more.length) return own;
      let of = kept.get(own);
      if (!of) kept.set(own, (of = new Map()));
      let got = of.get(more);
      if (!got) of.set(more, (got = { stations: [...new Set([...(own?.stations ?? []), ...more])], text }));
      return got;
    };
  })();

  /** The Conditions map's classes, built once per source (`standingClasses`). */
  const classesOnce = loadOnce(async (): Promise<StandingClasses> => {
    const [paint, members, area, small, basins, lakes, near] = await Promise.all([
      loader.paint(), membersOf(), loader.flowArea(), loader.flowSmall(), basinsOf(), wholeLakeRoad(), nearOf()]);
    // (T823) the class's speaker carries the sheet's small-water warning too (`panelsFor`): the same speaker, both ways
    const text = small?.some((m) => m !== 0) || near?.small.some((m) => m !== 0) ? await smallSentence() : "";
    // paint's runs, in its section order — the order flow-area's target areas and flow-small's masks follow
    const { starts, counts, panels } = paint.runs;
    function* sections() {
      let i = 0, n = 0;
      const nears = near?.sids.length ?? 0;
      // (T2143) the sections with gauges nearby and no panel of their own, in their place among the others: the ids stay in order
      const alone = (j: number) => ({ sid: near!.sids[j]!, panel: -1, areaKm2: near!.areaKm2[j]!, near: near!.near(j), small: smallWith(undefined, near!.bigger(j), text) });
      for (let r = 0; r < starts.length; r++) {
        const list = members.get(panels[r]!) ?? [];
        for (let k = 0; k < counts[r]!; k++, i++) {
          const sid = starts[r]! + k, own = small ? smallFor(panels[r]!, list, small[i]!, text) : undefined;
          while (n < nears && near!.sids[n]! < sid) yield alone(n++);
          const j = n < nears && near!.sids[n] === sid ? n++ : -1;
          yield { sid, panel: panels[r]!, areaKm2: area[i]!, small: j < 0 ? own : smallWith(own, near!.bigger(j), text),
                  ...(j < 0 ? {} : { near: near!.near(j) }) };
        }
      }
      while (n < nears) yield alone(n++);
    }
    return buildStandingClasses(loader.release, sections(), members, lakes, basins);
  });

  /** (T2151) The temperature's classes, built once per source (`temperatureClasses`). A release with no `flow-own` says of no gauge whose water it is on: none. */
  const temperaturesOnce = loadOnce(async (): Promise<TemperatureClasses> => {
    const [paint, members, area, own, points] = await Promise.all([loader.paint(), membersOf(), loader.flowArea(), loader.flowOwn(), all(R.GAUGE_POINTS!)]);
    const { starts, counts, panels } = paint.runs;
    function* sections(): Generator<OwnGaugedSection> {
      if (!own) return;
      let i = 0;
      for (let r = 0; r < starts.length; r++) {
        const list = members.get(panels[r]!) ?? [];
        for (let k = 0; k < counts[r]!; k++, i++) {
          if (!own[i]) continue;
          if (own[i]! >>> list.length)
            throw new Error(`release ${loader.release}: flow-own flags member ${31 - Math.clz32(own[i]!)} of panel ${panels[r]!}, which has ${list.length}`);
          yield { sid: starts[r]! + k, areaKm2: area[i]!, own: list.filter((_, m) => (own[i]! >>> m) & 1) };
        }
      }
    }
    return buildTemperatureClasses(loader.release, sections(), new Map(points.map((r) => [str(r.station) as StationId, { lat: Number(r.lat), lon: Number(r.lon) }])));
  });

  /**
   * (T823) THE SMALL-WATER SENTENCE, the conditions meta's `SMALL_WATER_TEXT_KEY`, read once and only where a section
   * asked about has a flagged member. A release with `flow-small` and no sentence is broken: refused, never shown bare.
   */
  const smallSentence = loadOnce(() => get(CONDITIONS_META, SMALL_WATER_TEXT_KEY).then((r) => {
    const v = r?.v;
    if (typeof v !== "string" || !v)
      throw new Error(`release ${loader.release}: flow-small flags members but conditions meta has no ${SMALL_WATER_TEXT_KEY}`);
    return v;
  }));
  /** One `small` per (panel, mask): every section of a pair shares it, as they share their members. */
  const smallOf = new Map<number, NonNullable<Panel["small"]>>();
  /** (T823) A section's `small` from its flow-small `mask` over its panel's members in paint's order (bit k = member ord
   *  k); undefined for no bits. A bit past the panel's last member is a file that is not this paint's: refused. */
  const smallFor = (panel: number, list: readonly PanelMember[], mask: number, text: string): Panel["small"] => {
    if (!mask) return undefined;
    if (mask >>> list.length)
      throw new Error(`release ${loader.release}: flow-small flags member ${31 - Math.clz32(mask)} of panel ${panel}, which has ${list.length}`);
    const key = panel * 2 ** 31 + mask;
    let got = smallOf.get(key);
    if (!got) smallOf.set(key, (got = { stations: list.filter((_, k) => (mask >>> k) & 1).map((m) => m.station), text }));
    return got;
  };

  /** the reads that go to the live feed: the page's, and those of a caller that keeps what it reads (T1951, `toKeep`) */
  const liveReads = (feed: LiveReads | undefined): Pick<WaterSource, "gaugeNow" | "gaugeSeries"> => ({
    async gaugeNow(station) { return (await feed?.now(station)) ?? null; },

    /** The feed's observations over the release's envelope (`seriesOf`; clim/2: float16 bands). */
    async gaugeSeries(station, span, parameter, model) {
      const obs = (await feed?.observations?.(station)) ?? null;
      const param = parameter ?? shownParameter(obs ?? {});
      const clim = await all(R.CLIMATOLOGY!, station, param);
      // (T686) a climate/2 file carries clim/3 (T975: the only codec read; a release cut before T182: in conditions)
      return climSeries(bandsOf(clim[0]), obs, span, param, model);
    },
  });

  const source: WaterSource = {
    ...(loader.handles ? { handles: loader.handles } : {}),
    async info(): Promise<BundleInfo> {
      const meta = new Map((await all(META)).map((r) => [str(r.k), str(r.v)]));
      return { version: loader.release, validUntil: loader.manifest.regulations.valid_until ?? null,
               sectionHandles: loader.handles || null, reachDigest: meta.get("reach_digest") || null };
    },

    async counts(): Promise<BundleCounts> {
      const [r, paint] = await Promise.all([get(CROSS.COUNTS), loader.paint()]);
      // stations: paint lists every gauge station (the index its columns use), so conditions is not opened for a count
      return { waters: num(r?.waters) ?? 0, reaches: num(r?.reaches) ?? 0, surveyed: null,
               stations: paint.stations.length };
    },

    async itemForSection(id) {
      const r = await get(R.ITEM_FOR_SECTION!, id);
      return r ? (str(r.item_id) as ItemId) : null;
    },

    async waterFor(id) {
      const r = await get(R.ITEM_FOR_SECTION!, id);
      if (!r) return null;
      const item = await get(R.ITEM!, str(r.item_id));
      return item ? { item: str(item.item_id) as ItemId, name: str(item.name), kind: str(item.kind) } : null;
    },

    async water(id): Promise<Water | null> {
      const found = await currentItem(id, (i) => get(R.ITEM!, i));
      if (!found) return null;
      const item = found[1];
      id = found[0] as ItemId;
      return { item: str(item.item_id) as ItemId, name: str(item.name), kind: str(item.kind),
               sections: await sectionsOf(id), areaHa: typeof item.area_ha === "number" ? item.area_ha : null };
    },

    async sectionsOfAll(items): Promise<ReadonlySet<number>> {
      const sids = new Set<number>(), held = new Set<string>();
      for (const r of await chunked(items, (c) => all(CROSS.SECTIONS_BY_ITEM(c.length), ...c))) {
        held.add(str(r.item_id));
        for (const s of JSON.parse(str(r.j)) as number[]) sids.add(s);
      }
      // (T555) an id the release no longer holds is read as the water that took it in
      for (const i of items) if (!held.has(i)) for (const s of (await this.water(i))?.sections ?? []) sids.add(Number(s));
      return sids;
    },

    async searchNames(q, limit): Promise<readonly NameHit[]> {
      const query = q.trim(), needle = BQ.nameNeedle(query);
      if (needle === null || limit < 1) return [];
      const rows = await all(R.SEARCH!, needle, Math.max(limit * 3, 60));
      const hits = rankNameHits(query, rows, limit);
      if (!hits.length) return hits;
      const items = hits.map((h) => h.item);
      return withNear(hits, await townsFor(items));
    },

    /**
     * (T247) ONE READ OF CORE, whole, for the in-memory index: waters, aliases, towns, each water's "near X" town
     * (`item_near`, then `describeBy` as every search row does), and its regions and units (`item_area`).
     * A core cut before `item_near` / `item_area` gives those parts empty — search still works.
     * One small read after another: a phone's reads wait in one queue, and a tapped water's must never wait behind all of these.
     */
    async searchIndex(): Promise<SearchIndexData<IndexWater, PlaceHit>> {
      const places = await townRows(), town = new Map(places.map((p) => [String(p.place), p]));
      const withNear = await hasItemNear(), withArea = await hasItemArea();
      const waters: IndexWater[] = [];
      await eachPage(CROSS.INDEX_ITEMS, async (items, after, last) => {
        const near = withNear ? await packedRows(CROSS.INDEX_NEAR, after, last) : [];
        const areas = withArea ? await packedRows(CROSS.INDEX_AREA, after, last) : [];
        const named = near.flatMap((r): Row[] => {
          const t = town.get(String(r.place_id));
          return t ? [{ ord: r.ord!, ckm: r.ckm!, name: t.name, kind: t.kind, lat: t.lat, lon: t.lon }] : [];
        });
        for (const w of await indexWaters(items, named, areas)) waters.push(w);
      });
      const aliases = await packedRows(CROSS.INDEX_ALIASES);
      const cuts = await hasCutPlace() ? await all(CROSS.INDEX_CUTS) : [];
      return {
        waters,
        aliases: aliases.map((r) => ({ item: str(r.item_id), alias: str(r.alias) })),
        places,
        // (T927) the book's boundary places; a mark's position in microdegrees (NULL: no mark there)
        cuts: cuts.map((r): IndexCut => ({
          item: str(r.item_id), words: str(r.words), alt: r.alt == null ? [] : (JSON.parse(str(r.alt)) as string[]),
          generic: Number(r.generic) === 1, blk: Number(r.blk), m: Number(r.m),
          lat: r.lat == null ? null : Number(r.lat) / 1e6, lon: r.lon == null ? null : Number(r.lon) / 1e6 })),
      };
    },

    async sameNames(item): Promise<SameNames | null> {
      if (!(await hasItemPlace())) return null;
      const items = await all(CROSS.SAME_NAME_ITEMS, item);
      if (items.length < 2) return null;
      const ords = items.map((r) => Number(r.ord));
      const [near, areas, points, places] = await Promise.all([
        hasItemNear().then((h) => (h ? chunked(ords, (c) => all(CROSS.NEAR_FOR_ORDS(c.length), ...c)) : [] as Row[])),
        hasItemArea().then((h) => (h ? chunked(ords, (c) => all(CROSS.AREA_FOR_ORDS(c.length), ...c)) : [] as Row[])),
        chunked(ords, (c) => all(CROSS.ITEM_PLACE_FOR_ORDS(c.length), ...c)),
        townRows(),
      ]);
      return { waters: await indexWaters(items, near, areas), places,
               points: new Map(points.map((r) => [str(r.item_id), parseItemPoint(r.j, `item_place ${str(r.item_id)}`)] as const)) };
    },

    async itemPoints(): Promise<ReadonlyMap<string, readonly [number, number]>> {
      if (!(await hasItemPlace())) return new Map();
      const points = new Map<string, readonly [number, number]>();
      await eachPage(CROSS.INDEX_ITEM_PLACE, (rows) =>
        eachSliced(rows, (r) => { points.set(str(r.item_id), parseItemPoint(r.j, `item_place ${str(r.item_id)}`)); }));
      return points;
    },

    async lakeRules(items, regions): Promise<ReadonlyMap<string, LakeRules>> {
      const of = new Map((await chunked(items, (c) => all(CROSS.SECTIONS_BY_ITEM(c.length), ...c)))
        .map((r) => [str(r.item_id), JSON.parse(str(r.j)) as number[]] as const));
      const asked = [...new Set([...of.values()].flat().map((s) => s >> DOWN_BLOCK_BITS))], blocks = new Map<number, Uint8Array>();
      for (const r of await chunked(asked, (c) => all(CROSS.AKEY_BLOCKS(c.length), ...c))) {
        if (!(r.b instanceof Uint8Array)) throw new Error(`release ${loader.release}: section_akey ${String(r.block)} is not bytes`);
        blocks.set(Number(r.block), r.b);
      }
      const akey = (s: number): number => {
        const b = blocks.get(s >> DOWN_BLOCK_BITS), o = 2 * (s & ((1 << DOWN_BLOCK_BITS) - 1));
        return b ? b[o]! | (b[o + 1]! << 8) : 0;
      };
      const notes = new Map((await get(CROSS.HAS_SECTION_NOTE) ? await all(CROSS.SECTION_NOTES) : []).map((r) => [Number(r.sid), str(r.note)]));
      // the release's own salmon: read on the web only once asked for, and two lakes may differ in it alone (Banks Lakes, Coquihalla Lakes)
      const salmon = await loader.shippedSalmon(regions.map((r) => r.toLowerCase()) as Parameters<typeof loader.shippedSalmon>[0]), banks = salmon && salmonBankLabels(salmon);
      const ofSection = (s: number) => [akey(s), notes.get(s) ?? null, salmon && salmon.chainOf(s), banks?.get(s) ?? null];
      const out = new Map<string, LakeRules>();
      for (const [item, sections] of of) {
        // 0: no rules are known there (outside B.C.)
        if (sections.every((s) => akey(s) !== 0))
          out.set(item, { sections, rules: JSON.stringify([...new Set(sections.map((s) => JSON.stringify(ofSection(s))))].sort()) });
      }
      return out;
    },

    async otherNames(item): Promise<readonly OtherName[]> {
      if (!(await hasOtherName())) return [];
      const found = await currentItem(item, (i) => get(R.ITEM!, i));
      if (!found) return [];
      return (await all(CROSS.OTHER_NAMES, found[0])).map((r) => {
        const sources = str(r.srcs).split(",").map((s) => {
          const code = OTHER_NAME_SOURCES.find((k) => k === s);
          if (!code) throw new Error(`release ${loader.release}: other_name ${found[0]} says a source this app does not know: ${s}`);
          return code;
        });
        return { name: str(r.name), sources, chart: r.url == null ? null : str(r.url), survey: r.survey == null ? null : str(r.survey) };
      });
    },

    async waterPlaces(items): Promise<ReadonlyMap<string, WaterPlace>> {
      const ask = async (ids: readonly string[]) => [...await chunked(ids, (c) => all(CROSS.GEO_ORDS_FOR_ITEMS(c.length), ...c)),
                                                     ...await chunked(ids, (c) => all(CROSS.PART_ORDS_FOR_ITEMS(c.length), ...c))];
      const own = await ask(items), held = new Set(own.map((r) => str(r.of)));
      // (T555) an id the release no longer holds follows `item_alias`, and answers under the name it was asked by
      const asked = new Map<string, string>();
      for (const id of items) if (!held.has(id)) { const now = await aliasOf(id as ItemId); if (now && !held.has(now)) asked.set(now, id); }
      const ofOrd = new Map([...own.map((r) => [Number(r.ord), str(r.of)] as const),
                             ...(asked.size ? await ask([...asked.keys()]) : []).map((r) => [Number(r.ord), asked.get(str(r.of))!] as const)]);
      const ords = [...ofOrd.keys()];
      const byItem = (got: readonly Row[]) => {
        const out = new Map<string, Row[]>();
        for (const r of got) { const k = ofOrd.get(Number(r.ord))!; const had = out.get(k); if (had) had.push(r); else out.set(k, [r]); }
        return out;
      };
      // no geometry file (a release cut without it, as in `waterBox`): the sections alone
      const hasGeo = !!loader.manifest.files[at(CROSS.PART_GEO_FOR_ORDS(1))];
      const [names, sections, geo] = await Promise.all([chunked([...held, ...asked.keys()], (c) => all(CROSS.NAMES_FOR_ITEMS(c.length), ...c))
                                                          .then((rs) => new Map(rs.map((r) => [asked.get(str(r.of)) ?? str(r.of), str(r.name)]))),
                                                        chunked(ords, (c) => all(CROSS.SECTIONS_FOR_ORDS(c.length), ...c)).then(byItem),
                                                 (hasGeo ? chunked(ords, (c) => all(CROSS.GEO_FOR_ORDS(c.length), ...c)) : Promise.resolve([])).then(byItem)]);
      return new Map([...sections].map(([item, rs]) => {
        const p = pointOfGeoRows(geo.get(item) ?? [], 1_000_000);
        const name = names.get(item);
        return [item, { ...(name ? { name } : {}), sections: [...new Set(rs.map((r) => sid(r.sid)))],
                        at: p?.sid === undefined ? null : { lat: p.lat, lon: p.lon, sid: sid(p.sid) } }] as const;
      }));
    },

    async nearbyWaters(item, part) {
      if (!loader.manifest.files[at(CROSS.PARTS_IN_BOX)]) return null;
      const own = await currentItem(item, (i) => get(CROSS.ITEM_ORD, i));
      if (!own) return null;
      const ord = Number(own[1].ord), mid = await get(CROSS.PART_MID, ord, part);
      if (!mid) return null;
      const lon = Number(mid.mid_lon) / 1e6, lat = Number(mid.mid_lat) / 1e6, kmLat = 111.2, kmLon = kmLat * Math.cos(lat * Math.PI / 180);
      const micro = (v: number) => Math.round(v * 1e6);
      const parts = await all(CROSS.PARTS_IN_BOX, micro(lat - NEARBY.km / kmLat), micro(lat + NEARBY.km / kmLat), micro(lon - NEARBY.km / kmLon), micro(lon + NEARBY.km / kmLon));
      const near = new Map<number, { km: number; part: number }>();   // each water at its nearest part
      for (const p of parts) {
        const d = Math.hypot((Number(p.mid_lon) / 1e6 - lon) * kmLon, (Number(p.mid_lat) / 1e6 - lat) * kmLat), o = Number(p.ord);
        if (o !== ord && d <= NEARBY.km && d < (near.get(o)?.km ?? Infinity)) near.set(o, { km: d, part: Number(p.part_ix) });
      }
      if (!(await hasItemArea())) return null;   // a release from before the regions were in core
      const rows = near.size ? await chunked([...near.keys()], (c) => all(CROSS.NEARBY_FOR_ORDS(c.length), ord, ...c)) : await all(CROSS.NEARBY_FOR_ORDS(1), ord, ord);
      const regionsOf = (x: Row) => (x.regions === null ? [] : str(x.regions).split(",").filter(Boolean));
      const me = rows.find((x) => Number(x.own) === 1)!, regions = regionsOf(me);
      // `towns` is left out: counting them reads the near file (0.9 MB), for one of six signals
      const hits = rows.filter((x) => Number(x.own) === 0 && Number(x.ord) !== ord && x.name && regionsOf(x).some((r) => regions.includes(r))).map((x) => ({ ...nearHit({ ...x, km: near.get(Number(x.ord))!.km, mag: x.size, towns: 0, stocked: 0, listed: x.has_rows }), whole: str(x.whole), part: near.get(Number(x.ord))!.part }));
      return { name: str(me.name), whole: str(me.whole), hits, regions };
    },

    async searchPointers(q, limit): Promise<readonly PointerHit[]> {
      const query = q.trim();
      if (query.length < 2 || limit < 1) return [];
      return pointerHits(query, await all(R.SEARCH_POINTERS!, BQ.likeEscape(query), Math.max(limit * 12, 60)), limit);
    },

    async searchPlaces(q, limit): Promise<readonly PlaceHit[]> {
      if (q.trim().length < 2 || limit < 1) return [];
      return (await all(R.SEARCH_PLACES!, BQ.likeEscape(q.trim()), limit)).map((r) => ({
        place: str(r.place_id) as PlaceId, name: str(r.name), kind: str(r.kind),
        lat: Number(r.lat), lon: Number(r.lon), pop: num(r.pop),
      }));
    },

    async watersNear(place): Promise<readonly NearHit[]> {
      const id = /^\d+$/.test(place) ? Number(place) : place;
      // every water within 25 km (the cap only guards a bad build; see the bundle reader)
      const near = await nearPlace(id, 2000);
      if (!near.length) return [];
      const ords = [...new Set(near.map((r) => Number(r.ord)))];
      const [items, towns] = await Promise.all([
        chunked(ords, (c) => all(CROSS.ITEMS_FOR_ORDS(c.length), ...c)),
        chunked(ords, (c) => townCounts(c)),
      ]);
      const itemAt = new Map(items.map((r) => [Number(r.ord), r]));
      const townsAt = new Map(towns.map((r) => [Number(r.ord), Number(r.n)]));
      return near
        .filter((r) => itemAt.has(Number(r.ord)))
        .map((r) => {
          const i = itemAt.get(Number(r.ord))!;
          return { row: r, name: str(i.name), hit: nearHit({
            item_id: i.item_id, name: i.name, kind: i.kind, km: Number(r.ckm) / 100, mag: i.size,
            area_ha: i.area_ha, pieces: i.pieces, towns: townsAt.get(Number(r.ord)) ?? 1, gauged: i.gauged,
            stocked: 0, listed: i.has_rows }) };
        })
        .sort((a, b) => Number(a.row.ckm) - Number(b.row.ckm) || binary(a.name, b.name))
        .map((x) => x.hit);
    },

    currentItem: nowId,

    async locate(item): Promise<WaterFix> {
      const pt = (r: Row) => ({ lat: Number(r.lat), lon: Number(r.lon) });
      let sections = await sectionsOf(item);
      // (T555) a saved id the release no longer holds follows item_alias, as `water` does
      if (!sections.length) {
        const now = await aliasOf(item);
        if (now) { item = now; sections = await sectionsOf(item); }
      }
      const [gauges, rings] = await Promise.all([
        chunked(sections, (c) => all(CROSS.GAUGES_AT(c.length), ...c)),
        ringsFor([item], 12),
      ]);
      // stocking sites: no producer ships them (`STOCKED_ON_ITEM` has nothing to read)
      return { on: gauges.map(pt), near: rings.map((r) => ({ ...pt(r), km: Number(r.km) })) };
    },

    async waterBox(item) {
      // no geometry file (a release cut without regulations, like the fixture's): no box, and `locate` places it
      if (!loader.manifest.files[at(CROSS.PART_GEO_FOR_ORDS(1))]) return null;
      const ords = await geoOrds(item);
      if (!ords.length) return null;
      return boxOfGeoRows(await chunked(ords, (c) => all(CROSS.PART_GEO_FOR_ORDS(c.length), ...c)), 1_000_000);
    },

    async waterPoint(item) {
      if (!loader.manifest.files[at(CROSS.PART_GEO_FOR_ORDS(1))]) return null;
      const ords = await geoOrds(item);
      if (!ords.length) return null;
      return pointOfGeoRows(await chunked(ords, (c) => all(CROSS.PART_GEO_FOR_ORDS(c.length), ...c)), 1_000_000) as { lat: number; lon: number; sid?: SectionId } | null;
    },

    async gaugeForSection(id): Promise<GaugeLink | null> {
      return link(await get(R.GAUGE_FOR_SECTION!, id), id, await live());
    },

    async lakeStationsFor(sections) {
      return lakeRoad(sections);
    },

    async panelsFor(sections) {
      const out = new Map<SectionId, Panel>();
      if (!sections.length) return out;
      const [paint, members, at, area, small, near] = await Promise.all([loader.paint(), membersOf(), indexOf(), loader.flowArea(),
                                                                         loader.flowSmall(), nearOf()]);
      const flagged: [SectionId, number, readonly PanelMember[], number][] = [];
      for (const s of sections) {
        const panel = paint.panelOf(s);
        if (panel === null) continue;                     // no panel: ABSENT, never an empty one (see WaterSource)
        const i = at(s), list = members.get(panel) ?? [];
        out.set(s, { areaKm2: i === null ? null : area[i]!, members: list,
                     ...(paint.lakes ? { lakeKnown: true as const } : {}) });
        // (T823) flow-small's bits for this section, over its members in paint's order (bit i = member ord i)
        const mask = small && i !== null ? small[i]! : 0;
        if (mask) flagged.push([s, panel, list, mask]);
      }
      if (flagged.length) {
        const text = await smallSentence();
        for (const [s, panel, list, mask] of flagged) out.set(s, { ...out.get(s)!, small: smallFor(panel, list, mask, text) });
      }
      // (T2143) the gauges nearby, on the panel the section has or on one with no gauge of its own
      for (const s of near ? sections : []) {
        const i = near!.at(Number(s));
        if (i < 0) continue;
        const had = out.get(s) ?? { areaKm2: near!.areaKm2[i]!, members: [], ...(paint.lakes ? { lakeKnown: true as const } : {}) };
        const more = near!.bigger(i), flags = more.length ? smallWith(had.small, more, await smallSentence()) : had.small;
        out.set(s, { ...had, near: near!.near(i), ...(flags ? { small: flags } : {}) });
      }
      return out;
    },

    smallWaterSentence: () => smallSentence(),

    async basinMembers() {
      return basinsOf();
    },

    async basinAt(p) {
      return (await basinGrid()).at(p.lon, p.lat);
    },

    async basinIn(box) {
      return (await basinGrid()).mostIn(box);
    },

    lakeFacts() {
      return loader.lakes();
    },

    waterFacts() {
      return loader.waterFacts();
    },

    salmonFacts() {
      return loader.salmon();
    },

    // (T1029 Q6) the head alone: no region asked, so no slice is read (the loader's own head, read once)
    salmonHead() {
      return loader.salmon([]);
    },

    // (T1949) both with the DFO closures saved on this device, for a map that cannot wait for a weak line
    ...(loader.salmonOnDevice ? { salmonSaved: { facts: () => loader.salmonOnDevice!(), head: () => loader.salmonOnDevice!([]) } } : {}),

    methodFacts() {
      return loader.method();
    },

    temperatureClasses() { return temperaturesOnce(); },

    standingClasses() {
      return classesOnce();
    },

    async gaugePoints() {
      return (await all(R.GAUGE_POINTS!)).map((r) => ({
        station: str(r.station) as StationId, name: str(r.name), lon: Number(r.lon), lat: Number(r.lat),
        mag: r.mag === null || r.mag === undefined ? null : Number(r.mag),
      }));
    },

    liveGauges: live,
    async realtimeGauges() { return (await opts.feed?.realtime?.()) ?? null; },

    ...liveReads(opts.feed),
    toKeep: () => ({ ...source, ...liveReads(opts.feed?.toKeep?.() ?? opts.feed) }),

    async gaugeParameters(station) {
      return parametersOf(await all(R.CLIM_PARAMETERS!, station));
    },

    async traceToGauge(from) {
      return traceDown(down, from);
    },

    async panelRoutes(section) {
      const [paint, members, near] = await Promise.all([loader.paint(), membersOf(), nearOf()]);
      const panel = paint.panelOf(section);
      const own = panel === null ? [] : members.get(panel) ?? [], i = near ? near.at(Number(section)) : -1;
      // (T2143) and the gauges nearby: placed, with a way along the water only to one on the same river
      const list = i < 0 ? own : [...own, ...near!.near(i).members.filter((m) => !own.some((o) => o.station === m.station))];
      if (!list.length) return [];
      const stations = list.map((m) => m.station);
      return routesOf(section, list, placesOf(await all(CROSS.GAUGE_PLACES(stations.length), ...stations)), down,
                      await routeFacts());
    },

    async gaugeWaters(section, stations) {
      // core: the section's waters; water: the continuation links (absent from a release with no water file, or one
      // cut before `water_continue`: each water is its own system); core: their item ids; conditions: the stations'
      const named = (await all(CROSS.ITEMS_FOR_SECTIONS(1), section)).map((r) => str(r.item_id));
      const start = named.length
        ? (await all(CROSS.ORDS_FOR_ITEMS(named.length), ...named)).map((r) => Number(r.ord)) : [];
      const ords = await continuedOrds(start, async (o) => {
        if (!loader.manifest.files.water) return [];
        return await all(CROSS.CONTINUE_LINKS(o.length), ...o, ...o);    // (T368) a failed read fails, never "no continuation"
      });
      const items = ords.length ? await chunked(ords, (c) => all(CROSS.ITEMS_FOR_ORDS(c.length), ...c)) : [];
      const gauges = stations.length
        ? await chunked([...stations], (c) => all(CROSS.GAUGE_WATERS(c.length), ...c)) : [];
      const out = gaugeWatersOf(items.map((r) => str(r.item_id)), gauges);
      // (T679 #8) a release with `flow-own` says which members stand on this water (Python's one rule); none: as before
      if (!loader.manifest.files["flow-own"]) return out;
      const [paint, members, at, bits] = await Promise.all([loader.paint(), membersOf(), indexOf(), loader.flowOwn()]);
      const i = at(Number(section)), panel = paint.panelOf(Number(section));
      const list = panel === null ? [] : members.get(panel) ?? [];
      const mask = bits && i !== null ? bits[i]! : 0;
      if (mask >>> list.length)
        throw new Error(`release ${loader.release}: flow-own flags member ${31 - Math.clz32(mask)} of panel ${panel}, which has ${list.length}`);
      return { ...out, own: ownStations(stations, out, section, list.map((m) => m.station), mask) };
    },

    async gaugesOnWater(section) {
      const items = (await all(CROSS.ITEMS_FOR_SECTIONS(1), section)).map((r) => str(r.item_id));
      return items.length ? (await all(CROSS.GAUGES_ON_WATERS(items.length), ...items))
        .map((r) => ({ station: str(r.station) as StationId, name: str(r.name) })) : [];
    },

    // no producer ships bathymetry charts or stocking records yet: the honest answers are none
    async lakeInfo() { return null; },
    async stockingHistory() { return []; },

    /**
     * The files a water's REGULATIONS page reads (T01/T03 decode the frames): core finds its ord, water its parts'
     * answer keys, and each key's region file is opened (`loader.regionDb`) — the Vedder (Region 2) is core + water +
     * regs-2, and a water in another region fetches that region's file. A release that ships no water file holds no
     * regulations: nothing is opened.
     */
    async regulationKeys(item) {
      if (!loader.manifest.files.water) return [];
      const found = await currentItem(item, (i) => get(CROSS.ITEM_ORD, i));
      const o = found?.[1];
      if (!o) return [];
      const akeys = (await all(CROSS.AKEYS_FOR_ORD, Number(o.ord))).map((r) => Number(r.akey));
      for (const akey of akeys) await loader.regionDb(akey);
      return akeys;
    },
  };
  return source;
}
