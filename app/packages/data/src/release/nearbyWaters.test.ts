/** (T1152) `nearbyWaters`: the waters round the middle of one part of a water, from geo and core, with the water's regions. */
import { describe, expect, it } from "vitest";
import { sha256Hex } from "../sha256";
import type { Db, Row } from "../sql/db";
import type { ItemId } from "../index";
import { releaseLoader, type DbName } from "./loader";
import { parseManifest } from "../manifest";
import { sliceKeys } from "./focus";
import { CROSS } from "./queries";
import { makeReleaseSource } from "./source";

const H = "d768d6e135e62b99";
const item = (ord: number, name: string, whole = `gnis:${ord}`) => ({ ord, item_id: `gnis:${ord}`, name, kind: "stream", area_ha: null, size: 10 * ord, pieces: 1, gauged: 0, has_rows: 1, whole });
// 6 is near but only in another region: the region's slice of core does not hold it
const ITEMS = [item(1, "Own River"), item(2, "Near Creek"), item(3, "Corner Creek"), item(4, "", "gnis:4"), item(5, "Long River"), item(6, "Border Creek")];
// part 1 of Own River is the one asked; Long River has two parts in the box, the nearer counts; Corner Creek is in the box but past 25 km
const PARTS = [{ ord: 1, part_ix: 0, mid_lon: -120e6, mid_lat: 55e6 }, { ord: 1, part_ix: 1, mid_lon: -123e6, mid_lat: 49e6 }, { ord: 2, part_ix: 0, mid_lon: -123e6, mid_lat: 49.1e6 },
  { ord: 3, part_ix: 0, mid_lon: -122.68e6, mid_lat: 49.21e6 }, { ord: 4, part_ix: 0, mid_lon: -123e6, mid_lat: 49e6 }, { ord: 5, part_ix: 0, mid_lon: -123e6, mid_lat: 49.2e6 }, { ord: 5, part_ix: 1, mid_lon: -123e6, mid_lat: 49.05e6 },
  { ord: 6, part_ix: 0, mid_lon: -123e6, mid_lat: 49.02e6 }];
const REGIONS: Record<number, string> = { 1: "2,7a", 2: "2", 3: "2", 4: "2", 5: "7a", 6: "3" };

const source = (files: string[]) => {
  const manifest = parseManifest({ format: "app-manifest/2", data_release: "r-1", tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
    files: Object.fromEntries(files.map((k) => [k, { url: `r-1/${k}-x.sqlite.gz`, bytes: 1, gz: 0, sha256: sha256Hex(new TextEncoder().encode(k)), format: `${k}/1`, section_handles: H }])),
    regulations: { valid_until: null, versions: null } });
  const open = async (name: DbName): Promise<Db> => {
    const all = async (sql: string, ...p: unknown[]): Promise<Row[]> => {
      const n = p.map(Number);
      if (sql.startsWith("SELECT k, v FROM meta")) return [{ k: "format", v: `${name}/1` }, { k: "section_handles", v: H }];
      if (sql === CROSS.ITEM_ORD.sql) return ITEMS.filter((i) => i.item_id === p[0]);
      if (sql === CROSS.PART_MID.sql) return PARTS.filter((g) => g.ord === n[0] && g.part_ix === n[1]);
      if (sql === CROSS.PARTS_IN_BOX.sql) return PARTS.filter((g) => g.mid_lat >= n[0]! && g.mid_lat <= n[1]! && g.mid_lon >= n[2]! && g.mid_lon <= n[3]!);
      if (sql === CROSS.HAS_ITEM_AREA.sql) return [{ x: 1 }];
      if (p.length > 1 && sql === CROSS.NEARBY_FOR_ORDS(p.length - 1).sql)
        return [[n[0]!], n.slice(1)].flatMap((of, k) => ITEMS.filter((i) => of.includes(i.ord)).map((i) => ({ ...i, regions: REGIONS[i.ord]!, own: 1 - k })));
      return [];
    };
    return { all, get: async (sql: string, ...p: unknown[]) => (await all(sql, ...p))[0] } as Db;
  };
  return makeReleaseSource(releaseLoader(manifest, { bytes: async () => new Uint8Array() }, open));
};

describe("(T1152) nearbyWaters", () => {
  it("the named waters within 25 km of the part asked, each at its nearest part, never itself", async () => {
    const got = (await source(["core", "geo"]).nearbyWaters!("gnis:1" as ItemId, 1))!;
    expect([got.name, got.whole, got.regions]).toEqual(["Own River", "gnis:1", ["2", "7a"]]);
    expect(got.hits.map((h) => [h.name, Math.round(h.km * 10) / 10, h.part])).toEqual([["Near Creek", 11.1, 0], ["Long River", 5.6, 1]]);
  });
  it("is read from the region's slice of core that holds the page's water, never the whole file", () => {
    expect(sliceKeys("core", CROSS.NEARBY_FOR_ORDS(2).sql, [1, 2, 6])).toEqual({ ords: [1] });
  });
  it("null for a part with no middle, a water the release lacks, and a release with no geometry", async () => {
    expect(await source(["core", "geo"]).nearbyWaters!("gnis:1" as ItemId, 9)).toBeNull();
    expect(await source(["core", "geo"]).nearbyWaters!("gnis:9" as ItemId, 0)).toBeNull();
    expect(await source(["core"]).nearbyWaters!("gnis:1" as ItemId, 1)).toBeNull();
  });
});
