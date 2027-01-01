/**
 * (T1191 + T1425) THE PLACE FACTS READ: water `part_place` + static `display.areas` (`reads.partPlaces`) and core
 * `item_place` (`source.itemPoints`), as pipeline `answers/place/facts.py` writes them. A release cut before them reads
 * null / an empty map (asked of `sqlite_master`, never caught); a fact that is not the spec's is a damaged release.
 */
import { describe, expect, it } from "vitest";
import { openInMemory } from "../sql/drivers/node";
import type { Db, Row } from "../sql/db";
import { sha256Hex } from "../sha256";
import { parseManifest, type Manifest } from "../manifest";
import { releaseLoader, type DbName } from "../release/loader";
import { CROSS } from "../release/queries";
import { makeReleaseSource } from "../release/source";
import { RegsStoreError } from "./errors";
import { makeReads, type ReadBase } from "./reads";
import { parseItemPoint, parsePartPlace } from "./placeFacts";

const RESERVE = "area:ecological_reserves:skeena_river_ecological_reserve";
const STEM = { v: 1, shape: "stem", ch: 0, areas: [{ a: RESERVE, in: "whole", binds: "closes" }],
               why: [{ kind: "area", a: RESERVE }], rb: { lo: null, hi: "7A" } };
const SIDE = { v: 1, shape: "side", ch: 2, areas: [], why: [{ kind: "drains", w: "wbk:9" }], rb: { lo: null, hi: null } };
const AREAS = { [RESERVE]: { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } };
const q = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'`;

function reads(o: { table?: boolean; noStatic?: boolean; rows?: readonly unknown[] } = {}) {
  const asked: string[] = [];
  const w = openInMemory("", `CREATE TABLE static (k TEXT PRIMARY KEY, j BLOB NOT NULL);
    CREATE TABLE item (item_ord INTEGER PRIMARY KEY); INSERT INTO item VALUES (3);
    ${o.table === false ? "" : `CREATE TABLE part_place (item_ord INTEGER, part_ix INTEGER, j TEXT, PRIMARY KEY (item_ord, part_ix));
      ${(o.rows ?? [STEM, SIDE]).map((f, i) => `INSERT INTO part_place VALUES (3, ${i}, ${q(f)});`).join("")}
      ${o.noStatic ? "" : `INSERT INTO static VALUES ('display.areas', CAST(${q(AREAS)} AS BLOB));`}`}`);
  const water: Db = {
    all: (s, ...p) => { asked.push(s.split(" FROM ")[1]!.split(" ")[0]!); return w.all(s, ...p); },
    get: (s, ...p) => { asked.push(s.split(" FROM ")[1]!.split(" ")[0]!); return w.get(s, ...p); },
  };
  const none = async (): Promise<Db> => { throw new Error("not this file"); };
  const base: ReadBase = {
    water: async () => water, region: none, sid: none, core: none, geo: none,
    val: <T,>(_t: string, b: unknown) => JSON.parse(typeof b === "string" ? b : new TextDecoder().decode(b as Uint8Array)) as T,
  };
  return { r: makeReads(base), asked };
}

describe("(T1191) partPlaces: water part_place + display.areas", () => {
  it("reads a water's facts by part, with the words of the areas they name, once", async () => {
    const { r, asked } = reads();
    const got = await r.partPlaces(3);
    expect(got).not.toBeNull();
    expect([...got!.parts.keys()]).toEqual([0, 1]);
    expect(got!.parts.get(0)).toEqual(STEM);
    expect(got!.parts.get(1)).toEqual(SIDE);
    expect(got!.areas).toEqual(AREAS);
    await r.partPlaces(3);
    // (T1611) the water's own row and the presence check are one read (on the web it opens the slice that answers
    // whether the release has part_place); `display.areas` is read once, beside the rows (the prewarm asks it earlier)
    expect(asked).toEqual(["sqlite_master", "part_place", "static"]);
  });
  it("a release cut before part_place: null, asked of sqlite_master, never read, never a made-up fact", async () => {
    const { r, asked } = reads({ table: false });
    expect(await r.partPlaces(3)).toBeNull();
    expect(asked).toEqual(["sqlite_master"]);
  });
  it("a fact not the spec's, an area with no words, a water with no row: damaged, said", async () => {
    await expect(reads({ rows: [{ ...STEM, v: 2 }] }).r.partPlaces(3)).rejects.toThrow(RegsStoreError);
    await expect(reads({ rows: [{ ...STEM, shape: "lake" }] }).r.partPlaces(3)).rejects.toThrow(/shape lake/);
    await expect(reads({ rows: [{ ...STEM, areas: [{ a: "area:park:x", in: "whole", binds: null }] }] }).r.partPlaces(3))
      .rejects.toThrow(/not in display.areas/);
    await expect(reads({ noStatic: true }).r.partPlaces(3)).rejects.toThrow(/display.areas/);
    await expect(reads().r.partPlaces(4)).rejects.toThrow(/no part_place row/);
  });
  it("parsePartPlace holds every field", () => {
    expect(parsePartPlace(JSON.stringify(STEM))).toEqual(STEM);
    expect(() => parsePartPlace({ ...SIDE, why: [{ kind: "drains" }] })).toThrow(/drains/);
    expect(() => parsePartPlace({ ...SIDE, rb: { lo: 7 } })).toThrow(/rb/);
    expect(() => parsePartPlace({ ...SIDE, ch: -1 })).toThrow(/ch/);
  });
});

// ---- core item_place, through the release source ----------------------------------------------------------------

const enc = (s: string) => new TextEncoder().encode(s);
const H = "d768d6e135e62b99";
const fmt = (k: string) => (k === "water" ? "water/3" : k.startsWith("regs-") ? "regs-region/2" : `${k}/1`);
const manifest = (): Manifest => parseManifest({
  format: "app-manifest/2", data_release: "r-1",
  tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
  files: Object.fromEntries(["core", "water", "regs-2"].map((k) => [k, {
    url: `r-1/${k}-x.sqlite.gz`, bytes: 1, gz: 0, sha256: sha256Hex(enc(k)), format: fmt(k), section_handles: H }])),
  regulations: { valid_until: null, versions: null } });
const opener = (withTable: boolean, rows: Row[]) => async (name: DbName): Promise<Db> => {
  const all = async (sql: string): Promise<Row[]> => {
    if (sql.startsWith("SELECT k, v FROM meta")) return [{ k: "format", v: fmt(name) }, { k: "section_handles", v: H }];
    if (name === "core" && sql === CROSS.HAS_ITEM_PLACE.sql) return withTable ? [{ x: 1 }] : [];
    if (name === "core" && sql === CROSS.INDEX_ITEM_PLACE.sql) {
      if (!withTable) throw new Error("no such table: item_place");
      return [{ j: JSON.stringify(rows.map((r, ord) => [ord, r.item_id, r.j])) }];
    }
    return [];
  };
  return { all, get: async (sql: string) => (await all(sql))[0] };
};
const source = (withTable: boolean, rows: Row[] = []) =>
  makeReleaseSource(releaseLoader(manifest(), { bytes: async () => new Uint8Array() }, opener(withTable, rows)));

describe("(T1425) itemPoints: core item_place", () => {
  it("item id -> [lon, lat] for the shared-name waters", async () => {
    const got = await source(true, [{ item_id: "gnis:1", j: '{"v":1,"pt":[-120.123456,50.0]}' },
                                    { item_id: "gnis:2", j: '{"v":1,"pt":[-121,51]}' }]).itemPoints();
    expect([...got]).toEqual([["gnis:1", [-120.123456, 50]], ["gnis:2", [-121, 51]]]);
  });
  it("a core cut before item_place: empty, asked of sqlite_master, never caught", async () => {
    expect((await source(false).itemPoints()).size).toBe(0);
  });
  it("a point not the spec's is damaged", async () => {
    await expect(source(true, [{ item_id: "gnis:1", j: '{"v":1,"pt":[1]}' }]).itemPoints()).rejects.toThrow(/item_place gnis:1/);
    expect(parseItemPoint({ v: 1, pt: [1, 2] })).toEqual([1, 2]);
  });
});

describe("(T1923) otherNames: core other_name", () => {
  const withNames = (rows: Row[] | null) => makeReleaseSource(releaseLoader(manifest(), { bytes: async () => new Uint8Array() }, async () => {
    const all = async (sql: string, ...p: unknown[]): Promise<Row[]> =>
      sql.startsWith("SELECT k, v FROM meta") ? [{ k: "format", v: "core/1" }, { k: "section_handles", v: H }] :
      sql.includes("sqlite_master") ? (rows ? [{ x: 1 }] : [])
      : sql.includes("FROM other_name") ? (rows ?? []).filter(() => p[0] === "wbk:1")
      : sql.includes("FROM item_alias") ? (p[0] === "wbk:old" ? [{ item_id: "wbk:1" }] : [])
      : sql.includes("FROM item ") ? (p[0] === "wbk:1" ? [{ item_id: "wbk:1", name: "Wahleach Lake", kind: "lake" }] : []) : [];
    return { all, get: async (sql: string, ...p: unknown[]) => (await all(sql, ...p))[0] } as never;
  }));
  const row = { name: "Jones Lake", srcs: "regulation,bathymetry", url: "https://example.org/1.pdf", survey: null };
  it("a water's names in the list's order, under its id now and one it had before", async () => {
    const want = [{ name: "Jones Lake", sources: ["regulation", "bathymetry"], chart: "https://example.org/1.pdf", survey: null },
                  { name: "Pretend Lake", sources: ["lake_survey"], chart: null, survey: "https://example.org/2.pdf" }];
    const s = withNames([row, { name: "Pretend Lake", srcs: "lake_survey", url: null, survey: "https://example.org/2.pdf" }]);
    expect(await s.otherNames("wbk:1" as never)).toEqual(want);
    expect(await s.otherNames("wbk:old" as never)).toEqual(want);
    expect(await s.otherNames("wbk:2" as never)).toEqual([]);
  });
  it("a core cut before the table names none; a source this app does not know is refused, said", async () => {
    expect(await withNames(null).otherNames("wbk:1" as never)).toEqual([]);
    await expect(withNames([{ ...row, srcs: "rumour" }]).otherNames("wbk:1" as never)).rejects.toThrow(/source this app does not know: rumour/);
  });
});
