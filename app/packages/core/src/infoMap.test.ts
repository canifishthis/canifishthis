/**
 * (T1332 stage C, M2) The Info card's maps as data: the pinned lake map's rule, the access key, and the stream map card
 * (Englishman River: salmon up to 16.1 km, steelhead up to 33.6 km, its falls numbered on the stem). Whole strings (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { boxWithMarks, factsKeyHeight, factsMapFrame, factsMapMost, factsMapOver, INFO_MAP_WIDEST, infoMapLock, infoMapLockAt, INFO_MAP_WORDS, STREAM_MARK_CLUSTER_PROPERTIES, streamMarkRange, accessClusterImage, accessKey, accessKeyLabel, accessMarkImage, accessPrivateIcons, accessNeedsOsmCredit, accessPrivateKey, ACCESS_PRIVATE_CLUSTER, lakeAccessMapLabel, ACCESS_PRIVATE_MARK, lakeGetsPinnedMap, lakeKeyMarks, streamKeyMarks, streamMapView } from "./infoMap";
import { fitCamera } from "./ladder";
import { mainStem } from "./infoReach";
import type { AccessPoint } from "./infoAccess";
import type { WaterFactsOf } from "./waterFacts";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });

const LAUNCH: AccessPoint = { kind: "launch", lon: -125.587, lat: 50.0798, name: "Apple Point", source: "rec", camp_sites: 7, possibly_private: null };
const CAMP: AccessPoint = { kind: "camp", lon: -125.589, lat: 50.0763, name: "Brewster Camp", source: "rec", camp_sites: 6, possibly_private: null };
const OSM_DOCK: AccessPoint = { kind: "dock", lon: -125.58, lat: 50.09, name: null, source: "osm", camp_sites: null, possibly_private: null };

describe("the pinned lake map (M2)", () => {
  it("a charted lake keeps it; an uncharted lake has it only with access points; no positions in the release: as before", () => {
    expect(lakeGetsPinnedMap({ charted: true, access: null })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: true, access: [] })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: false, access: [LAUNCH] })).toBe(true);
    expect(lakeGetsPinnedMap({ charted: false, access: [] })).toBe(false);
    expect(lakeGetsPinnedMap({ charted: false, access: null })).toBe(false);
  });

  it("the access key names each kind shown with its icon, in the kinds' order; an OSM point asks for the OSM credit", () => {
    expect(accessKey([CAMP, LAUNCH, LAUNCH])).toEqual([
      { kind: "launch", icon: "sail", words: "boat launch" },
      { kind: "camp", icon: "camp", words: "campground" },
    ]);
    expect(accessKey(null)).toEqual([]);
    expect(accessNeedsOsmCredit([LAUNCH, CAMP])).toBe(false);
    expect(accessNeedsOsmCredit([LAUNCH, OSM_DOCK])).toBe(true);
    expect(accessNeedsOsmCredit(null)).toBe(false);
  });

  it("the image names as map expressions: a mark's by its kind, a cluster's by its sums (dock and marina share the anchor)", () => {
    expect(accessMarkImage()).toEqual(["concat", "access-", ["match", ["get", "kind"], "launch", "s", "dock", "a", "marina", "a", "camp", "c", ""],
      ["case", ["to-boolean", ["get", "private"]], "-p", ""], ""]);
    expect(accessMarkImage(".dark")[4]).toBe(".dark");
    // (T1354) a cluster of possibly private marks only wears THEIR icons, brown; any other, its public kinds' icons
    const cluster = accessClusterImage() as unknown[];
    expect(cluster.slice(0, 2)).toEqual(["concat", "access-"]);
    expect(cluster).toHaveLength(7);
    expect(cluster[2]).toEqual(["case", ["==", ["coalesce", ["get", "private"], 0], ["get", "point_count"]],
      ["case", [">", ["+", ["coalesce", ["get", "launches_private"], 0]], 0], "s", ""],
      ["case", [">", ["+", ["coalesce", ["get", "launches"], 0]], 0], "s", ""]]);
    expect(cluster[3]).toEqual(["case", ["==", ["coalesce", ["get", "private"], 0], ["get", "point_count"]],
      ["case", [">", ["+", ["coalesce", ["get", "docks_private"], 0], ["coalesce", ["get", "marinas_private"], 0]], 0], "a", ""],
      ["case", [">", ["+", ["coalesce", ["get", "docks"], 0], ["coalesce", ["get", "marinas"], 0]], 0], "a", ""]]);
    expect(cluster[5]).toEqual(["case", ["==", ["coalesce", ["get", "private"], 0], ["get", "point_count"]], "-p", ""]);
    expect([ACCESS_PRIVATE_MARK, ACCESS_PRIVATE_CLUSTER]).toEqual([["to-boolean", ["get", "private"]],
      ["==", ["coalesce", ["get", "private"], 0], ["get", "point_count"]]]);
  });

  it("(T1401) the key's brown line draws the icons of the possibly private marks, in the key's order", () => {
    const PRIVATE: AccessPoint = { ...OSM_DOCK, kind: "launch", possibly_private: true };
    expect(accessPrivateIcons([LAUNCH, PRIVATE, { ...PRIVATE, kind: "marina" }, { ...PRIVATE, kind: "dock" }])).toEqual(["sail", "anchor"]);
    expect(accessPrivateIcons([LAUNCH])).toEqual([]);
    expect(accessPrivateIcons(null)).toEqual([]);
  });

  it("(T1354) the brown mark's key line, and the key's screen-reader line, whole", () => {
    const PRIVATE: AccessPoint = { ...OSM_DOCK, kind: "launch", possibly_private: true };
    expect(accessPrivateKey([LAUNCH, PRIVATE])).toBe("may be private");
    expect(accessPrivateKey([LAUNCH])).toBeNull();
    expect(accessKeyLabel([CAMP, LAUNCH, PRIVATE])).toBe("On the map: boat launch, campground, may be private");
    expect(accessKeyLabel([CAMP])).toBe("On the map: campground");
  });

  it("(T1354 review) the key's ink entries are the PUBLIC marks' kinds; a kind only brown marks show is the brown line's", () => {
    const MARINA: AccessPoint = { ...OSM_DOCK, kind: "marina", name: "Thunderbird Marina", possibly_private: true };
    expect(accessKey([MARINA])).toEqual([]);
    expect(accessKeyLabel([MARINA])).toBe("On the map: may be private");
    expect(accessKey([LAUNCH, MARINA])).toEqual([{ kind: "launch", icon: "sail", words: "boat launch" }]);
    expect(accessKeyLabel([LAUNCH, MARINA])).toBe("On the map: boat launch, may be private");
  });

  it("(T1354 review) the uncharted lake map's label says what is drawn: public, brown, or both", () => {
    const GREY: AccessPoint = { ...OSM_DOCK, possibly_private: true };
    expect(lakeAccessMapLabel([LAUNCH, CAMP])).toBe("Map of this lake: its public launches, docks and campgrounds");
    expect(lakeAccessMapLabel([LAUNCH, GREY]))
      .toBe("Map of this lake: its public launches, docks and campgrounds, and some that may be private");
    expect(lakeAccessMapLabel([GREY])).toBe("Map of this lake: boat launches, docks or marinas that may be private");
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
    const v = streamMapView(ENGLISHMAN, { stem: ENGLISHMAN_STEM, lakeName: () => null, units: "metric" })!;
    expect(v.map).toBe(true);
    expect(v.noun).toBe("river");
    expect(v.words).toEqual({ title: "How far fish can swim up",
                              rows: [{ fish: "Salmon", value: "Up to 16.1 km" }, { fish: "Steelhead", value: "Up to 33.6 km" }], dam: null,
                              note: "The app's fish map comes from known barriers. The fish map is not a count of fish." });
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
      "1. 15.7 km from the mouth: Englishman River Falls.",
      "2. 16.1 km from the mouth: Falls, 9 m high.",
    ]);
    expect(v.along!.caption).toBe("Some fishways may be missing from this list.");
    expect(v.modelled).toBe("Estimate");
  });

  it("no stem measured: words and list said, nothing placed, so no map", () => {
    const v = streamMapView(ENGLISHMAN, { stem: null, lakeName: () => null, units: "metric" })!;
    expect(v.reach).toBeNull();
    expect(v.marks).toEqual([]);
    expect(v.map).toBe(false);
    expect(v.words!.rows).toHaveLength(2);
    expect(v.along!.rows.map((r) => r.at)).toEqual([null, null]);
  });

  it("only a dam on the way, no reach answer: the list alone; nothing at all: no card", () => {
    const dam = streamMapView(facts({ dams: [{ km: 3, name: null, height_m: null }] }), { stem: null, lakeName: () => null, units: "metric" })!;
    expect(dam.words).toBeNull();
    expect(dam.along!.rows.map((r) => r.words)).toEqual(["Dam"]);
    expect(dam.map).toBe(false);
    expect(streamMapView(facts({}), { stem: ENGLISHMAN_STEM, lakeName: () => null, units: "metric" })).toBeNull();
    expect(streamMapView(null, { stem: ENGLISHMAN_STEM, lakeName: () => null, units: "metric" })).toBeNull();
  });
});

describe("the map cards' words", () => {
  it("whole strings", () => {
    expect(INFO_MAP_WORDS.streamMap("creek")).toBe("Map of this creek: how far sea-run fish swim up, and what is along it");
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
  // the view a card shows, fitted as the card fits it, at `width` px: [w, s, e, n]
  const view = (box: readonly [number, number, number, number], fit: { maxZoom: number; width: number; height: number; pad: number },
                width: number) => {
    const c = fitCamera(box, fit.maxZoom, fit.width, fit.height, fit.pad);
    const perPx = 1 / (512 * 2 ** c.zoom), cx = (c.lon + 180) / 360;
    const y = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
    const lat = (v: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180) / Math.PI;
    const cy = y(c.lat);
    return [(cx - (width / 2) * perPx) * 360 - 180, lat(cy + (fit.height / 2) * perPx), (cx + (width / 2) * perPx) * 360 - 180, lat(cy - (fit.height / 2) * perPx)];
  };
  const inside = (v: number[], b: readonly number[]) => v[0]! >= b[0]! && v[1]! >= b[1]! && v[2]! <= b[2]! && v[3]! <= b[3]!;
  const LAKE = { maxZoom: 15, width: 340, height: 168, pad: 24 }, STREAM = { maxZoom: 15, width: 340, height: 220, pad: 28 };
  const waters: [string, readonly [number, number, number, number], typeof LAKE][] = [
    ["a long east-west lake (Francois)", [-126.1, 53.97, -124.95, 54.07], LAKE],
    ["a long north-south lake (Chehalis)", [-121.95, 49.45, -121.90, 49.60], LAKE],
    ["a long east-west river", [-125.0, 49.30, -124.0, 49.36], STREAM],
    ["a pond under the fit's zoom cap", [-122.3, 49.30, -122.2995, 49.3002], LAKE],
  ];
  for (const [what, box, fit] of waters)
    it(`${what}: the fitted view lies inside the lock on a phone and on the widest card; it holds the water`, () => {
      const lock = infoMapLock(box, fit);
      expect([inside(view(box, fit, 340), lock.box), inside(view(box, fit, INFO_MAP_WIDEST), lock.box), inside([...box], lock.box)])
        .toEqual([true, true, true]);
      expect(lock.minZoom).toBeCloseTo(fitCamera(box, fit.maxZoom, fit.width, fit.height, fit.pad).zoom - 1, 9);
    });
});

describe("(T2105) the lock of a map wider than any card", () => {
  // MUTATION: `INFO_MAP_WIDEST` alone -> at 2560 x 1300 Francois Lake loses 10 km at each end, and no zoom out or pan reaches them
  it("holds the whole view it was fitted for, as wide as the monitor", () => {
    const box = [-126.45, 53.9, -125.05, 54.1] as const, cam = fitCamera(box, 15, 2040, 1300, 24), lock = infoMapLockAt(cam, 1300, 2040);
    const half = (1020 / (512 * 2 ** cam.zoom)) * 360;
    expect([lock.box[0] <= cam.lon - half, lock.box[2] >= cam.lon + half]).toEqual([true, true]);
    expect(infoMapLock(box, { maxZoom: 15, width: 2040, height: 1300, pad: 24 })).toEqual(lock);
  });
});

// ---- (T1362) the lake's Facts map: height and frame from the lake's shape --------------------------------------------------
describe("boxWithMarks (T1829)", () => {
  const LAKE = [-120, 49, -119.9, 49.05] as const;
  it("holds the whole lake and each mark of its key, on any side", () => {
    expect(boxWithMarks(LAKE, [{ lon: -119.95, lat: 49.02 }])).toEqual(LAKE);
    expect(boxWithMarks(LAKE, [{ lon: -120.01, lat: 49.06 }, { lon: -119.89, lat: 48.99 }])).toEqual([-120.01, 48.99, -119.89, 49.06]);
  });
  it("is the lake's own box where the release has no marks", () => {
    expect([boxWithMarks(LAKE, null), boxWithMarks(LAKE, [])]).toEqual([LAKE, LAKE]);
  });
});

describe("(T2217) a small phone: the map and its key take 40% of the screen at most", () => {
  const at = (kind: string, possibly_private = false) => ({ kind, possibly_private }) as AccessPoint, PUBLIC = ["launch", "dock", "marina", "camp"].map((k) => at(k));
  const OKANAGAN = lakeKeyMarks([...PUBLIC, at("launch", true), at("dock", true)], false), one = (o: Partial<{ width: number; scale: number }> = {}) => ({ width: 320, edge: 16, scale: 1, ...o });
  it("only on a low screen, and not where the map scrolls away", () => {
    expect([568, 667, 699, 700, 844].map((h) => factsMapMost(h, false))).toEqual([227, 266, 279, null, null]);
    expect([factsMapMost(422, true), factsMapMost(0, false)]).toEqual([null, null]);
    expect([factsMapOver(227, 82), factsMapOver(227, 174), factsMapOver(null, 82)]).toEqual([145, 120, null]);
  });
  it("a lake's entries: every one that stands in its key", () => {
    expect(OKANAGAN.map((m) => `${m.words} ${m.mark}x${m.high}`)).toEqual(["boat launch 24x24", "dock 24x24", "marina 24x24", "campground 24x24", "may be private 59x35"]);
    expect([lakeKeyMarks(null, false), lakeKeyMarks(null, true).map((m) => m.words), streamKeyMarks([]).map((m) => m.words)]).toEqual([[], ["000+ ft"], ["No entry or no fishing"]]);
  });
  // measured in a browser: Okanagan Lake's key is 80 px at 320, 360 and 375 wide, one row 41, closed land's 45
  it("the key's height from its words: no less than it is drawn, more rows with larger text", () => {
    for (const width of [320, 360, 375]) expect(factsKeyHeight(OKANAGAN, one({ width }))).toBe(81);
    expect([factsKeyHeight(lakeKeyMarks(PUBLIC.slice(3), false), one()), factsKeyHeight(streamKeyMarks([]), one()), factsKeyHeight([], one())]).toEqual([42, 46, 0]);
    expect(factsKeyHeight(OKANAGAN, one({ scale: 1.3 }))).toBe(109);
    // MUTATION: count no second line for words wider than the row -> 54
    expect(factsKeyHeight(streamKeyMarks([]), one({ scale: 2 }))).toBe(90);
  });
  // MUTATION: drop `most` -> a map of 330 px on a screen of 568
  it("a map with a most is never higher, and the whole lake is still in its room", () => {
    const box = [-119.9, 49.5, -119.3, 50.35] as const, f = factsMapFrame(box, { width: 320, edge: 16, maxZoom: 15, most: 145 });
    expect(f.height).toBe(145);
    const px = 512 * 2 ** f.camera.zoom, y = (lat: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)) * px;
    expect(y(box[1]) - y(box[3])).toBeLessThanOrEqual(145 - f.room.top - f.room.bottom + 0.5);
    expect(factsMapFrame(box, { width: 320, edge: 16, maxZoom: 15, most: null }).height).toBe(330);
  });
});

describe("factsMapFrame (T1362)", () => {
  // a box `dlon` wide and `dlat` tall at about 49 N: Mercator stretches it by 1 / cos(lat), so a square-looking lake is dlat = dlon * cos(49 N)
  const at = (dlon: number, dlat: number) => [-122, 49, -122 + dlon, 49 + dlat] as const;
  const SQUARE = Math.cos((49 * Math.PI) / 180);
  const o = { width: 360, edge: 16, maxZoom: 15 };

  it("a tall lake gets a tall map: the greatest, 330", () => {
    expect(factsMapFrame(at(0.02, 0.04), o).height).toBe(330);
  });
  it("a long lake gets a short map: the width left inside the edges times its shape, plus the chip's and the credits' room", () => {
    const wide = { ...o, width: 1000 }, h = factsMapFrame(at(0.1, 0.01), wide).height;
    expect(h).toBeGreaterThan(270);
    expect(h).toBeLessThan(280);
  });
  it("a round lake on a narrow map is in between: its width plus the room", () => {
    const h = factsMapFrame(at(0.02, 0.02 * SQUARE), { ...o, width: 160 }).height;
    expect(h).toBe(160 - 32 + 128);
  });
  it("a round lake on a wide phone is held at 330, a thread of a lake at 250", () => {
    expect(factsMapFrame(at(0.02, 0.02 * SQUARE), o).height).toBe(330);
    expect(factsMapFrame(at(0.2, 0.0005), o).height).toBe(250);
  });
  it("(T1817) in a low window every lake's map is the least, 160", () => {
    expect([at(0.02, 0.04), at(0.1, 0.01), at(0.2, 0.0005)].map((b) => factsMapFrame(b, { ...o, low: true }).height)).toEqual([160, 160, 160]);
  });
  it("(T1817) in a low window the water stands beside the name, not between it and the button: closer, and inside the room left", () => {
    const wide = { ...o, width: 844 };
    for (const b of [at(0.5, 1), at(1, 1 * SQUARE), at(2, 0.3)]) {
      const low = factsMapFrame(b, { ...wide, low: true });
      expect(low.room).toEqual({ top: 22, right: 82, bottom: 22, left: 186 });
      const px = 512 * 2 ** low.camera.zoom;
      const tall = (Math.log(Math.tan(Math.PI / 4 + (b[3] * Math.PI) / 360)) - Math.log(Math.tan(Math.PI / 4 + (b[1] * Math.PI) / 360))) / (2 * Math.PI) * px;
      expect([tall <= 116.5, ((b[2] - b[0]) / 360) * px <= 576.5]).toEqual([true, true]);
      // it fills the room one way: 116 px of the 160 for a tall water, where 40 were left
      expect(Math.max(tall / 116, ((b[2] - b[0]) / 360) * px / 576)).toBeCloseTo(1, 2);
    }
  });
  it("(T1817) a low window too narrow for that (a phone at 200% zoom) keeps the room above and below", () => {
    expect(factsMapFrame(at(0.02, 0.04), { ...o, width: 195, low: true }).room).toEqual({ top: 60, right: 16, bottom: 38, left: 16 });
  });
  it("a point or a line (no shape) is taken as round, never NaN", () => {
    expect(factsMapFrame([-122, 49, -122, 49], o).height).toBe(330);
  });
  it("the lake lies inside the room the chip, the credits and the edges leave, at both clamps and between", () => {
    const merc = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
    for (const b of [at(0.02, 0.04), at(0.1, 0.01), at(0.2, 0.0005), at(0.02, 0.02 * SQUARE)]) {
      const f = factsMapFrame(b, o);
      const px = 512 * 2 ** f.camera.zoom;
      const x = (lon: number) => o.width / 2 + (((lon + 180) / 360) - ((f.camera.lon + 180) / 360)) * px;
      const y = (lat: number) => f.height / 2 + (merc(lat) - merc(f.camera.lat)) * px;
      expect(x(b[0])).toBeGreaterThanOrEqual(f.room.left - 0.5);
      expect(x(b[2])).toBeLessThanOrEqual(o.width - f.room.right + 0.5);
      expect(y(b[3])).toBeGreaterThanOrEqual(f.room.top - 0.5);
      expect(y(b[1])).toBeLessThanOrEqual(f.height - f.room.bottom + 0.5);
      expect(f.camera.zoom).toBeLessThanOrEqual(o.maxZoom);
    }
  });
  it("a pond is not blown up past maxZoom", () => {
    expect(factsMapFrame(at(0.0003, 0.0002), o).camera.zoom).toBe(15);
  });
});
