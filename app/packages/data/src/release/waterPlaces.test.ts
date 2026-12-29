/** (T200) `waterPlaces`: many waters at once, each with its sections and one point on it, joined in code from core and geo. */
import { describe, expect, it } from "vitest";
import { sha256Hex } from "../sha256";
import type { Db, Row } from "../sql/db";
import { releaseLoader, type DbName } from "./loader";
import { parseManifest } from "../manifest";
import { CROSS } from "./queries";
import { makeReleaseSource } from "./source";

const H = "d768d6e135e62b99";
const source = (files: string[]) => {
  const manifest = parseManifest({ format: "app-manifest/2", data_release: "r-1", tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
    files: Object.fromEntries(files.map((k) => [k, { url: `r-1/${k}-x.sqlite.gz`, bytes: 1, gz: 0, sha256: sha256Hex(new TextEncoder().encode(k)), format: `${k}/1`, section_handles: H }])),
    regulations: { valid_until: null, versions: null } });
  // wbk:1 one part; wbk:2 a lake split in two, its parts own the sections; wbk:3 the release does not hold; wbk:old it holds as wbk:4
  const items = [{ ord: 1, of: "wbk:1" }, { ord: 2, of: "wbk:2" }, { ord: 4, of: "wbk:4" }], parts = [{ ord: 5, of: "wbk:2" }, { ord: 6, of: "wbk:2" }];
  const sections = [{ ord: 1, sid: 10 }, { ord: 1, sid: 11 }, { ord: 5, sid: 20 }, { ord: 6, sid: 21 }, { ord: 4, sid: 40 }];
  const geo = [{ ord: 1, w: -121e6, s: 50e6, e: -120e6, n: 51e6, mid_lon: -120.5e6, mid_lat: 50.5e6, mid_sid: 11 },
               { ord: 5, w: -124e6, s: 49e6, e: -123e6, n: 50e6, mid_lon: -123.9e6, mid_lat: 49.1e6, mid_sid: 20 },
               { ord: 6, w: -124e6, s: 49e6, e: -123e6, n: 50e6, mid_lon: -123.5e6, mid_lat: 49.5e6, mid_sid: 21 }];
  const among = (rows: Row[], k: string, p: readonly unknown[]) => rows.filter((r) => p.includes(r[k]));
  const open = async (name: DbName): Promise<Db> => {
    const all = async (sql: string, ...p: unknown[]): Promise<Row[]> => {
      if (sql.startsWith("SELECT k, v FROM meta")) return [{ k: "format", v: `${name}/1` }, { k: "section_handles", v: H }];
      if (sql === CROSS.HAS_ITEM_ALIAS.sql) return [{ x: 1 }];
      if (sql === CROSS.ITEM_CURRENT.sql) return p[0] === "wbk:old" ? [{ item_id: "wbk:4" }] : [];
      if (sql === CROSS.GEO_ORDS_FOR_ITEMS(p.length).sql) return among(items, "of", p);
      if (sql === CROSS.PART_ORDS_FOR_ITEMS(p.length).sql) return among(parts, "of", p);
      if (sql === CROSS.NAMES_FOR_ITEMS(p.length).sql) return among([{ of: "wbk:1", name: "Stake Lake" }, { of: "wbk:4", name: "New Lake" }], "of", p);
      if (sql === CROSS.SECTIONS_FOR_ORDS(p.length).sql) return among(sections, "ord", p);
      if (name === "geo" && sql === CROSS.GEO_FOR_ORDS(p.length).sql) return among(geo, "ord", p);
      return [];
    };
    return { all, get: async (sql: string, ...p: unknown[]) => (await all(sql, ...p))[0] } as Db;
  };
  return makeReleaseSource(releaseLoader(manifest, { bytes: async () => new Uint8Array() }, open));
};

describe("(T200) waterPlaces", () => {
  it("each water's sections and a point on it; a split lake by its parts; one the release lacks is not in the answer", async () => {
    expect([...await source(["core", "geo"]).waterPlaces(["wbk:1", "wbk:2", "wbk:3"])]).toEqual([
      ["wbk:1", { name: "Stake Lake", sections: [10, 11], at: { lat: 50.5, lon: -120.5, sid: 11 } }],
      ["wbk:2", { sections: [20, 21], at: { lat: 49.5, lon: -123.5, sid: 21 } }]]);
  });
  it("(T555) an id the release calls something else now answers under the id asked", async () => {
    expect([...await source(["core"]).waterPlaces(["wbk:old", "wbk:3"])]).toEqual([["wbk:old", { name: "New Lake", sections: [40], at: null }]]);
  });
});
