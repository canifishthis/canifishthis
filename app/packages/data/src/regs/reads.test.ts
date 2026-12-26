/**
 * T04, store-free (always run): the reads over an in-memory release seeded here — the codecs undo each family's
 * interning as encode.py's decode_frame does, every read goes to the file that holds its table (a frame to the region
 * file of the KEY it was reached from), concurrent asks share one read, and a damaged release says so. The live release
 * (the ticket's Vedder values, the 134 golden taps, the Python decoder's frames) is conformance/src/regs/reads.release.
 */
import { deflateSync } from "fflate";
import { describe, expect, it } from "vitest";
import { KNOWN_VERSIONS, REGS_FORMATS, SECTION_NAMES } from "@app/core";
import { openInMemory } from "../sql/drivers/node";
import type { Db } from "../sql/db";
import type { Manifest } from "../manifest";
import { RegsBlobError } from "./blob";
import { openRegsStore, RegsStoreError, type RegsLoader } from "./store";

const X = (v: unknown) => `X'${Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("hex")}'`;
const H = "aaaaaaaaaaaaaaaa", R = "bbbbbbbbbbbbbbbb", I = "cccccccccccccccc";
const META = (rows: Record<string, string>) => "CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);" +
  Object.entries(rows).map(([k, v]) => `INSERT INTO meta VALUES ('${k}', '${v}');`).join("");
/** The section versions this app reads (T810 S: from `KNOWN_VERSIONS`, never retyped: rows 34, trout required). */
const VERSIONS: Record<string, number> = Object.fromEntries(SECTION_NAMES.map((n) => [n, KNOWN_VERSIONS[n]]));
/** (T810 S, F0) the page's possession row a rows 34 frame carries in its sixth slot */
const PAGE_POSSESSION = { lead: { says: "Possession: 2 days’ quota.", value: "2 days’ quota", src: 0 }, also: [] };
const FISH = ["BB", "CT", "RB"];
const MOMENTS = [{ weekdays: ["Monday"], hours: null }, { weekdays: ["Sunday"], hours: null }];
const STATICS: Record<string, unknown> = {
  "answers.glossary": { version: 5, terms: [] }, "answers.fish": FISH, "answers.moments": MOMENTS,
  "display.strip": [{ state: "open", bit: 0, label: "open", says: "Open." }], "display.reasons": {},
  "display.ends": { mouth: ["Mouth"] },
  "gear.count_nouns": {}, "gear.moments": [], "gear.conduct_means": {}, "licence.profiles": ["p0"],
  "licence.profile_dims": [], "licence.profile_labels": [], "licence.residency_labels": {},
  "export.species": { fish: {}, groups: {} }, "export.licences": {}, "export.conduct": {},
  "ladder.reasons": [], "ladder.reason_state": [], "export.pdf_pages": { "4": 6, "41": 47 },
  "rows.strips": [[["keep", 150], ["closed", 30], ["keep", 185]], [["none", 365]]],   // rows 30: each distinct strip once
};
const RULE = { entry_id: "r2:x@1", rule_id: "x.r1", type: "t", family: "f", label: "L", verbatim: "V", fields: {}, prov: { rank: 0 } };
const FACTS = { kind: "gate", closure: true, book: [[22, 24]] };
const DICT = Buffer.from(JSON.stringify(RULE));

/** Two regions; akey 1 → region 1, akey 2 → region 2. Frame id 5 exists in BOTH region files with DIFFERENT content,
 *  so a read routed to the wrong file is seen. regs-sid: handle 4097 (block 1, slot 1) → akey 2, place 0. */
function seed(o: { alien?: boolean; noTidal?: boolean; badCells?: boolean; ruleGap?: boolean; noDict?: boolean; badStrip?: boolean; tidalPart?: boolean; lengths?: boolean;
                   partLine?: boolean; alias?: boolean; notes?: "rows" | "badShape" | "noWords"; cw?: "law" | "old" | "gap" } = {}) {
  const asked: string[] = [];
  const spy = (name: string, d: Db): Db => ({
    all: (q, ...p) => { asked.push(`${name}: ${q.split(" FROM ")[1]?.split(" ")[0]}`); return d.all(q, ...p); },
    get: (q, ...p) => { asked.push(`${name}: ${q.split(" FROM ")[1]?.split(" ")[0]}`); return d.get(q, ...p); },
  });
  const water = openInMemory("", META({ format: "water/3", blob_codec: "zdict", section_handles: H, reach_digest: R,
    rule_ids_sha256: I, answers_sha256: "f", layout: JSON.stringify({ top: [], sections: {}, versions: VERSIONS }) }) + `
    CREATE TABLE zdict (tbl TEXT PRIMARY KEY, d BLOB NOT NULL);
    ${o.noDict ? "" : `INSERT INTO zdict VALUES ('rule', ${X(RULE)});`}
    CREATE TABLE static (k TEXT PRIMARY KEY, j BLOB NOT NULL);
    ${Object.entries(STATICS).map(([k, v]) => `INSERT INTO static VALUES ('${k}', ${X(v)});`).join("")}
    CREATE TABLE str (id INTEGER PRIMARY KEY, text TEXT NOT NULL);
    INSERT INTO str VALUES (0, 'gnis:1'), (1, 'stream'), (2, 'Mouth to the bridge'), (3, 'Mouth → Bridge'), (4, 'runs'),
      (6, 'Region 2'), (7, 'lake');
    CREATE TABLE item (item_ord INTEGER PRIMARY KEY, item_id INTEGER, shown INTEGER, picker INTEGER, unresolved TEXT, name TEXT,
      kind INTEGER, sections INTEGER, outside_bc INTEGER, entries TEXT, steelhead INTEGER, x BLOB);
    INSERT INTO item VALUES (3, 0, 1, 0, '[]', 'Test River', 1, 6, 1, '[4,9]', 2, ${X({ steelhead_source: ["curated list"] })});
    CREATE TABLE part (item_ord INTEGER, part_ix INTEGER, akey INTEGER, ord INTEGER, label_s INTEGER,
      runs_s INTEGER, place_s INTEGER, km REAL, closed_all_year INTEGER, paper_licence TEXT, lo_s INTEGER,
      hi_s INTEGER, xp INTEGER, sections INTEGER, xruns INTEGER, grp INTEGER, run INTEGER,
      PRIMARY KEY (item_ord, part_ix));
    INSERT INTO part VALUES (3, 0, 2, 0, 2, 4, NULL, 12.5, 0, '[7]', NULL, NULL, 0, 5, 0, 0, 0),
      (3, 1, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, ${o.tidalPart ? 1 : 0}, 1, 0, 1, 0);
    CREATE TABLE xpart (id INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO xpart VALUES (0, ${X({ ruleset: null, licensing_set: null })}),
      (1, ${X({ ruleset: null, licensing_set: null, steelhead: "known", province_except: ["tidal"] })});
    CREATE TABLE picker (id INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO picker VALUES (0, ${X({ choices: [], headed: false })});
    CREATE TABLE part_section (ord INTEGER NOT NULL, sid INTEGER NOT NULL, part_ix INTEGER NOT NULL, m INTEGER,
                               PRIMARY KEY (ord, sid));
    INSERT INTO part_section VALUES ${o.lengths ? "(3, 4097, 1, 1200), (3, 4098, 0, NULL), (3, 4099, 1, 30)" : "(3, 4097, 1, NULL), (3, 4098, 0, NULL)"};
    CREATE TABLE part_line (ord INTEGER NOT NULL, part_ix INTEGER NOT NULL,
      blk INTEGER NOT NULL, m0 INTEGER NOT NULL, m1 INTEGER NOT NULL, PRIMARY KEY (ord, part_ix, blk, m0)) WITHOUT ROWID;
    ${o.partLine ? "INSERT INTO part_line VALUES (3, 1, -2300000000, 0, 120), (3, 0, 356364584, 312, 6590), (3, 0, 356364584, 7400, 9100);" : ""}
    CREATE TABLE akey (akey INTEGER PRIMARY KEY, ruleset INTEGER, licensing_set INTEGER, steelhead_water INTEGER, steelhead INTEGER,
      steelhead_rules INTEGER, province_except INTEGER, home_region INTEGER, kind INTEGER, tidal INTEGER, seg INTEGER, mom INTEGER,
      nseg INTEGER);
    INSERT INTO akey VALUES (1, 0, NULL, 0, NULL, 0, 0, 0, 7, 0, 0, 0, 2), (2, 0, 4, 1, 1, 1, 0, 0, 1, 1, 1, NULL, 2);
    CREATE TABLE seglist (seg INTEGER PRIMARY KEY, starts TEXT NOT NULL);
    INSERT INTO seglist VALUES (0, '[1,1]'), (1, '[1,100]');
    CREATE TABLE segmom (mom INTEGER PRIMARY KEY, ix TEXT NOT NULL);
    INSERT INTO segmom VALUES (0, '[1,0]');
    CREATE TABLE ruleset (set_id INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO ruleset VALUES (0, ${X({ sections: 5, reach: [0, 1] })}), (1, ${X({ sections: 1, reach: [1], trib: [0] })});
    CREATE TABLE rule (rix INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO rule VALUES (0, X'${Buffer.concat([Buffer.from([0x02]), deflateSync(DICT, { dictionary: DICT })]).toString("hex")}'),
      (1, ${X({ ...RULE, rule_id: "x.r2" })});
    CREATE TABLE display_rule (id INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO display_rule VALUES (0, ${X(FACTS)})${o.ruleGap ? "" : `, (1, ${X({ kind: "sizecap" })})`};
    CREATE TABLE lic (lix INTEGER PRIMARY KEY, j BLOB NOT NULL);
    INSERT INTO lic VALUES (0, ${X({ entry_id: "e", record_id: "r" })});
    CREATE TABLE place (place INTEGER PRIMARY KEY, regions TEXT, label INTEGER, names TEXT);
    INSERT INTO place VALUES (0, '["2"]', 6, '{"stream":"Unnamed stream · Region 2","lake":"Unnamed lake · Region 2"}');
  `);
  const FRAMES = `
    CREATE TABLE cell (akey INTEGER, s INTEGER, ladder INTEGER, rows INTEGER, gear INTEGER, licence INTEGER, display INTEGER, trout INTEGER);
    CREATE TABLE ladder_frame (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE ladder_verdict (id INTEGER PRIMARY KEY, j BLOB);
    CREATE TABLE rows_frame (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE rows_decided (id INTEGER PRIMARY KEY, j BLOB);
    CREATE TABLE rows_row (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE gear_frame (id INTEGER PRIMARY KEY, j BLOB);
    CREATE TABLE licence_frame (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE licence_hold (id INTEGER PRIMARY KEY, j BLOB);
    CREATE TABLE licence_doc (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE licence_answer (id INTEGER PRIMARY KEY, j BLOB);
    CREATE TABLE licence_u16 (id INTEGER PRIMARY KEY, j BLOB); CREATE TABLE display_frame (id INTEGER PRIMARY KEY, j BLOB);`;
  const region = (r: string, extra: string) => openInMemory("", META({ format: REGS_FORMATS.region, region: r, section_handles: H,
    reach_digest: R, rule_ids_sha256: I }) + FRAMES + extra);
  const regs2 = region("2", `
    INSERT INTO cell VALUES ${o.badCells ? "(2, 1, 5, 5, 5, 5, 5, NULL)" : "(2, 0, 5, 5, 5, 5, 5, NULL), (2, 1, 5, 6, 5, 6, 6, NULL)"};
    INSERT INTO ladder_frame VALUES (5, ${X([10, [[2, 11], [1, 12, 13, 14]]])});
    INSERT INTO ladder_verdict VALUES (10, ${X([[0], [], [], [], [], []])}), (11, ${X([[1], [], [], [], [[1, [0]]], []])}),
      (12, ${X([[], [1], [], [], [], []])}), (13, ${X([[], [], [1], [], [], []])}), (14, ${X([[], [], [], [], [], [[1, 0, 0]]])});
    INSERT INTO rows_frame VALUES (5, ${X([["RB", "CT"], { RB: [7, null, "hatchery"], CT: [null, 8, "wild"] }, [3, 4, 3], "known_with_rules", [0, 1, 1], PAGE_POSSESSION])}),
      (6, ${X([[], {}, [], null, [], null])}), (13, ${X([["RB"], { RB: [7, 8, "hatchery"] }, [], null, [], null])})${o.badStrip ? `, (9, ${X([[], {}, [3], null, [2], null])}), (10, ${X([[], {}, [3, 4], null, [0], null])}), (11, ${X([["RB"], { RB: [7, null] }, [], null, [], null])}), (12, ${X([[], {}, [], null, []])})` : ""};
    INSERT INTO rows_decided VALUES (7, ${X({ status: "keep", win: 0 })}), (8, ${X({ status: "release", win: 1 })});
    INSERT INTO rows_row VALUES (3, ${X({ kind: "keep", pool: 0 })}), (4, ${X({ kind: "closed", pool: null })});
    INSERT INTO gear_frame VALUES (5, ${X({ summary: "g", counts: {} })});
    INSERT INTO licence_frame VALUES (5, ${X([0, 1, 2])}), (6, ${X([0, 1])});
    INSERT INTO licence_hold VALUES (0, ${X({ holds: ["basic"] })});
    INSERT INTO licence_doc VALUES (1, ${X([3, 4, 3])});
    INSERT INTO licence_answer VALUES (3, ${X({ need: "a" })}), (4, ${X({ need: "b" })});
    INSERT INTO licence_u16 VALUES (2, ${X([{ residency: "resident" }])});
    ${o.alien ? `CREATE TABLE licence_alien (id INTEGER PRIMARY KEY, j BLOB);
      INSERT INTO licence_alien VALUES (0, ${X([{ rule: 41, says: "Closed to aliens on weekends" }, { rule: 7, says: "Closed to aliens Aug" }])});
      INSERT INTO licence_frame VALUES (7, ${X([0, 1, 2, 0])});` : ""}
    INSERT INTO display_frame VALUES (5, ${X({ status: "own", closing: [], strip: 0 })}),
      (6, ${X({ status: "tidal", tidal: true, note: "n", see: "s", licence: null })});`);
  const regs1 = region("1", `
    INSERT INTO cell VALUES (1, 0, 5, 5, 5, 5, 5, NULL), (1, 1, 5, 5, 5, 5, 5, NULL);
    INSERT INTO display_frame VALUES (5, ${X({ status: "closed", closing: [[0, ["RB"]]], strip: 1 })});`);
  // handle 4097 = block 1, slot 1: akey bytes [2, 0] at offset 2 (little-endian 2), place byte 1 at offset 1 (place 0)
  const akeyBlock = Buffer.alloc(8192); akeyBlock[2] = 2; akeyBlock[3] = 0; akeyBlock[8191] = 1;   // slot 4095 → akey 256
  const placeBlock = Buffer.alloc(4096); placeBlock[1] = 1;
  // (T672 1b) handle 4100 (block 1, slot 4) tidal; `noTidal` is a release cut before the table
  const tidalBlock = Buffer.alloc(4096); tidalBlock[4] = 1;
  const sid = openInMemory("", META({ format: "regs-sid/1", section_handles: H, reach_digest: R, rule_ids_sha256: I }) + `
    CREATE TABLE section_akey (block INTEGER PRIMARY KEY, b BLOB); CREATE TABLE section_place (block INTEGER PRIMARY KEY, b BLOB);
    INSERT INTO section_akey VALUES (1, X'${akeyBlock.toString("hex")}');
    INSERT INTO section_place VALUES (1, X'${placeBlock.toString("hex")}');` + (o.noTidal ? "" : `
    CREATE TABLE section_tidal (block INTEGER PRIMARY KEY, b BLOB);
    INSERT INTO section_tidal VALUES (1, X'${tidalBlock.toString("hex")}');`));
  const core = openInMemory("", "CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT UNIQUE); INSERT INTO item VALUES (3, 'gnis:1');"
    + (o.alias ? "CREATE TABLE item_alias (alias TEXT PRIMARY KEY, item_id TEXT NOT NULL); INSERT INTO item_alias VALUES ('wbk:9', 'gnis:1');" : "")
    // (T796) core section_note: the release's own DDL (`rows`); present but not the contract's shape, or a note with no
    // words — a damaged release, said, never read as "no notes"
    + (o.notes === "rows" ? "CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT NOT NULL) WITHOUT ROWID; "
         + "INSERT INTO section_note VALUES (4098, 'Mostly outside Gladys Lake Ecological Reserve: its closure (rule book p.9) does not apply here.'), "
         + "(20, 'Mostly outside Tow Hill Ecological Reserve: its closure (rule book p.9) does not apply here.');"
       : o.notes === "badShape" ? "CREATE TABLE section_note (sid INTEGER PRIMARY KEY, words TEXT);"
       : o.notes === "noWords" ? "CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT); INSERT INTO section_note VALUES (20, NULL);"
       : ""));
  // (T1940) cw-through: `old`, a file cut before the law's tables; `gap`, a section that names no note
  const cw = openInMemory("", META({ format: "cw-through/1", section_handles: H }) + (o.cw === "old" ? "" : `
    CREATE TABLE law_note (lx INTEGER PRIMARY KEY, unit_name TEXT NOT NULL, through TEXT NOT NULL);
    CREATE TABLE section_law (sid INTEGER PRIMARY KEY, lx INTEGER NOT NULL) WITHOUT ROWID;
    INSERT INTO law_note VALUES (0, 'Stellako River', '[["gnis:1","Endako River"]]'), (1, 'Thompson River', '[]');
    INSERT INTO section_law VALUES (4098, 0), (4097, 0), (20, ${o.cw === "gap" ? 9 : 1});`));
  const dbs: Record<string, Db> = { water: spy("water", water), "regs-1": spy("regs-1", regs1), "regs-2": spy("regs-2", regs2),
                                    "regs-sid": spy("regs-sid", sid), core: spy("core", core), "cw-through": spy("cw-through", cw) };
  const regionOf: Record<number, string> = { 1: "1", 2: "2" };
  const manifest = { data_release: "r-t", files: { water: {}, ...(o.cw ? { "cw-through": {} } : {}) }, tiles: { current: null },
                     regulations: { valid_until: null, versions: VERSIONS } } as unknown as Manifest;
  const loader: RegsLoader = {
    release: "r-t", manifest, db: (async (n: string) => dbs[n]!) as RegsLoader["db"],
    regionsOf: async (a) => (regionOf[a] ? [regionOf[a]] : []) as never,
    regionDb: async (a) => dbs[`regs-${regionOf[a]}`]!,
  };
  return { loader, asked };
}

describe("reads over water", () => {
  it("item: str refs resolved, x through its table's codec, entries parsed", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.item(3)).toEqual({ ord: 3, id: "gnis:1", name: "Test River", kind: "stream", shown: true, picker: 0,
      sections: 6, outsideBc: 1, steelhead: 2, entries: [4, 9], x: { steelhead_source: ["curated list"] } });
  });

  it("parts: facts as decode.py shapes them, null where the part has no order (outside B.C.)", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.parts(3)).toEqual([
      { itemOrd: 3, partIx: 0, akey: 2, sections: 5, grp: 0, run: 0, facts: { order: 0, label: "Mouth to the bridge",
        lo: null, hi: null,
        runs: "runs", place: null, km: 12.5, closed_all_year: false, paper_licence: [7] }, tidal: false },
      { itemOrd: 3, partIx: 1, akey: null, sections: 1, grp: 1, run: 0, facts: null, tidal: false },
    ]);
  });

  it("(T278) parts: an unkeyed part whose xpart province_except holds \"tidal\" is a tidal piece (owner T166: never listed)", async () => {
    const st = await openRegsStore(seed({ tidalPart: true }).loader);
    expect((await st.parts(3)).map((p) => [p.partIx, p.tidal])).toEqual([[0, false], [1, true]]);
  });

  it("akey, segments, moments (segmom.ix → statics.moments), picker, ruleset (trib defaults to [])", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.akey(1)).toEqual({ akey: 1, ruleset: 0, licensingSet: null, steelheadWater: false, steelhead: null,
      steelheadRules: false, kind: "lake", tidal: false, seg: 0, mom: 0, nseg: 2 });
    expect(await st.akey(2)).toEqual({ akey: 2, ruleset: 0, licensingSet: 4, steelheadWater: true, steelhead: 1,
      steelheadRules: true, kind: "stream", tidal: true, seg: 1, mom: null, nseg: 2 });
    expect(await st.segStarts(1)).toEqual([1, 100]);
    expect(await st.segMoments(0)).toEqual([MOMENTS[1], MOMENTS[0]]);
    expect(await st.picker(0)).toEqual({ choices: [], headed: false });
    expect(await st.ruleset(0)).toEqual({ sections: 5, reach: [0, 1], trib: [] });
    expect(await st.ruleset(1)).toEqual({ sections: 1, reach: [1], trib: [0] });
  });

  it("rules: rule + display_rule by rix, a 0x02 blob inflated with the rule table's dictionary; lics; statics", async () => {
    const st = await openRegsStore(seed().loader);
    const rules = await st.rules();
    expect([...rules.keys()]).toEqual([0, 1]);
    expect(rules.get(0)).toEqual({ rix: 0, export: RULE, facts: FACTS });
    expect(rules.get(1)!.export.rule_id).toBe("x.r2");
    expect(await st.lics()).toEqual(new Map([[0, { entry_id: "e", record_id: "r" }]]));
    const s = await st.statics();
    expect(Object.keys(s).sort()).toEqual(["conductMeans", "countNouns", "ends", "exportConduct", "exportLicences", "exportSpecies",
      "fish", "gearMoments", "glossary", "ladderReasonState", "ladderReasons", "moments", "pdfPages", "profileDims",
      "profileLabels", "profiles", "reasons", "residencyLabels", "strip"]);
    expect(s.fish).toEqual(FISH);
    expect(s.pdfPages).toEqual({ "4": 6, "41": 47 });            // the release's page map, as stored (printed → PDF)
    expect(s.glossary).toEqual({ version: 5, terms: [] });
  });

  it("a 0x02 blob in a table with no dictionary is refused by the codec, not decoded to something", async () => {
    const st = await openRegsStore(seed({ noDict: true }).loader);
    await expect(st.rules()).rejects.toThrow(new RegsBlobError("regs store: a dictionary-deflated blob in a table with no dictionary"));
  });

  it("a rule with no display_rule is a damaged release", async () => {
    const st = await openRegsStore(seed({ ruleGap: true }).loader);
    await expect(st.rules()).rejects.toThrow(new RegsStoreError("damaged", "regs store: rule 1 has no display_rule"));
  });

  it("itemOrd from core's indexed item_id (null when absent), nothing from water", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    asked.length = 0;
    expect(await st.itemOrd("gnis:1")).toBe(3);
    expect(await st.itemOrd("nope")).toBeNull();
    // (T555) an id core does not hold asks once more: does this core carry item_alias (this one, cut before it, does not)
    expect(asked).toEqual(["core: item", "core: item", "core: sqlite_master"]);
  });

  it("(T796) sectionNotes: core section_note whole, by sid, once; a core cut before the table (asked of sqlite_master) has none", async () => {
    const { loader, asked } = seed({ notes: "rows" });
    const st = await openRegsStore(loader);
    asked.length = 0;
    expect([...(await st.sectionNotes())]).toEqual([
      [20, "Mostly outside Tow Hill Ecological Reserve: its closure (rule book p.9) does not apply here."],
      [4098, "Mostly outside Gladys Lake Ecological Reserve: its closure (rule book p.9) does not apply here."]]);
    await st.sectionNotes();
    expect(asked).toEqual(["core: sqlite_master", "core: section_note"]);          // read once
    const old = seed();
    const none = await openRegsStore(old.loader);
    old.asked.length = 0;
    expect((await none.sectionNotes()).size).toBe(0);
    expect(old.asked).toEqual(["core: sqlite_master"]);                             // absent: never read, never caught
  });

  it("(T796) sectionNotes: a table that IS there but cannot be read, or a note with no words, fails said — never no notes", async () => {
    await expect((await openRegsStore(seed({ notes: "badShape" }).loader)).sectionNotes()).rejects.toThrow(/note/);
    await expect((await openRegsStore(seed({ notes: "noWords" }).loader)).sectionNotes())
      .rejects.toThrow(new RegsStoreError("damaged", "regs store: core section_note 20 has no note"));
  });

  it("(T555) itemOrd follows core.item_alias: an absorbed id is the ord of the water it became; a gone id is still null", async () => {
    const { loader } = seed({ alias: true });
    const st = await openRegsStore(loader);
    expect(await st.itemOrd("wbk:9")).toBe(3);
    expect(await st.itemOrd("gnis:1")).toBe(3);
    expect(await st.itemOrd("nope")).toBeNull();
  });

  it("sectionPart: water part_section (ord = the item_ord, sid) → part_ix; null for a section not the item's", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    asked.length = 0;
    expect([await st.sectionPart(3, 4097), await st.sectionPart(3, 4098), await st.sectionPart(3, 1), await st.sectionPart(4, 4097)])
      .toEqual([1, 0, null, null]);
    expect(asked).toEqual(["water: part_section", "water: part_section", "water: part_section", "water: part_section"]);
  });

  it("(T387) partLengths: a part's sections and their lengths (`part_section.m`, null unmeasured)", async () => {
    const st = await openRegsStore(seed({ lengths: true }).loader);
    expect([...(await st.partLengths(3, 1))]).toEqual([[4097, 1200], [4099, 30]]);
    expect([...(await st.partLengths(3, 0))]).toEqual([[4098, null]]);
  });

  it("(T388) partLines: a water's part runs (`part_line`) by part, key, start, in one keyed read; [] for another", async () => {
    const { loader, asked } = seed({ partLine: true });
    const st = await openRegsStore(loader);
    asked.length = 0;
    expect(await st.partLines(3)).toEqual([
      { partIx: 0, blk: 356364584, m0: 312, m1: 6590 }, { partIx: 0, blk: 356364584, m0: 7400, m1: 9100 },
      { partIx: 1, blk: -2300000000, m0: 0, m1: 120 }]);
    expect(await st.partLines(4)).toEqual([]);
    expect(asked).toEqual(["water: part_line", "water: part_line"]);
    expect(await (await openRegsStore(seed().loader)).partLines(3)).toEqual([]);
  });
});

describe("cells and frames: routed to the key's region file", () => {
  it("cell / cells from the key's region; the same frame id reads the KEY's file", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    asked.length = 0;
    // (T810 S) the trout table's id is a cell column like the others; a NULL one (no table here, Q-D3) is null, never 0
    expect(await st.cell(2, 1)).toEqual({ ladder: 5, rows: 6, gear: 5, licence: 6, display: 6, trout: null });
    expect(await st.cells(2)).toEqual([{ ladder: 5, rows: 5, gear: 5, licence: 5, display: 5, trout: null },
                                       { ladder: 5, rows: 6, gear: 5, licence: 6, display: 6, trout: null }]);
    expect(await st.display(1, 5)).toEqual({ status: "closed", closing: [[0, ["RB"]]], strip: 1 });
    expect(asked.filter((a) => a.startsWith("regs-")))
      // (T286) a key's cells are read whole, once: `cell` and `cells` share that read
      .toEqual(["regs-2: meta", "regs-2: cell", "regs-1: meta", "regs-1: display_frame"]);
  });

  it("ladder: wire verdicts; a 2-element row is one verdict for all three origins; fish index → code", async () => {
    const st = await openRegsStore(seed().loader);
    const v = (speaks: number[], beside: number[], shown: number[], partly: unknown[], lost: unknown[]) =>
      [speaks, beside, shown, [], partly, lost];
    expect(await st.ladder(2, 5)).toEqual({
      common: v([0], [], [], [], []),
      rows: [["RB", v([1], [], [], [[1, [0]]], []), v([1], [], [], [[1, [0]]], []), v([1], [], [], [[1, [0]]], [])],
             ["CT", v([], [1], [], [], []), v([], [], [1], [], []), v([], [], [], [], [[1, 0, 0]])]],
    });
  });

  it("rows: decided and rows joined back in, each row with the strip its frame names (RowsCodec.decode_frame)", async () => {
    const st = await openRegsStore(seed().loader);
    const SPLIT = [["keep", 150], ["closed", 30], ["keep", 185]], NONE = [["none", 365]];
    const got = await st.rows(2, 5);
    expect(got).toEqual({ spp: ["RB", "CT"],
      fish: { RB: { hatchery: { status: "keep", win: 0 }, wild: null, lead: "hatchery" }, CT: { hatchery: null, wild: { status: "release", win: 1 }, lead: "wild" } },
      // row 3 twice, with two strips: the stored row has no year, the frame's fifth slot names it (rows 30)
      rows: [{ kind: "keep", pool: 0, year: SPLIT }, { kind: "closed", pool: null, year: NONE }, { kind: "keep", pool: 0, year: NONE }],
      steelhead_line: "known_with_rules", page_possession: PAGE_POSSESSION });
    expect((await st.rows(2, 6)).page_possession).toBeNull();      // (T810 S, F0) the sixth slot as stored: null or the row
    expect(got.rows.map((r) => Object.keys(r))).toEqual([["kind", "pool", "year"], ["kind", "pool", "year"], ["kind", "pool", "year"]]);
    expect(got.rows[1]!.year).toBe(got.rows[2]!.year);              // one strip, one value: identical strips share
  });

  it("rows: a frame naming a strip the store does not hold, or one strip short, is damaged", async () => {
    const st = await openRegsStore(seed({ badStrip: true }).loader);
    await expect(st.rows(2, 9)).rejects.toThrow(
      new RegsStoreError("damaged", "regs store: rows frame 9 names strip 2, which is not in rows.strips (2)"));
    await expect(st.rows(2, 10)).rejects.toThrow(new RegsStoreError("damaged", "regs store: rows frame 10 has 2 rows and 1 strips"));
    // rows 33 (T161): a fish held as [h, w] — no stored leading origin — is damaged, never re-picked here
    await expect(st.rows(2, 11)).rejects.toThrow(
      new RegsStoreError("damaged", "regs store: rows frame 11 holds RB as [7,null], not [h, w, lead]"));
    // rows 34 (T810 S, F0): a frame with no sixth slot (a rows 33 frame) is damaged, never read as "no possession row"
    await expect(st.rows(2, 12)).rejects.toThrow(
      new RegsStoreError("damaged", "regs store: rows frame 12 has no page_possession slot (rows 34, F0)"));
  });

  it("licence: holds, the document's answers in order, under_16 only when the frame has it", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.licence(2, 5)).toEqual({ holds: { holds: ["basic"] }, profiles: [{ need: "a" }, { need: "b" }, { need: "a" }],
      under_16: [{ residency: "resident" }] });
    expect(await st.licence(2, 6)).toEqual({ holds: { holds: ["basic"] }, profiles: [{ need: "a" }, { need: "b" }, { need: "a" }] });
  });

  it("(T789 G8) licence: the 4th index is the part's alien_closures (licence_alien), in order; a store without the table reads as before", async () => {
    const st = await openRegsStore(seed({ alien: true }).loader);
    expect(await st.licence(2, 7)).toEqual({ holds: { holds: ["basic"] }, profiles: [{ need: "a" }, { need: "b" }, { need: "a" }],
      under_16: [{ residency: "resident" }],
      alien_closures: [{ rule: 41, says: "Closed to aliens on weekends" }, { rule: 7, says: "Closed to aliens Aug" }] });
    // a frame without the 4th index, in a store that holds the table: no alien_closures key at all
    expect(await st.licence(2, 5)).not.toHaveProperty("alien_closures");
    // a release cut before the table (the live r-46e4355a7277): its frames carry 3 indexes, read as before, no error
    const old = await openRegsStore(seed().loader);
    expect(await old.licence(2, 5)).toEqual({ holds: { holds: ["basic"] }, profiles: [{ need: "a" }, { need: "b" }, { need: "a" }],
      under_16: [{ residency: "resident" }] });
  });

  it("gear and display ARE the frame (FrameCodec); frames() reads one cell's five", async () => {
    const st = await openRegsStore(seed().loader);
    const f = await st.frames(2, await st.cell(2, 1));
    expect(f.gear).toEqual({ summary: "g", counts: {} });
    expect(f.display).toEqual({ status: "tidal", tidal: true, note: "n", see: "s", licence: null });
    expect(f.rows.spp).toEqual([]);
    expect(f.licence).toEqual({ holds: { holds: ["basic"] }, profiles: [{ need: "a" }, { need: "b" }, { need: "a" }] });
  });

  it("concurrent asks share one read, and a key's cells out of sequence are damaged", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    await st.region(2);
    asked.length = 0;
    await Promise.all([st.rows(2, 5), st.rows(2, 5), st.rows(2, 5)]);
    expect(asked.filter((a) => a === "regs-2: rows_frame")).toEqual(["regs-2: rows_frame"]);
    expect(asked.filter((a) => a === "regs-2: rows_row")).toEqual(["regs-2: rows_row"]);   // ids 3, 4 in one read (T286)
    const bad = await openRegsStore(seed({ badCells: true }).loader);
    await expect(bad.cells(2)).rejects.toThrow(new RegsStoreError("damaged", "regs store: akey 2's cells are out of sequence"));
  });

  it("(T286, 0.8.0) a ladder's verdicts, common and rows, are ONE read; a fish's hatchery and wild decided rows are ONE read", async () => {
    // an `await` on the common verdict (or on the hatchery row) before asking the rest held them into a second batch:
    // one more native round trip on every tap (the live Cultus Lake page took 31 calls against its budget of 30)
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    await Promise.all([st.region(2), st.statics()]);
    asked.length = 0;
    await st.ladder(2, 5);
    expect(asked).toEqual(["regs-2: ladder_frame", "regs-2: ladder_verdict"]);
    asked.length = 0;
    expect((await st.rows(2, 13)).fish).toEqual({ RB: { hatchery: { status: "keep", win: 0 }, wild: { status: "release", win: 1 }, lead: "hatchery" } });
    expect(asked.filter((a) => a.startsWith("regs-"))).toEqual(["regs-2: rows_frame", "regs-2: rows_decided"]);
  });
});

describe("(T1940) lawNotes: the classes that are the law's word (cw-through law_note, section_law)", () => {
  it("each section's note, one object shared; none for a release without the file or cut before the tables", async () => {
    const notes = await (await openRegsStore(seed({ cw: "law" }).loader)).lawNotes();
    expect([...notes]).toEqual([[20, { unitName: "Thompson River", through: [] }],
      [4097, { unitName: "Stellako River", through: [["gnis:1", "Endako River"]] }], [4098, { unitName: "Stellako River", through: [["gnis:1", "Endako River"]] }]]);
    expect(notes.get(4097)).toBe(notes.get(4098));
    for (const o of [{}, { cw: "old" }] as const) expect((await (await openRegsStore(seed(o).loader)).lawNotes()).size).toBe(0);
  });
  it("a section that names no note is a damaged release, said", async () => {
    await expect((await openRegsStore(seed({ cw: "gap" }).loader)).lawNotes()).rejects.toThrow("cw-through section 20 names no law note 9");
  });
});

describe("regs-sid: section handles", () => {
  it("akey is little-endian u16 at 2·slot of block h >> 12; place byte − 1; absent block → 0 / null", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.sectionAkey(4097)).toBe(2);
    expect(await st.sectionAkey(4096 + 4095)).toBe(256);          // the high byte: bytes [.., 1] at offset 8190
    expect(await st.sectionPlace(4097)).toBe(0);
    expect(await st.sectionAkey(4096)).toBe(0);                   // slot 0 holds no key
    expect(await st.sectionPlace(4096)).toBeNull();
    expect(await st.sectionAkey(2_000_000_000)).toBe(0);
    expect(await st.sectionPlace(2_000_000_000)).toBeNull();
  });

  it("(T672 1b) sectionTidal: the section_tidal byte of block h >> 12 is 1; absent block → false; a release cut before the table → null", async () => {
    const st = await openRegsStore(seed().loader);
    expect([await st.sectionTidal(4100), await st.sectionTidal(4097), await st.sectionTidal(2_000_000_000)]).toEqual([true, false, false]);
    expect(await st.sectionAkey(4100)).toBe(0);                   // key-less: told from outside B.C. only by the flag
    const old = await openRegsStore(seed({ noTidal: true }).loader);
    expect([await old.sectionTidal(4100), await old.sectionTidal(4097)]).toEqual([null, null]);
  });

  it("unnamedName: the place's name for the key's kind; null outside B.C.", async () => {
    const st = await openRegsStore(seed().loader);
    expect(await st.unnamedName(4097)).toBe("Unnamed stream · Region 2");
    expect(await st.place(0)).toEqual({ place: 0, regions: ["2"], label: "Region 2",
      names: { stream: "Unnamed stream · Region 2", lake: "Unnamed lake · Region 2" } });
    expect(await st.unnamedName(4096)).toBeNull();
  });

  it("close() drops every cache: the next read asks again", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    await st.item(3);
    st.close();
    asked.length = 0;
    await st.item(3);
    expect(asked).toEqual(["water: item", "water: str"]);   // (T286) its two strings in one read
  });

  it("(T286) asks made together are one read per file; a key the file lacks rejects its own asker only", async () => {
    const { loader, asked } = seed();
    const st = await openRegsStore(loader);
    await st.item(3);
    st.close();
    asked.length = 0;
    const [a, b, gone] = await Promise.allSettled([st.str(0), st.str(1), st.str(999_999)]);
    expect(asked).toEqual(["water: str"]);
    expect([a.status, b.status]).toEqual(["fulfilled", "fulfilled"]);
    expect(gone.status === "rejected" && gone.reason).toEqual(new RegsStoreError("damaged", "regs store: no str 999999"));
    // the failed key is not cached: asked again, it is read again
    asked.length = 0;
    await expect(st.str(999_999)).rejects.toThrow(RegsStoreError);
    expect(asked).toEqual(["water: str"]);
  });
});
