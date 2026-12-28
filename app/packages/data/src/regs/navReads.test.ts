/**
 * P15, store-free: the water map's two reads over an in-memory core + water — `siblingOrds` (a split lake's closure
 * areas, from one of them or from the lake itself) and `navRows` (microdegrees as degrees, a part with no box, a mark's
 * upper parts, the exit's receiving water named from core). The release's own rows: conformance/src/regs/waterGroup.
 */
import { describe, expect, it } from "vitest";
import { openInMemory } from "../sql/drivers/node";
import { markLabel, partName } from "@app/core";
import { makeReads, type ReadBase } from "./reads";
import { loadRawWaterGroup, outsideBc, partInBc, type GroupStore } from "./waterGroup";

const core = openInMemory(`
  CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, kind TEXT, part_of TEXT);
  CREATE INDEX item_by_parent ON item(part_of) WHERE part_of IS NOT NULL;`, `
  INSERT INTO item VALUES (1, 'gnis:1', 'River', 'stream', NULL), (2, 'gnis:2', 'Receiving River', 'stream', NULL),
    (10, 'wbk:9', 'Lake', 'lake', NULL), (11, 'wbk:-1', 'Lake — North', 'lake', 'wbk:9'),
    (12, 'wbk:-2', 'Lake — South', 'lake', 'wbk:9');`);
const water = openInMemory(`
  CREATE TABLE part_geo (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, mid_sid INTEGER NOT NULL,
    mid_lon INTEGER NOT NULL, mid_lat INTEGER NOT NULL, w INTEGER, s INTEGER, e INTEGER, n INTEGER, PRIMARY KEY (ord, part_ix));
  CREATE TABLE part_mark (ord INTEGER NOT NULL, mark_ix INTEGER NOT NULL, lon INTEGER NOT NULL, lat INTEGER NOT NULL,
    token TEXT, down_part INTEGER NOT NULL, up_parts TEXT NOT NULL, confidence TEXT, alt TEXT, PRIMARY KEY (ord, mark_ix));
  CREATE TABLE part_section (ord INTEGER NOT NULL, sid INTEGER NOT NULL, part_ix INTEGER NOT NULL, PRIMARY KEY (ord, sid));
  CREATE TABLE water_exit (ord INTEGER PRIMARY KEY, down_ord INTEGER NOT NULL, down_part INTEGER);
  CREATE TABLE water_continue (ord INTEGER PRIMARY KEY, part INTEGER NOT NULL, next_ord INTEGER NOT NULL UNIQUE,
    next_part INTEGER NOT NULL);`, `
  INSERT INTO part_geo VALUES (1, 1, 7, -121500000, 49250000, -121600000, 49200000, -121400000, 49300000),
                              (1, 0, 9, -121000000, 49000000, NULL, NULL, NULL, NULL);
  INSERT INTO part_mark VALUES (1, 0, -121450000, 49280000, 'split:bridge', 1, '[0, 2]', NULL, NULL),
                               (1, 1, -121, 49, NULL, 0, '[2]', 'low', NULL);
  INSERT INTO part_section VALUES (1, 9, 0), (1, 7, 1), (1, 8, 1);
  INSERT INTO water_exit VALUES (1, 2, 3), (2, 10, NULL);
  INSERT INTO water_continue VALUES (1, 1, 2, 0), (12, 4, 1, 0);`);
const reads = () => makeReads({ core: async () => core, water: async () => water, geo: async () => water } as unknown as ReadBase);
describe("the water map's reads", () => {
  it("siblingOrds: a closure area -> its lake's areas; the lake itself -> itself and its areas; a river -> itself", async () => {
    const r = reads();
    expect(await Promise.all([11, 12, 10, 1].map((o) => r.siblingOrds(o)))).toEqual([[11, 12], [11, 12], [10, 11, 12], [1]]);
  });

  it("(T1869) kmOutsideBc: the km core's meta names for the item; another water, or an older release: null", async () => {
    const said = openInMemory("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT); CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);",
      `INSERT INTO item VALUES (1, 'gnis:1'), (2, 'gnis:2'); INSERT INTO meta VALUES ('km_outside_bc', '{"gnis:1":44.8}');`);
    const old = openInMemory("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT); CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);",
      "INSERT INTO item VALUES (1, 'gnis:1');");
    const r = makeReads({ core: async () => said } as unknown as ReadBase);
    expect([await r.kmOutsideBc(1), await r.kmOutsideBc(2), await makeReads({ core: async () => old } as unknown as ReadBase).kmOutsideBc(1)])
      .toEqual([44.8, null, null]);
  });

  it("(T1658) wholeWater: a closure area -> its lake, by name; a whole water -> null; a lake core does not hold: damaged", async () => {
    const r = reads();
    expect(await Promise.all([11, 12, 10, 1].map((o) => r.wholeWater(o)))).toEqual([
      { ord: 10, item: "wbk:9", name: "Lake" }, { ord: 10, item: "wbk:9", name: "Lake" }, null, null]);
    const torn = openInMemory("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT, part_of TEXT);",
      "INSERT INTO item VALUES (11, 'wbk:-1', 'Lake — North', 'wbk:9');");
    await expect(makeReads({ core: async () => torn } as unknown as ReadBase).wholeWater(11))
      .rejects.toThrow("item 11 is a part of wbk:9, which core does not hold");
  });

  it("navRows: degrees in river order (`part_ix`), a part with no box, a mark's upper parts and confidence, the exit named from core", async () => {
    expect(await reads().navRows(1)).toEqual({
      geo: [{ partIx: 0, midSid: 9, mid: [-121, 49], box: null },
            { partIx: 1, midSid: 7, mid: [-121.5, 49.25], box: [-121.6, 49.2, -121.4, 49.3] }],
      marks: [{ lon: -121.45, lat: 49.28, token: "split:bridge", down: 1, up: [0, 2] },
              { lon: -0.000121, lat: 0.000049, token: null, down: 0, up: [2], confidence: "low" }],
      sections: [{ sid: 7, partIx: 1 }, { sid: 8, partIx: 1 }, { sid: 9, partIx: 0 }],
      exit: { ord: 2, part: 3, item: "gnis:2", name: "Receiving River" },
      continuesAs: { ord: 2, part: 1, otherPart: 0, item: "gnis:2", name: "Receiving River" },
      continuesFrom: { ord: 12, part: 0, otherPart: 4, item: "wbk:-2", name: "Lake — South" },
    });
    // a receiving water met at no stored part: its ord and no part; none stored: null
    expect([(await reads().navRows(2)).exit, (await reads().navRows(10)).exit]).toEqual([
      { ord: 10, part: null, item: "wbk:9", name: "Lake" }, null]);
  });

  it("an exit or a continuation into an item core does not hold is a damaged release, said — never an exit with no name", async () => {
    const bad = (sql: string) => openInMemory(`
      CREATE TABLE part_geo (ord INTEGER, part_ix INTEGER, mid_sid INTEGER, mid_lon INTEGER, mid_lat INTEGER, w INTEGER,
        s INTEGER, e INTEGER, n INTEGER);
      CREATE TABLE part_mark (ord INTEGER, mark_ix INTEGER, lon INTEGER, lat INTEGER, token TEXT, down_part INTEGER,
        up_parts TEXT, confidence TEXT, alt TEXT);
      CREATE TABLE part_section (ord INTEGER, sid INTEGER, part_ix INTEGER);
      CREATE TABLE water_exit (ord INTEGER PRIMARY KEY, down_ord INTEGER NOT NULL, down_part INTEGER);
      CREATE TABLE water_continue (ord INTEGER PRIMARY KEY, part INTEGER NOT NULL, next_ord INTEGER NOT NULL UNIQUE,
        next_part INTEGER NOT NULL);`, sql);
    const r = (w: ReturnType<typeof bad>) => makeReads({ core: async () => core, water: async () => w, geo: async () => w } as unknown as ReadBase);
    await expect(r(bad("INSERT INTO water_exit VALUES (1, 99, NULL);")).navRows(1))
      .rejects.toThrow("regs store: water 1's water_exit names item 99, which core does not hold");
    await expect(r(bad("INSERT INTO water_continue VALUES (98, 4, 1, 0);")).navRows(1))
      .rejects.toThrow("regs store: water 1's water_continue names item 98, which core does not hold");
  });

  it("(T985) navRows: the mouth's place where the release carries it (microdegrees as degrees); none in one cut before it; an empty one is damaged", async () => {
    const w = (rows: string) => openInMemory(`
      CREATE TABLE part_geo (ord INTEGER, part_ix INTEGER, mid_sid INTEGER, mid_lon INTEGER, mid_lat INTEGER, w INTEGER,
        s INTEGER, e INTEGER, n INTEGER);
      CREATE TABLE part_mark (ord INTEGER, mark_ix INTEGER, lon INTEGER, lat INTEGER, token TEXT, down_part INTEGER,
        up_parts TEXT, confidence TEXT, alt TEXT);
      CREATE TABLE part_section (ord INTEGER, sid INTEGER, part_ix INTEGER);
      CREATE TABLE water_exit (ord INTEGER PRIMARY KEY, down_ord INTEGER NOT NULL, down_part INTEGER, lon INTEGER, lat INTEGER);
      CREATE TABLE water_continue (ord INTEGER PRIMARY KEY, part INTEGER NOT NULL, next_ord INTEGER NOT NULL UNIQUE,
        next_part INTEGER NOT NULL);`, rows);
    const r = (d: ReturnType<typeof w>) => makeReads({ core: async () => core, water: async () => d, geo: async () => d } as unknown as ReadBase);
    expect((await r(w("INSERT INTO water_exit VALUES (1, 2, 3, -121960000, 49100000);")).navRows(1)).exit).toEqual(
      { ord: 2, part: 3, item: "gnis:2", name: "Receiving River", at: [-121.96, 49.1] });
    // the release before the columns (the fixture `water` above): no place, never a guessed one
    expect("at" in (await reads().navRows(1)).exit!).toBe(false);
    await expect(r(w("INSERT INTO water_exit VALUES (1, 2, 3, NULL, NULL);")).navRows(1))
      .rejects.toThrow("regs store: water 1's water_exit has no mouth place (lon, lat)");
  });

  it("navRows: `water_continue` both ways — the water it goes on as, the one it goes on from, none", async () => {
    const r = reads();
    expect([(await r.navRows(2)).continuesFrom, (await r.navRows(2)).continuesAs, (await r.navRows(10)).continuesAs,
            (await r.navRows(10)).continuesFrom]).toEqual([
      { ord: 1, part: 0, otherPart: 1, item: "gnis:1", name: "River" }, null, null, null]);
    expect((await r.navRows(12)).continuesAs).toEqual({ ord: 1, part: 4, otherPart: 0, item: "gnis:1", name: "River" });
  });

  it("T182: a split release's boxes are the geo file's (`base.geo`); the rest stays water's", async () => {
    const geo = openInMemory(`
      CREATE TABLE part_geo (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, mid_sid INTEGER NOT NULL,
        mid_lon INTEGER NOT NULL, mid_lat INTEGER NOT NULL, w INTEGER, s INTEGER, e INTEGER, n INTEGER,
        PRIMARY KEY (ord, part_ix));`, `
      INSERT INTO part_geo VALUES (1, 0, 9, -120000000, 50000000, NULL, NULL, NULL, NULL);`);
    const r = makeReads({ core: async () => core, water: async () => water, geo: async () => geo } as unknown as ReadBase);
    const nav = await r.navRows(1);
    expect([nav.geo, nav.sections.length]).toEqual([[{ partIx: 0, midSid: 9, mid: [-120, 50], box: null }], 3]);
  });
});

// (T1922, owner 2026-12-24: "should have no outside bc lines or cards for them or way to select them") it was "<water> outside B.C."
describe("(T517, T1922) the group's rows: an UNKEYED part is left out", () => {
  it("a keyed part keeps its end tokens; an unkeyed one (no facts: outside B.C.) and a tidal piece are left out; the border keeps its mark", async () => {
    const facts = (lo: string, hi: string) => ({ order: 0, label: `${lo}-${hi}`, lo, hi, runs: "", place: null, km: 1,
                                                 closed_all_year: false, paper_licence: [] });
    const part = (partIx: number, f: ReturnType<typeof facts> | null, tidal = false) =>
      ({ itemOrd: 1, partIx, akey: f ? 1 : null, facts: f, sections: 1, grp: partIx, run: 0, tidal });
    const store: GroupStore = {
      itemOrd: async () => 1, siblingOrds: async () => [1],
      item: async () => ({ id: "gnis:1", name: "Blanchard River", kind: "stream" }) as never,
      parts: async () => [part(0, null), part(1, facts("bc", "bc2")), part(2, null, true)] as never,
      navRows: async () => ({ geo: [0, 1, 2].map((p) => ({ partIx: p, midSid: 10 + p, mid: [0, 0], box: null })),
                              marks: [{ lon: 0, lat: 0, token: "bc", down: 0, up: [1] },
                                      { lon: 1, lat: 0, token: "bc2", down: 2, up: [0] }],
                              sections: [0, 1, 2].map((p) => ({ sid: 10 + p, partIx: p })), exit: null,
                              continuesAs: null, continuesFrom: null }),
      statics: async () => ({ ends: { bc: ["B.C. border"], bc2: ["B.C. border (km 9)"] } }) as never,
    };
    const g = await loadRawWaterGroup(store, "gnis:1");
    expect(g.parts.map((_, i) => partName(g, i))).toEqual(["Blanchard River"]);
    expect(g.marks.map((m) => [markLabel(g, m), m.down, m.up])).toEqual([["B.C. border", null, [0]]]);
  });
  it("(T1922) the part to open for a piece outside B.C. is the nearest in B.C., the one above it first", () => {
    const p = (partIx: number, akey: number | null, tidal = false) => ({ partIx, akey, tidal });
    const blanchard = [p(0, null), p(1, 5), p(2, null), p(3, 6), p(4, null, true), p(5, null)];
    expect([0, 1, 2, 3, 4, 5, 6].map((k) => partInBc(blanchard, k))).toEqual([1, 1, 3, 3, 4, 3, null]);
    expect(partInBc([p(0, null)], 0)).toBeNull();
    expect(blanchard.map(outsideBc)).toEqual([true, false, true, false, false, true]);
  });
});

// (T1191) where the release ships the place facts (`partPlaces`), the group's names are the one place composer's; a
// release cut before them (null) names parts as before; a part missing its fact in one that ships them is refused.
// MUTATION: drop `...placeOf(p.partIx)` from `rowsOf` -> the first expectation reads the old end-token name and the
// third does not throw.
describe("(T1191) the group's rows carry the place facts", () => {
  const facts = (lo: string, hi: string) => ({ order: 0, label: "", lo, hi, runs: "", place: null, km: 1,
                                               closed_all_year: true, paper_licence: [] });
  const fact = (x: object = {}) => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
  const store = (places: "all" | "none" | "one missing"): GroupStore => ({
    itemOrd: async () => 1, siblingOrds: async () => [1],
    item: async () => ({ id: "gnis:1", name: "Skeena River", kind: "stream" }) as never,
    parts: async () => [0, 1].map((p) => ({ itemOrd: 1, partIx: p, akey: 1, facts: p ? facts("er", "source") : facts("mouth", "er"),
                                            sections: 1, grp: p, run: 0, tidal: false })) as never,
    navRows: async () => ({ geo: [0, 1].map((p) => ({ partIx: p, midSid: 10 + p, mid: [0, 0], box: null })),
                            marks: [{ lon: 0, lat: 0, token: "er", down: 0, up: [1] }],
                            sections: [0, 1].map((p) => ({ sid: 10 + p, partIx: p })), exit: null,
                            continuesAs: null, continuesFrom: null }),
    statics: async () => ({ ends: { mouth: ["Mouth"], er: ["Skeena River Eco Reserve boundary"], source: ["Source"] } }) as never,
    partPlaces: async () => (places === "none" ? null : {
      areas: { "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } },
      parts: new Map([[0, fact()], ...(places === "all"
        ? [[1, fact({ areas: [{ a: "er:s", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:s" }] })] as const] : [])]),
    }) as never,
  });
  it("names by the composer where the release ships them, as before where it does not; a missing fact is refused", async () => {
    const g = await loadRawWaterGroup(store("all"), "gnis:1");
    expect(g.parts.map((_, i) => partName(g, i))).toEqual(["Mouth → Skeena River Eco Reserve boundary", "Inside Skeena River Eco Reserve"]);
    const old = await loadRawWaterGroup(store("none"), "gnis:1");
    expect(partName(old, 1)).toBe("Skeena River Eco Reserve boundary → Source");
    await expect(loadRawWaterGroup(store("one missing"), "gnis:1")).rejects.toThrow("has no place facts");
  });
});

// (T1191 rule 3) two parts inside one reserve read alike: the group carries each part's km span (`kmSpans` over
// `part.km`), so the composer tells them apart by km on the map. MUTATION: drop `km:` from `placeOf` -> both read
// "Inside Skeena River Eco Reserve".
describe("(T1191 rule 3) alike parts are told apart by their km", () => {
  const facts = (lo: string, hi: string, km: number) => ({ order: 0, label: "", lo, hi, runs: "", place: null, km,
                                                           closed_all_year: true, paper_licence: [] });
  const inside = { v: 1, shape: "stem", ch: 0, areas: [{ a: "er:s", in: "whole", binds: "closes" }],
                   why: [{ kind: "area", a: "er:s" }], rb: { lo: null, hi: null } };
  const store: GroupStore = {
    itemOrd: async () => 1, siblingOrds: async () => [1],
    item: async () => ({ id: "gnis:1", name: "Skeena River", kind: "stream" }) as never,
    parts: async () => [facts("mouth", "er", 63.5), facts("er", "er", 66.6), facts("er", "er", 72.25)]
      .map((f, p) => ({ itemOrd: 1, partIx: p, akey: 1, facts: f, sections: 1, grp: p, run: 0, tidal: false })) as never,
    navRows: async () => ({ geo: [0, 1, 2].map((p) => ({ partIx: p, midSid: 10 + p, mid: [0, 0], box: null })),
                            marks: [{ lon: 0, lat: 0, token: "er", down: 0, up: [1] }, { lon: 1, lat: 0, token: "er", down: 1, up: [2] }],
                            sections: [0, 1, 2].map((p) => ({ sid: 10 + p, partIx: p })), exit: null,
                            continuesAs: null, continuesFrom: null }),
    statics: async () => ({ ends: { mouth: ["Mouth"], er: ["Skeena River Eco Reserve boundary"] } }) as never,
    partPlaces: async () => ({
      areas: { "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } },
      parts: new Map([[0, { ...inside, areas: [], why: [] }], [1, inside], [2, inside]]),
    }) as never,
  };
  it("names them by their km spans", async () => {
    const g = await loadRawWaterGroup(store, "gnis:1");
    expect(g.parts.map((_, i) => partName(g, i))).toEqual(["Mouth → Skeena River Eco Reserve boundary",
      "Inside Skeena River Eco Reserve (km 63.5–66.6)", "Inside Skeena River Eco Reserve (km 66.6–72.3)"]);
  });
});
