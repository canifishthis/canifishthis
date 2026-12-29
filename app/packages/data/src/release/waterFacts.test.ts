/**
 * (T1332) THE WATER FACTS, READ. Two pins:
 *   - THE SHARED FIXTURE (AGENTS 40, `app/fixtures/water-facts/`): the bytes `pipeline/deliver/water_facts.py` writes
 *     (held there by `test_water_facts.py`) decode here, through `@app/core` decodeWaterFacts, to `expected.json` — the
 *     values with units applied, as `pipeline/tools/emit/water_facts.py` says the contract reads them. Every value coding
 *     decodes its vector, whichever the encoder picked for the fixture.
 *   - THE LOADER on the mini release (the real pipeline's files): `waterFacts()` by the manifest's presence, checked
 *     against core's items digest, a broken file a REJECTION (never null), no file null with nothing fetched.
 *
 * Mutations each test kills:
 *   - a unit not applied (div / add / sig2), an enum read as its index, a bool as 0/1  -> "decodes the fixture"
 *   - a coding's branch decoding wrong (planes' order, presence bits, delta's zigzag)   -> "every coding's vector"
 *   - the items digest not checked                                                     -> "another core is refused"
 *   - a file read without asking the manifest / a failure turned into null             -> "absent" / "broken"
 */
import { describe, expect, it } from "vitest";
import { decodeWaterFacts, decodeWaterFactsValues, WATER_FACTS_FILE, WATER_PARKS_FILE, WaterFactsError } from "@app/core";
import { openMiniRelease, waterFactsFixture } from "../sql/drivers/releaseDir";
import type { Db } from "../sql/db";
import { makeReleaseSource } from "./source";

const FIXTURE = waterFactsFixture();
const bin = () => FIXTURE.bytes(WATER_FACTS_FILE), parks = () => FIXTURE.bytes(WATER_PARKS_FILE);
const expected = FIXTURE.expected as {
  handles: string; items: string; n_items: number; waters: Record<string, Record<string, unknown>>;
  coding_vectors: { coding: string; n: number; hex: string; values: (number | null)[] }[];
};
const expect3 = { handles: expected.handles, items: expected.items, nItems: expected.n_items };
const hex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

describe("the shared water facts fixture (T1332)", () => {
  it("decodes the fixture to the expected values, every water, every table", () => {
    const f = decodeWaterFacts(bin(), expect3, parks());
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
  it("one file holds every table (owner 2026-11-30); a water with nothing in a table is null / []", () => {
    const f = decodeWaterFacts(bin(), expect3);
    const beta = f.of(1);
    expect([beta.access_osm?.launch_type, beta.species.length, f.of(8).species, f.of(8).lake, f.of(2).fishways.length])
      .toEqual(["gravel", 2, [], null, 2]);
  });
  it("(T1939) the names of the parks a water is near are a file of their own: with it the name, without it null", () => {
    expect([decodeWaterFacts(bin(), expect3, parks()).of(2).park_near, decodeWaterFacts(bin(), expect3).of(2).park_near])
      .toEqual([{ name: "Gamma Park (Old Gamma Park)" }, null]);
    expect(() => decodeWaterFacts(bin(), { ...expect3, items: "ffffffffffffffff" }, parks())).toThrow(/another core/);
    expect(() => decodeWaterFacts(bin(), expect3, parks().subarray(0, 24))).toThrow(/water facts water-parks: truncated/);
  });
  it("(stage C) access_points: each point's place in degrees west negative, by place then kind; (T1354) the flag", () => {
    const f = decodeWaterFacts(bin(), expect3);
    expect(f.of(1).access_points.map((p) => [p.kind, p.lon, p.lat, p.name, p.source, p.camp_sites, p.possibly_private]))
      .toEqual([
        ["launch", -120.13001, 50.55002, "Beta Lake West", "rec", null, null],
        ["camp", -120.13001, 50.55002, "Beta Lake West", "rec", 8, null],
        ["launch", -120.12345, 50.54321, "Beta Lake East", "rec", null, null],
        ["dock", -120.12345, 50.54321, "Beta Lake East", "rec", null, null],
        ["camp", -120.12345, 50.54321, "Beta Lake East", "rec", 16, null],
        ["launch", -120.119, 50.53999, null, "osm", null, null],
        ["launch", -120.115, 50.535, null, "osm", null, true],
        ["marina", -120.1005, 50.52075, "Beta Marina", "osm", null, null],
      ]);
    expect([f.of(2).access_points, f.of(0).access_points]).toEqual([
      [{ kind: "dock", lon: -121.5, lat: 49.5, name: "Gamma Wharf", source: "osm", camp_sites: null, possibly_private: null },
       { kind: "marina", lon: -121.49, lat: 49.51, name: "Gamma Bay Marina", source: "osm", camp_sites: null,
         possibly_private: true }], []]);
  });
  it("(T1119) accessPoints: every water's points, the same rows its waters answer with", () => {
    const f = decodeWaterFacts(bin(), expect3), each = Array.from({ length: 11 }, (_, o) => f.of(o).access_points).flat();
    expect(each.length).toBeGreaterThan(9);
    expect(f.accessPoints()).toEqual(each);
  });
  it("refuses another atlas's, another core's, a wrong magic, a truncated file", () => {
    expect(() => decodeWaterFacts(bin(), { ...expect3, handles: "ffffffffffffffff" })).toThrow(/built for handles/);
    expect(() => decodeWaterFacts(bin(), { ...expect3, items: "ffffffffffffffff" })).toThrow(/another core/);
    expect(() => decodeWaterFacts(bin(), { ...expect3, nItems: 12 })).toThrow(/11 items, core has 12/);
    const bad = bin(); bad[0] = 0;
    expect(() => decodeWaterFacts(bad, expect3)).toThrow(WaterFactsError);
    expect(() => decodeWaterFacts(bin().subarray(0, 60), expect3)).toThrow(/truncated|trailing/);
    expect(() => decodeWaterFactsValues(9, new Uint8Array(), 0)).toThrow(/unknown coding/);
  });
});

/** The ord of a mini world water, by its name, read from the release's own core (no typed ord). */
const ordOf = async (loader: ReturnType<typeof openMiniRelease>, name: string) =>
  Number((await (await loader.db("core")).get("SELECT ord FROM item WHERE name = ?", name))?.ord);

describe("waterFacts() on the mini release (T1332)", () => {
  it("reads the file the manifest names, against core's items digest", async () => {
    const loader = openMiniRelease();
    const facts = await makeReleaseSource(loader).waterFacts();
    const river = facts!.of(await ordOf(loader, "Fixture River"));
    expect([river.species.map((s) => [s.sp, s.last_year, s.spawn]), river.falls, river.fishways, river.reach?.steelhead_km,
            river.stream?.drainage]).toEqual([[["RB", 2020, true], ["CO", 2023, true]], [{ km: 3.1, name: "Fixture Falls", height_m: 9 }],
                                              [{ km: 0.5, name: "Fixture Fishway" }], 25.4, 300]);
    const lake = facts!.of(await ordOf(loader, "Fixture Lake")).lake;
    expect([lake?.max_depth, lake?.max_depth_source, lake?.survey_report]).toEqual([31.2, "survey", 1234]);
    const creek = facts!.of(await ordOf(loader, "Mock Creek"));
    expect([creek.falls_osm.map((f) => f.name), creek.dams.length]).toEqual([["Mock Creek Falls"], 1]);
    expect(await loader.waterFacts()).toBe(facts);                          // decoded once, held
  });
  it("absent: a release naming no water-facts file answers null and fetches nothing", async () => {
    const loader = openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(
      Object.entries(m.files).filter(([k]) => k !== WATER_FACTS_FILE)) }) });
    expect([await loader.waterFacts(), loader.opened()]).toEqual([null, []]);
  });
  it("(T1939) the park a lake is near comes from water-parks; a release cut before that file is read without it", async () => {
    const near = async (loader: ReturnType<typeof openMiniRelease>) =>
      (await loader.waterFacts())!.of(await ordOf(loader, "Fixture Lake")).park_near;
    const here = openMiniRelease();
    expect([await near(here), here.opened().includes(WATER_PARKS_FILE)]).toEqual([{ name: "Fixture Park" }, true]);
    expect(await near(openMiniRelease({ manifest: (m) => ({ ...m, files: Object.fromEntries(
      Object.entries(m.files).filter(([k]) => k !== WATER_PARKS_FILE)) }) }))).toBeNull();
    await expect(openMiniRelease({ bytes: (n, b) => (n === WATER_PARKS_FILE ? b.subarray(0, b.length - 2) : b) }).waterFacts())
      .rejects.toThrow(/water facts water-parks/);
  });
  it("broken: a file that does not decode, or core naming other items, REJECTS (never null)", async () => {
    const broken = openMiniRelease({ bytes: (n, b) => (n === WATER_FACTS_FILE ? b.subarray(0, b.length - 2) : b) });
    await expect(broken.waterFacts()).rejects.toThrow(/water facts water-facts/);
    const other = openMiniRelease({ db: (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) =>
        (sql.includes("items_digest") ? { v: "ffffffffffffffff" } : d.get(sql, ...p)) } as Db) });
    await expect(other.waterFacts()).rejects.toThrow(/another core/);
    const none = openMiniRelease({ db: (n, d) => (n !== "core" ? d : {
      ...d, get: async (sql: string, ...p: (string | number | null)[]) => (sql.includes("items_digest") ? undefined : d.get(sql, ...p)) } as Db) });
    await expect(none.waterFacts()).rejects.toThrow(/core has no items_digest/);
  });
});
