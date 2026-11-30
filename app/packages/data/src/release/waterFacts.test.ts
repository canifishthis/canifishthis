/**
 * (T1332) THE WATER FACTS, READ. Two pins:
 *   - THE SHARED FIXTURE (AGENTS 40, `app/fixtures/water-facts/`): the bytes `pipeline/deliver/water_facts.py` writes
 *     (held there by `test_water_facts.py`) decode here, through `@app/core` decodeWaterFacts, to `expected.json` — the
 *     values with units applied, as `pipeline/tools/emit/water_facts.py` says the contract reads them. Every value coding
 *     decodes its vector, whichever the encoder picked for the fixture.
 *   - THE LOADER on the mini release (the real pipeline's files): `waterFacts()` by the manifest's presence, checked
 *     against core's items digest, a broken file a REJECTION (never null), no file at all null with nothing fetched.
 *
 * Mutations each test kills:
 *   - a unit not applied (div / add / sig2), an enum read as its index, a bool as 0/1  -> "decodes the fixture"
 *   - a coding's branch decoding wrong (planes' order, presence bits, delta's zigzag)   -> "every coding's vector"
 *   - the items digest not checked                                                     -> "another core is refused"
 *   - a file read without asking the manifest / a failure turned into null             -> "absent" / "broken"
 */
import { describe, expect, it } from "vitest";
import { decodeWaterFacts, decodeWaterFactsValues, WATER_FACTS_FILES, WaterFactsError, type WaterFactsFile } from "@app/core";
import { openMiniRelease, waterFactsFixture } from "../sql/drivers/releaseDir";
import type { Db } from "../sql/db";
import { makeReleaseSource } from "./source";

const FIXTURE = waterFactsFixture();
const FILES = Object.keys(WATER_FACTS_FILES) as WaterFactsFile[];
const bin = (f: WaterFactsFile) => FIXTURE.bytes(f);
const expected = FIXTURE.expected as {
  handles: string; items: string; n_items: number; waters: Record<string, Record<string, unknown>>;
  coding_vectors: { coding: string; n: number; hex: string; values: (number | null)[] }[];
};
const expect3 = { handles: expected.handles, items: expected.items, nItems: expected.n_items };
const hex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

describe("the shared water facts fixture (T1332)", () => {
  it("decodes the fixture to the expected values, every water, every table", () => {
    const f = decodeWaterFacts(Object.fromEntries(FILES.map((n) => [n, bin(n)])), expect3);
    expect(f.files).toEqual(FILES);
    for (let ord = 0; ord < expected.n_items; ord++) {
      const want = expected.waters[String(ord)] ?? {};
      const got = f.of(ord) as unknown as Record<string, unknown>;
      for (const [table, v] of Object.entries(got)) {
        const many = Array.isArray(v);
        expect([ord, table, v]).toEqual([ord, table, want[table] ?? (many ? [] : null)]);
      }
    }
  });
  it("every coding's vector decodes to its values", () => {
    const ids = ["varint", "presence", "planes", "pres_planes", "bitset", "delta"];
    expect(new Set(expected.coding_vectors.map((v) => v.coding))).toEqual(new Set(ids));
    for (const v of expected.coding_vectors)
      expect([v.coding, decodeWaterFactsValues(ids.indexOf(v.coding), hex(v.hex), v.n)]).toEqual([v.coding, v.values]);
  });
  it("a file the release does not ship is null for every water; one it ships with nothing for the water is none", () => {
    const f = decodeWaterFacts({ "water-facts": bin("water-facts") }, expect3);
    const beta = f.of(1);
    expect([beta.access_osm, beta.fishways, beta.species?.length, f.of(8).species, f.of(8).lake]).toEqual([null, null, 2, [], null]);
  });
  it("refuses another atlas's, another core's, a wrong magic, a truncated file", () => {
    const all = { "water-facts": bin("water-facts") };
    expect(() => decodeWaterFacts(all, { ...expect3, handles: "ffffffffffffffff" })).toThrow(/built for handles/);
    expect(() => decodeWaterFacts(all, { ...expect3, items: "ffffffffffffffff" })).toThrow(/another core/);
    expect(() => decodeWaterFacts(all, { ...expect3, nItems: 12 })).toThrow(/11 items, core has 12/);
    const bad = bin("water-facts"); bad[0] = 0;
    expect(() => decodeWaterFacts({ "water-facts": bad }, expect3)).toThrow(WaterFactsError);
    expect(() => decodeWaterFacts({ "water-facts": bin("water-facts").subarray(0, 60) }, expect3)).toThrow(/truncated|trailing/);
    expect(() => decodeWaterFactsValues(9, new Uint8Array(), 0)).toThrow(/unknown coding/);
  });
});

/** The ord of a mini world water, by its name, read from the release's own core (no typed ord). */
const ordOf = async (loader: ReturnType<typeof openMiniRelease>, name: string) =>
  Number((await (await loader.db("core")).get("SELECT ord FROM item WHERE name = ?", name))?.ord);

describe("waterFacts() on the mini release (T1332)", () => {
  it("reads the three files the manifest names, against core's items digest", async () => {
    const loader = openMiniRelease();
    const facts = await makeReleaseSource(loader).waterFacts();
    expect(facts?.files).toEqual(FILES);
    const river = facts!.of(await ordOf(loader, "Fixture River"));
    expect([river.species?.map((s) => [s.sp, s.last_year, s.spawn]), river.falls, river.fishways, river.reach?.steelhead_km,
            river.stream?.drainage]).toEqual([[["RB", 2020, true], ["CO", 2023, true]], [{ km: 3.1, name: "Fixture Falls", height_m: 9 }],
                                              [{ km: 0.5, name: "Fixture Fishway" }], 25.4, 300]);
    const lake = facts!.of(await ordOf(loader, "Fixture Lake")).lake;
    expect([lake?.max_depth, lake?.max_depth_source, lake?.survey_report]).toEqual([31.2, "survey", 1234]);
    expect(await loader.waterFacts()).toBe(facts);                          // decoded once, held
  });
  it("absent: a release naming none of the files answers null and fetches nothing", async () => {
    const loader = openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(
      Object.entries(m.files).filter(([k]) => !k.startsWith("water-facts"))) }) });
    expect([await loader.waterFacts(), loader.opened()]).toEqual([null, []]);
  });
  it("one file left out: its tables are null, the others read", async () => {
    const loader = openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(
      Object.entries(m.files).filter(([k]) => k !== "water-facts-osm")) }) });
    const f = await loader.waterFacts();
    const creek = f!.of(await ordOf(loader, "Mock Creek"));
    expect([f!.files, creek.falls_osm, creek.dams?.length]).toEqual([["water-facts", "water-facts-cabd"], null, 1]);
  });
  it("broken: a file that does not decode, or core naming other items, REJECTS (never null)", async () => {
    const broken = openMiniRelease({ bytes: (n, b) => (n === "water-facts-cabd" ? b.subarray(0, b.length - 2) : b) });
    await expect(broken.waterFacts()).rejects.toThrow(/water facts water-facts-cabd/);
    const other = openMiniRelease({ db: (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) =>
        (sql.includes("items_digest") ? { v: "ffffffffffffffff" } : d.get(sql, ...p)) } as Db) });
    await expect(other.waterFacts()).rejects.toThrow(/another core/);
    const none = openMiniRelease({ db: (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) => (sql.includes("items_digest") ? undefined : d.get(sql, ...p)) } as Db) });
    await expect(none.waterFacts()).rejects.toThrow(/core has no items_digest/);
  });
});
