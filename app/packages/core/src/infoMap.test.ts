/**
 * (T1332 stage C, M2) The Info card's maps as data: the pinned lake map's rule, the access key, and the stream map card
 * (Englishman River: salmon to 16.1 km, steelhead to 33.6 km, its falls numbered on the stem). Whole strings (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { INFO_MAP_WORDS, STREAM_MARK_CLUSTER_PROPERTIES, streamMarkRange, accessClusterLetters, accessKey, accessMarkLetter, accessNeedsOsmCredit, lakeGetsPinnedMap, streamMapView } from "./infoMap";
import { mainStem } from "./infoReach";
import type { AccessPoint } from "./infoAccess";
import type { WaterFactsOf } from "./waterFacts";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], ...over });

const LAUNCH: AccessPoint = { kind: "launch", lon: -125.587, lat: 50.0798, name: "Apple Point", source: "rec", camp_sites: 7 };
const CAMP: AccessPoint = { kind: "camp", lon: -125.589, lat: 50.0763, name: "Brewster Camp", source: "rec", camp_sites: 6 };
const OSM_DOCK: AccessPoint = { kind: "dock", lon: -125.58, lat: 50.09, name: null, source: "osm", camp_sites: null };

describe("the pinned lake map (M2)", () => {
  it("a charted lake keeps it; an uncharted lake has it only with access points; no positions in the release: as before", () => {
    expect(lakeGetsPinnedMap({ charted: true, access: null })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: true, access: [] })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: false, access: [LAUNCH] })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: false, access: [] })).toBe(false);
    expect(lakeGetsPinnedMap({ charted: false, access: null })).toBe(false);
  });

  it("the access key names each kind shown with its letter, in the kinds' order; an OSM point asks for the OSM credit", () => {
    expect(accessKey([CAMP, LAUNCH, LAUNCH])).toEqual([
      { kind: "launch", letter: "B", words: "boat launch" },
      { kind: "camp", letter: "C", words: "campground" },
    ]);
    expect(accessKey(null)).toEqual([]);
    expect(accessNeedsOsmCredit([LAUNCH, CAMP])).toBe(false);
    expect(accessNeedsOsmCredit([LAUNCH, OSM_DOCK])).toBe(true);
    expect(accessNeedsOsmCredit(null)).toBe(false);
  });

  it("the letters as map expressions: a mark's by its kind, a cluster's by its sums", () => {
    expect(accessMarkLetter()).toEqual(["match", ["get", "kind"], "launch", "B", "dock", "D", "marina", "M", "camp", "C", ""]);
    expect(accessClusterLetters()[0]).toBe("concat");
    expect(accessClusterLetters()).toHaveLength(5);
  });
});

/** Englishman River's main stem on 0.10.0 (its six on-stem sections, measured from the mouth), as the release reads it. */
const ENGLISHMAN_STEM = mainStem([
  { sid: 56957, blk: 354153615, from: 0, to: 1334, length: 1334 },
  { sid: 56958, blk: 354153615, from: 1334, to: 4306, length: 2972 },
  { sid: 56959, blk: 354153615, from: 4306, to: 15599, length: 11293 },
  { sid: 56960, blk: 354153615, from: 15599, to: 15699, length: 100 },
  { sid: 56961, blk: 354153615, from: 15699, to: 39231, length: 23532 },
  { sid: 56962, blk: 354153615, from: 39377, to: 39895, length: 518 },
  { sid: 349, blk: 354150000, from: 0, to: 5000, length: 5000 },
]);
const ENGLISHMAN = facts({
  stream: { size_word: "river", order: 5, length: 39.9, drainage: null, mouth_elev: 1, source_rise: 600, aug_temp_mouth: null,
            aug_temp_warmest: null },
  reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: false },
  falls: [{ km: 15.7, name: "Englishman River Falls", height_m: null }, { km: 16.1, name: null, height_m: 9 }],
});

describe("the stream's map card (M2 + R3)", () => {
  it("Englishman River: the reach drawn dark to 16.1 km and light to 33.6 km, the falls numbered and placed, words and key", () => {
    const v = streamMapView(ENGLISHMAN, { stem: ENGLISHMAN_STEM, lakeName: () => null })!;
    expect(v.map).toBe(true);
    expect(v.noun).toBe("river");
    expect(v.words).toEqual({ lines: ["Salmon can reach the lower 16.1 km.", "Steelhead can reach the lower 33.6 km."], dam: null,
                              note: "Reach is modelled from known barriers, not fish counted." });
    expect(v.reach!.dark).toEqual([56957, 56958, 56959, 56960]);
    expect(v.reach!.light).toEqual([]);
    expect(v.reach!.pieces).toEqual([
      { sid: 56961, shade: "dark", from: 0, to: expect.closeTo((16100 - 15699) / 23532, 9) },
      { sid: 56961, shade: "light", from: expect.closeTo((16100 - 15699) / 23532, 9), to: expect.closeTo((33600 - 15699) / 23532, 9) },
    ]);
    expect(v.reach!.legend).toEqual([{ shade: "dark", words: "salmon and steelhead" }, { shade: "light", words: "steelhead only" }]);
    expect(v.marks).toEqual([{ n: 1, at: { sid: 56961, f: 0 } },
                            { n: 2, at: { sid: 56961, f: expect.closeTo((16100 - 15699) / 23532, 9) } }]);
    expect(v.along!.rows.map((r) => r.label)).toEqual([
      "1. 15.7 km from the mouth: Englishman River Falls, falls.",
      "2. 16.1 km from the mouth: Falls, 9 m high.",
    ]);
    expect(v.along!.caption).toBe("Distance from the mouth along the main stem. Fishways: not a complete list.");
    expect(v.modelled).toBe("Modelled");
  });

  it("no stem measured: words and list said, nothing placed, so no map", () => {
    const v = streamMapView(ENGLISHMAN, { stem: null, lakeName: () => null })!;
    expect(v.reach).toBeNull();
    expect(v.marks).toEqual([]);
    expect(v.map).toBe(false);
    expect(v.words!.lines).toHaveLength(2);
    expect(v.along!.rows.map((r) => r.at)).toEqual([null, null]);
  });

  it("only a dam on the way, no reach answer: the list alone; nothing at all: no card", () => {
    const dam = streamMapView(facts({ dams: [{ km: 3, name: null, height_m: null }] }), { stem: null, lakeName: () => null })!;
    expect(dam.words).toBeNull();
    expect(dam.along!.rows.map((r) => r.words)).toEqual(["Dam"]);
    expect(dam.map).toBe(false);
    expect(streamMapView(facts({}), { stem: ENGLISHMAN_STEM, lakeName: () => null })).toBeNull();
    expect(streamMapView(null, { stem: ENGLISHMAN_STEM, lakeName: () => null })).toBeNull();
  });
});

describe("the map cards' words", () => {
  it("whole strings", () => {
    expect(INFO_MAP_WORDS.open).toBe("Open on the Info map");
    expect(INFO_MAP_WORDS.openHint("river")).toBe("The whole river on the big map, with its fish runs");
    expect(INFO_MAP_WORDS.streamMap("creek")).toBe("Map of this creek: how far sea-run fish get up, and what is along it");
  });
});

describe("the stream's numbers, clustered", () => {
  it("a cluster keeps its lowest and highest number; its badge says the run", () => {
    expect(STREAM_MARK_CLUSTER_PROPERTIES).toEqual({ lo: ["min", ["get", "n"]], hi: ["max", ["get", "n"]] });
    expect(streamMarkRange(2, 3)).toBe("2\u20133");
    expect(streamMarkRange(5, 5)).toBe("5");
  });
});

describe("(T1332, owner) an Info card's map is held to its water", () => {
  it("the box shaped to the card at its widest, then half its span again each side; it always holds the water", async () => {
    const { infoMapLock } = await import("./infoMap");
    // a long, narrow lake (north-south) in a 168 px card: widened east-west until its shape is 800 x 168, then padded
    const lake = [-121.95, 49.45, -121.90, 49.60] as const;
    const [w, s, e, n] = infoMapLock(lake, 168);
    expect([w < lake[0], s < lake[1], e > lake[2], n > lake[3]]).toEqual([true, true, true, true]);
    const my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180 / Math.PI;
    expect((e - w) / (my(n) - my(s))).toBeCloseTo(800 / 168, 6);
    // the padded span is twice the shaped one: the lake's height, doubled, in Mercator
    expect(my(n) - my(s)).toBeCloseTo(2 * (my(49.60) - my(49.45)), 6);
    // a long east-west river in a 220 px card: heightened instead, padded the same way
    const river = [-124.6, 49.2, -124.26, 49.33] as const;
    const [rw, rs, re, rn] = infoMapLock(river, 220);
    expect((re - rw) / (my(rn) - my(rs))).toBeCloseTo(800 / 220, 6);
    expect([rw < river[0], rs < river[1], re > river[2], rn > river[3]]).toEqual([true, true, true, true]);
  });
});
