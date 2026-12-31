/**
 * What tells one water from the others of its name, read for those waters alone (`sameNames`): the line it gives is the one the
 * whole of search's list gives (`searchIndex` + `itemPoints`), for every water. Over a made-up core file, read by the app's own SQL.
 */
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { buildSearchIndex, onePerPlace, sameNameOfIndex, sameNameOfOne, searchKey } from "@app/core";
import type { ItemId } from "../../index";
import type { ReleaseLoader } from "../../release/loader";
import { makeReleaseSource } from "../../release/source";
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
