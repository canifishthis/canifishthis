/**
 * (T1332 stage C) "Along the river": the looks page's Cowichan River (0.10.0 water facts: an OSM falls, a fishway, a
 * falls, the lake's weir and the lake), numbered from the mouth, every string whole (AGENTS 33). The stem is a literal.
 */
import { describe, expect, it } from "vitest";
import { alongTheRiver } from "./infoAlong";
import { mainStem } from "./infoReach";
import type { WaterFactsOf } from "./waterFacts";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], ...over });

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
  it("mouth first, numbered, each with its km, words and sub line; the caption with the OSM credit", () => {
    const a = alongTheRiver(COWICHAN, { lakeName: (o) => (o === LAKE_ORD ? "Cowichan Lake" : null), stem: STEM })!;
    expect(a.title).toBe("Along the river");
    expect(a.summary).toBe("2 falls · 1 dam · 1 fishway · 1 lake");
    expect(a.rows.map((r) => [r.n, r.kmWords, r.words, r.sub, r.osm])).toEqual([
      [1, "29.8 km", "Marie Canyon Falls †", "20 m high", true],
      [2, "34.1 km", "Fishway: Skutz Falls fishway 1", null, false],
      [3, "34.2 km", "Skutz Falls", "5 m high", false],
      [4, "49.9 km", "Dam: Cowichan Lake Weir", "4 m high", false],
      [5, "49.9 km", "Runs through Cowichan Lake", null, false],
    ]);
    expect(a.caption).toBe("Distance from the mouth along the main stem. Fishways: not a complete list. † © OpenStreetMap contributors.");
    expect(a.rows.map((r) => r.label)).toEqual([
      "1. 29.8 km from the mouth: Marie Canyon Falls, 20 m high.",
      "2. 34.1 km from the mouth: Fishway: Skutz Falls fishway 1.",
      "3. 34.2 km from the mouth: Skutz Falls, 5 m high.",
      "4. 49.9 km from the mouth: Dam: Cowichan Lake Weir, 4 m high.",
      "5. 49.9 km from the mouth: Runs through Cowichan Lake.",
    ]);
    expect(a.rows[4]!.lake).toBe(LAKE_ORD);
  });

  it("each number's place on the stem (the map's mark); no stem: the numbers are in the list only", () => {
    const a = alongTheRiver(COWICHAN, { lakeName: () => "Cowichan Lake", stem: STEM })!;
    expect(a.rows.map((r) => r.at)).toEqual([
      { sid: 1, f: 29800 / 30000 }, { sid: 2, f: 4100 / 19900 }, { sid: 2, f: 4200 / 19900 }, { sid: 2, f: 1 }, { sid: 2, f: 1 }]);
    expect(alongTheRiver(COWICHAN, { lakeName: () => null, stem: null })!.rows.map((r) => r.at)).toEqual([null, null, null, null, null]);
  });

  it("unnamed marks, no OSM row (no credit), a lake core cannot name; nothing listed: null", () => {
    const a = alongTheRiver(facts({ stream: null, falls: [{ km: 2.1, name: null, height_m: 12 }], dams: [{ km: 0.4, name: null, height_m: null }],
                                    fishways: [{ km: 0.4, name: null }], stream_lakes: [{ km: 5, lake: 9 }] }),
                            { lakeName: () => null, stem: null })!;
    expect(a.title).toBe("Along the stream");
    expect(a.summary).toBe("1 falls · 1 dam · 1 fishway · 1 lake");
    expect(a.rows.map((r) => [r.kmWords, r.words, r.sub])).toEqual([
      ["0.4 km", "Dam", null], ["0.4 km", "Fishway", null], ["2.1 km", "Falls", "12 m high"], ["5 km", "Runs through a lake", null]]);
    expect(a.caption).toBe("Distance from the mouth along the main stem. Fishways: not a complete list.");
    expect(alongTheRiver(facts({}), { lakeName: () => null, stem: null })).toBeNull();
    expect(alongTheRiver(null, { lakeName: () => null, stem: null })).toBeNull();
  });

  it("a named falls with no height says it is a falls", () => {
    const a = alongTheRiver(facts({ falls: [{ km: 15.7, name: "Englishman River Lower Falls", height_m: null }] }),
                            { lakeName: () => null, stem: null })!;
    expect(a.rows.map((r) => [r.words, r.sub])).toEqual([["Englishman River Lower Falls", "falls"]]);
  });
});
