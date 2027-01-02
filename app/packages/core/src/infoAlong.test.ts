/**
 * (T1332 stage C) "Along the river": the looks page's Cowichan River (0.10.0 water facts: an OSM falls, a fishway, a
 * falls, the lake's weir and the lake), numbered from the mouth, every string whole (AGENTS 33). The stem is a literal.
 */
import { describe, expect, it } from "vitest";
import { alongTheRiver, plainCase } from "./infoAlong";
import { mainStem } from "./infoReach";
import type { WaterFactsOf } from "./waterFacts";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });

const LAKE_ORD = 4242;
const COWICHAN = facts({
  stream: { size_word: "river", order: 6, length: 49.9, drainage: null, mouth_elev: 1, source_rise: 163, aug_temp_mouth: 20.3,
            aug_temp_warmest: 0 },
  falls: [{ km: 34.2, name: "Skutz Falls", height_m: 5 }],
  falls_osm: [{ km: 29.8, name: "Marie Canyon Falls", height_m: 20 }],
  fishways: [{ km: 34.1, name: "Skutz Falls fishway 1" }],
  dams: [{ km: 49.9, name: "Cowichan Lake Weir", height_m: 4 }],
  stream_lakes: [{ km: 49.9, lake: LAKE_ORD }],
});
const STEM = mainStem([{ sid: 1, blk: 5, from: 0, to: 30000, length: 30000 }, { sid: 2, blk: 5, from: 30000, to: 49900, length: 19900 }]);

describe("along the river", () => {
  // the Similkameen (r42-along-2): its falls stood at km 148.3 and its upper part began at km 199.4
  it("(T1869) a river whose mouth is outside B.C.: the km said count from the real mouth, the numbers stand where they stood", () => {
    const f = facts({ falls: [{ km: 148.3, name: "Similkameen Falls", height_m: null }] });
    const stem = mainStem([{ sid: 7, blk: 5, from: 44_800, to: 243_000, length: 198_200 }]);
    const [here, out] = [undefined, 44.8].map((km) => alongTheRiver(f, { lakeName: () => null, stem, units: "metric", ...(km ? { outsideKm: km } : {}) })!.rows[0]!);
    expect([here!.kmText, out!.kmText, out!.label]).toEqual(["148.3", "193.1", "1. 193.1 km from the mouth: Similkameen Falls."]);
    expect(out!.at).toEqual(here!.at);
  });

  it("mouth first, numbered: the name, what it is and how high in plain words (a name that says it is not told again), the km on the right; the caption with the OSM credit", () => {
    const a = alongTheRiver(COWICHAN, { lakeName: (o) => (o === LAKE_ORD ? "Cowichan Lake" : null), stem: STEM, units: "metric" })!;
    expect(a.title).toBe("Along the river");
    expect(a.summary).toBe("2 falls · 1 dam · 1 fishway · 1 lake");
    expect(a.rows.map((r) => [r.n, r.kmText, r.words, r.sub, r.osm])).toEqual([
      [1, "29.8", "Marie Canyon Falls †", "20 m high", true],
      [2, "34.1", "Skutz Falls fishway 1", null, false],
      [3, "34.2", "Skutz Falls", "5 m high", false],
      [4, "49.9", "Cowichan Lake Weir", "dam, 4 m high", false],
      [5, "49.9", "Cowichan Lake", "the river flows through the lake", false],
    ]);
    expect([a.kmHead, a.caption]).toEqual(["km from the mouth", "Some fishways may be missing from this list. † © OpenStreetMap contributors."]);
    expect(a.rows.map((r) => r.label)).toEqual([
      "1. 29.8 km from the mouth: Marie Canyon Falls, 20 m high.",
      "2. 34.1 km from the mouth: Skutz Falls fishway 1.",
      "3. 34.2 km from the mouth: Skutz Falls, 5 m high.",
      "4. 49.9 km from the mouth: Cowichan Lake Weir, dam, 4 m high.",
      "5. 49.9 km from the mouth: Cowichan Lake, the river flows through the lake.",
    ]);
    expect(a.rows[4]!.lake).toBe(LAKE_ORD);
  });

  it("(T2016) Imperial: each height in feet too, in the list and read aloud", () => {
    const a = alongTheRiver(COWICHAN, { lakeName: () => "Cowichan Lake", stem: STEM, units: "imperial" })!;
    expect(a.rows.map((r) => r.sub)).toEqual(["20 m · 66 ft high", null, "5 m · 16 ft high", "dam, 4 m · 13 ft high", "the river flows through the lake"]);
    expect(a.rows[3]!.label).toBe("4. 49.9 km from the mouth: Cowichan Lake Weir, dam, 4 m · 13 ft high.");
  });

  it("each number's place on the stem (the map's mark); no stem: the numbers are in the list only", () => {
    const a = alongTheRiver(COWICHAN, { lakeName: () => "Cowichan Lake", stem: STEM, units: "metric" })!;
    expect(a.rows.map((r) => r.at)).toEqual([
      { sid: 1, f: 29800 / 30000 }, { sid: 2, f: 4100 / 19900 }, { sid: 2, f: 4200 / 19900 }, { sid: 2, f: 1 }, { sid: 2, f: 1 }]);
    expect(alongTheRiver(COWICHAN, { lakeName: () => null, stem: null, units: "metric" })!.rows.map((r) => r.at)).toEqual([null, null, null, null, null]);
  });

  it("unnamed marks, no OSM row (no credit), a lake core cannot name; nothing listed: null", () => {
    const a = alongTheRiver(facts({ stream: null, falls: [{ km: 2.1, name: null, height_m: 12 }], dams: [{ km: 0.4, name: null, height_m: null }],
                                    fishways: [{ km: 0.4, name: null }], stream_lakes: [{ km: 5, lake: 9 }] }),
                            { lakeName: () => null, stem: null, units: "metric" })!;
    expect(a.title).toBe("Along the stream");
    expect(a.summary).toBe("1 falls · 1 dam · 1 fishway · 1 lake");
    expect(a.rows.map((r) => [r.kmText, r.words, r.sub])).toEqual([
      ["0.4", "Dam", null], ["0.4", "Fishway", null], ["2.1", "Falls", "12 m high"], ["5", "A lake", "the stream flows through the lake"]]);
    expect(a.caption).toBe("Some fishways may be missing from this list.");
    expect(alongTheRiver(facts({}), { lakeName: () => null, stem: null, units: "metric" })).toBeNull();
    expect(alongTheRiver(null, { lakeName: () => null, stem: null, units: "metric" })).toBeNull();
  });

  // MUTATION: drop the stem's end from the rule -> the Kettle loses lakes that are on it; drop the length -> a dam at km 60 of a 50 km river
  it("(T2212) a place past the river's own length is left out, but not one the drawn river reaches", () => {
    const f = facts({ stream: { ...COWICHAN.stream!, length: 20 }, dams: [{ km: 12, name: "Near Dam", height_m: null }, { km: 20.4, name: "Top Dam", height_m: null }, { km: 45, name: "Far Dam", height_m: null }, { km: 60, name: "Past Dam", height_m: null }] });
    const names = (stem: typeof STEM | null) => alongTheRiver(f, { lakeName: () => null, stem, units: "metric" })!.rows.map((r) => r.words);
    expect([names(null), names(STEM)]).toEqual([["Near Dam", "Top Dam"], ["Near Dam", "Top Dam", "Far Dam"]]);
  });
  it("(T2212) a dam named in capitals is written as a name; a name already written so is kept", () => {
    expect(["KENNEY DAM", "W.A.C. BENNETT DAM", "O'KEEFE DAM", "MCLEESE LAKE DAM", "Old Dam", "Lois Lake IPP"].map(plainCase)).toEqual(["Kenney Dam", "W.A.C. Bennett Dam", "O'Keefe Dam", "McLeese Lake Dam", "Old Dam", "Lois Lake IPP"]);
  });

  it("a name that says what it is is not told again; a name that does not, is (plain English, owner 2026-11-30)", () => {
    const a = alongTheRiver(facts({ falls: [{ km: 15.7, name: "Englishman River Lower Falls", height_m: null }, { km: 20, name: "The Chute", height_m: 3 }],
                                    dams: [{ km: 30, name: "Old Dam", height_m: null }] }), { lakeName: () => null, stem: null, units: "metric" })!;
    expect(a.rows.map((r) => [r.words, r.sub])).toEqual([
      ["Englishman River Lower Falls", null], ["The Chute", "falls, 3 m high"], ["Old Dam", null]]);
  });
});
