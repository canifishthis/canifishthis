/**
 * What tells one water from the others of its name, read for those waters alone (`sameNames`): the line it gives is the one the
 * whole of search's list gives (`searchIndex` + `itemPoints`), for every water. Over a made-up core file, read by the app's own SQL.
 */
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { buildSearchIndex, onePerPlace, sameNameOfIndex, sameNameOfOne, searchKey } from "@app/core";
import type { ItemId } from "../../index";
import type { ReleaseLoader } from "../../release/loader";
import { makeReleaseSource, PACKED_PAGE } from "../../release/source";
import type { Row } from "../db";

/** [id, name, pieces, lon, lat, region, unit, town] */
const WATERS = [
  ["gnis:1", "Moose Lake", 1, -121, 51, "3", "3-28", 1], ["gnis:2", "Moose Lake", 1, -121.1, 51.2, "3", "3-28", 1],
  ["gnis:3", "MOOSE LAKE", 1, -116, 50, "4", "4-2", 2], ["gnis:4", "Barrière Lake", 1, -120, 51, "3", "3-29", 1],
  ["gnis:5", "Barriere Lake", 1, -118, 49, "8", "8-1", null], ["gnis:6", "Lone Creek", 1, -119, 50, "8", "8-2", 2],
  ["gnis:7", "Lone Creek", 0, -119, 50, "8", "8-2", 2],   // owns no section: no search water, so Lone Creek is one of a kind
] as const;

function core() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT, kind TEXT, part_of TEXT, area_ha REAL, name_key TEXT, size INTEGER, pieces INTEGER);
    CREATE TABLE alias (item_id TEXT, alias TEXT); CREATE TABLE place (place_id INTEGER PRIMARY KEY, name TEXT, kind TEXT, pop INTEGER, lat REAL, lon REAL);
    CREATE TABLE item_near (ord INTEGER, place_id INTEGER, ckm INTEGER); CREATE TABLE item_area (ord INTEGER, regions TEXT, mus TEXT);
    CREATE TABLE item_place (item_ord INTEGER PRIMARY KEY, j TEXT);
    INSERT INTO place VALUES (1, 'Clinton', 'village', 600, 51.1, -121.6), (2, 'Kimberley', 'city', 8000, 49.7, -116.0), (3, 'Clinton', 'locality', 0, 51.11, -121.6);`);
  WATERS.forEach(([id, name, pieces, lon, lat, region, unit, town], ord) => {
    // as the release writes it: a key only where lower() of the name is not it
    const key = searchKey(name);
    db.prepare("INSERT INTO item VALUES (?, ?, ?, 'lake', NULL, 5, ?, NULL, ?)").run(ord, id, name, key === name.toLowerCase() ? null : key, pieces);
    db.prepare("INSERT INTO item_area VALUES (?, ?, ?)").run(ord, region, unit);
    db.prepare("INSERT INTO item_place VALUES (?, ?)").run(ord, JSON.stringify({ v: 1, pt: [lon, lat] }));
    if (town !== null) db.prepare("INSERT INTO item_near VALUES (?, ?, 500)").run(ord, town);
  });
  return { all: async (sql: string, ...p: unknown[]) => db.prepare(sql).all(...p as never[]) as Row[],
           get: async (sql: string, ...p: unknown[]) => db.prepare(sql).get(...p as never[]) as Row | undefined };
}

it("one water's line is the whole list's", async () => {
  const db = core();
  const source = makeReleaseSource({ release: "r-1", manifest: { files: { core: {} } }, db: async () => db } as unknown as ReleaseLoader);
  const ix = buildSearchIndex(await source.searchIndex());
  const whole = sameNameOfIndex(ix.waters, await source.itemPoints(), ix.places);
  expect([...whole.keys()].sort()).toEqual(["gnis:1", "gnis:2", "gnis:3", "gnis:4", "gnis:5"]);
  for (const [id] of WATERS) {
    const same = await source.sameNames(id as ItemId);
    expect(same && sameNameOfOne(same.waters, same.points, onePerPlace(same.places)).get(id), id).toEqual(whole.get(id) ?? null);
  }
  // two that read alike and a release that lost their points: said, never a line left out
  const alike = (await source.sameNames("gnis:1" as ItemId))!;
  expect(() => sameNameOfOne(alike.waters, new Map(), alike.places)).toThrow(/no point to tell it apart/);
  expect(await source.sameNames("gnis:404" as ItemId)).toBeNull();
}, 30_000);

it("search's names, read packed and a page at a time, are the plain rows: every water once, in order, with its own town, region and size", async () => {
  const db = new DatabaseSync(":memory:"), n = PACKED_PAGE * 2 + 3;
  db.exec(`CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT, kind TEXT, area_ha REAL, size INTEGER, pieces INTEGER);
    CREATE TABLE alias (item_id TEXT, alias TEXT); CREATE TABLE place (place_id INTEGER PRIMARY KEY, name TEXT, kind TEXT, pop INTEGER, lat REAL, lon REAL);
    CREATE TABLE item_near (ord INTEGER, place_id INTEGER, ckm INTEGER); CREATE TABLE item_area (ord INTEGER, regions TEXT, mus TEXT); CREATE TABLE item_place (item_ord INTEGER PRIMARY KEY, j TEXT);
    INSERT INTO place VALUES (1, 'Clinton', 'village', 600, 51.1, -121.6), (2, 'Kimberley', 'city', 8000, 49.7, -116.0), (3, 'Nowhere', 'city', 9, NULL, NULL);
    WITH RECURSIVE k(o) AS (SELECT 0 UNION ALL SELECT o + 1 FROM k WHERE o < ${n - 1})
      INSERT INTO item SELECT o, 'gnis:' || o, 'Lac "É" \ ' || o, CASE WHEN o % 5 THEN 'lake' END, CASE WHEN o % 3 THEN round(o * 0.1, 1) END, o * 7, 1 FROM k;
    INSERT INTO item_near SELECT ord, 1 + ord % 3, 100 + ord % 900 FROM item; INSERT INTO item_near SELECT ord, 2, 5 FROM item WHERE ord % 3 = 0;
    INSERT INTO item_area SELECT ord, ord % 8, '' FROM item; INSERT INTO alias SELECT item_id, 'Other ' || ord FROM item WHERE ord % 9 = 0;
    INSERT INTO item_place SELECT ord, '{"v":1,"pt":[-120.' || ord || ',50]}' FROM item;`);
  const reads: string[] = [];
  let under = 0, most = 0, asked = 0;
  const one = async <T>(sql: string, run: () => T): Promise<T> => {
    reads.push(sql); most = Math.max(most, ++under);
    await Promise.resolve(); under--;
    return run();
  };
  const all = (sql: string, ...p: unknown[]) => one(sql, () => db.prepare(sql).all(...p as never[]) as Row[]);
  const get = (sql: string, ...p: unknown[]) => one(sql, () => db.prepare(sql).get(...p as never[]) as Row | undefined);
  const source = makeReleaseSource({ release: "r-1", manifest: { files: { core: {} } }, db: async () => ({ all, get }) } as unknown as ReleaseLoader);
  const got = await source.searchIndex(async () => { asked++; });
  expect(got.waters.map((w) => [w.item, w.name, w.kind, w.areaHa, w.size, w.regions[0], w.near === null])).toEqual(
    (db.prepare("SELECT * FROM item ORDER BY ord").all() as Row[]).map((r) =>
      [r.item_id, r.name, r.kind ?? got.waters[0]!.kind, r.area_ha, r.size, String(Number(r.ord) % 8), Number(r.ord) % 3 === 2]));
  expect(got.waters[0]!.near).toEqual(got.waters[3]!.near);   // the nearer town of two
  expect(got.aliases.map((a) => a.item)).toEqual((db.prepare("SELECT item_id FROM alias ORDER BY rowid").all() as Row[]).map((r) => r.item_id));
  expect((await source.itemPoints()).size).toBe(n);
  // a tapped water's reads never wait behind more than one of these
  expect(most).toBe(1);
  expect(asked).toBeGreaterThan(reads.length / 2);
}, 30_000);

it("the sections of many waters are what each water says of its own, an absorbed id's too", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT, kind TEXT, area_ha REAL); CREATE TABLE item_section (sid INTEGER PRIMARY KEY, ord INTEGER);
    CREATE TABLE item_alias (alias TEXT, item_id TEXT); INSERT INTO item_alias VALUES ('gnis:old', 'gnis:3');
    INSERT INTO item VALUES (0, 'gnis:1', 'A', 'stream', NULL), (1, 'gnis:2', 'B', 'stream', NULL), (2, 'gnis:3', 'C', 'lake', NULL), (3, 'gnis:4', 'D', 'lake', NULL);
    INSERT INTO item_section VALUES (5, 0), (9, 0), (12, 1), (20, 2), (31, 2);`);
  const source = makeReleaseSource({ release: "r-1", manifest: { files: { core: {} } }, db: async () => ({
    all: async (sql: string, ...p: unknown[]) => db.prepare(sql).all(...p as never[]) as Row[],
    get: async (sql: string, ...p: unknown[]) => db.prepare(sql).get(...p as never[]) as Row | undefined }) } as unknown as ReleaseLoader);
  // gnis:4 owns no section, gnis:9 is no water
  expect([...await source.sectionsOfAll(["gnis:1", "gnis:old", "gnis:4", "gnis:9"] as ItemId[])].sort((a, b) => a - b)).toEqual([5, 9, 20, 31]);
  expect((await source.sectionsOfAll([])).size).toBe(0);
});
