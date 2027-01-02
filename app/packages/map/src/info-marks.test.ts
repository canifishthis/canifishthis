/**
 * (T1332 R3 + M2) The Info card's map marks: the reach line and the numbers cut out of the tiles' own lines (a section
 * split over two tiles, handed in tile order), the access marks' clustered source, and every layer coloured by token.
 */
import { describe, expect, it } from "vitest";
import { mainStem, ACCESS_CLUSTER_PROPERTIES, type AccessPoint } from "@app/core";
import { encodeTile, type FixtureFeature } from "./mvt.fixture";
import { ACCESS_CLUSTER, INFO_ACCESS_SIZE, INFO_NAME_TEXT, INFO_NAMES_FROM, INFO_NUMBER_SCALE, EMPTY_INFO, INFO_ACCESS_SOURCE, INFO_NUMBER_SOURCE, INFO_REACH_SOURCE, accessData, infoData, infoLayers,
         infoSections, type InfoMapProp } from "./info-marks";
import { reachKeyColours, infoMarkColours } from "./info-colours";
import { newTraceCache, project, readSections, type TileSource } from "./trace-geometry";
import { colour } from "./chrome";

type Pt = [number, number];
/** A west → east line at 49° N, x0 .. x1 thousandths of a degree east of -124. */
const run = (x0: number, x1: number): Pt[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => [-124 + (x0 + i) / 1000, 49]);

/** A stem of three sections, 1 km each, mouth first (measures as the release's `lines` say them). */
const STEM = mainStem([
  { sid: 1, blk: 7, from: 0, to: 1000, length: 1000 },
  { sid: 2, blk: 7, from: 1000, to: 2000, length: 1000 },
  { sid: 3, blk: 7, from: 2000, to: 3000, length: 1000 },
])!;
const prop = (over: Partial<InfoMapProp>): InfoMapProp =>
  ({ key: "k", box: [-124.1, 48.9, -123.9, 49.1], stem: STEM, reach: null, marks: [], access: null, ...over });

describe("the reach line and the numbers, from the tiles' lines", () => {
  // section 2 came as two tile pieces in tile order (upstream piece first); section 3 digitised the other way
  const shapes = new Map<number, { lines: Pt[][] }>([
    [1, { lines: [run(0, 10)] }],
    [2, { lines: [run(15, 20), run(10, 15)] }],
    [3, { lines: [run(20, 30).reverse()] }],
  ]);

  it("whole sections drawn whole; the cut one sliced at its fraction, from its downstream end", () => {
    const { reach } = infoData(prop({ reach: { dark: [1], light: [3], pieces: [
      { sid: 2, shade: "dark", from: 0, to: 0.4 }, { sid: 2, shade: "light", from: 0.4, to: 1 }] } }), shapes);
    expect(reach.features.map((f) => f.properties)).toEqual([{ shade: "dark" }, { shade: "light" }, { shade: "dark" }, { shade: "light" }]);
    const geom = (i: number) => (reach.features[i]!.geometry as { coordinates: Pt[][] }).coordinates;
    expect(geom(0)).toEqual([run(0, 10)]);
    // section 3, turned upstream by section 2 below it
    expect(geom(1)).toEqual([run(20, 30)]);
    // the dark piece: section 2's first 40 %, joined across its tile edge
    expect(geom(2)[0]![0]![0]).toBeCloseTo(-124 + 0.010, 9);
    expect(geom(2)[0]!.at(-1)![0]).toBeCloseTo(-124 + 0.014, 9);
    expect(geom(3)[0]![0]![0]).toBeCloseTo(-124 + 0.014, 9);
    expect(geom(3)[0]!.at(-1)![0]).toBeCloseTo(-124 + 0.020, 9);
  });

  it("a number stands at its fraction of its section; one on a section the tiles did not give is not drawn", () => {
    const { numbers } = infoData(prop({ marks: [{ n: 1, at: { sid: 2, f: 0.5 } }, { n: 2, at: { sid: 3, f: 0.1 } },
                                                { n: 3, at: { sid: 9, f: 0.5 } }] }), shapes);
    expect(numbers.features.map((f) => f.properties)).toEqual([{ n: 1, label: "1", name: "" }, { n: 2, label: "2", name: "" }]);
    const at = (i: number) => (numbers.features[i]!.geometry as { coordinates: Pt }).coordinates;
    expect(at(0)[0]).toBeCloseTo(-124 + 0.015, 9);
    expect(at(1)[0]).toBeCloseTo(-124 + 0.021, 9);
  });

  it("nothing to draw: empty collections; the sections asked for are the stem's and the marks'", () => {
    expect(infoData(prop({}), shapes)).toEqual({ reach: EMPTY_INFO, numbers: EMPTY_INFO });
    expect(infoSections(prop({ reach: { dark: [44], light: [], pieces: [] }, marks: [{ n: 1, at: { sid: 45, f: 0 } }] })))
      .toEqual([1, 2, 3, 44, 45]);
  });
});

describe("reading a water's sections inside its box (readSections)", () => {
  const line = (id: number, pts: [number, number][]): FixtureFeature => ({ id, type: 2, parts: [pts] });
  it("a section split over two tiles comes back as both pieces; the next read takes nothing", async () => {
    const calls: string[] = [];
    const tiles: Record<string, Record<string, FixtureFeature[]>> = {
      "12/660/1404": { stream: [line(5, [[3000, 2048], [4096, 2048]])] },
      "12/661/1404": { stream: [line(5, [[0, 2048], [1000, 2048]]), line(6, [[1000, 2048], [3000, 2048]])] },
    };
    const src: TileSource = { tile: async (z, x, y) => { calls.push(`${z}/${x}/${y}`); return tiles[`${z}/${x}/${y}`] ? encodeTile(tiles[`${z}/${x}/${y}`]!, 4096) : null; } };
    const [w, n] = project(12, 660, 1404, 1, [0.6, 0.4]), [e, s] = project(12, 661, 1404, 1, [0.4, 0.6]);
    const cache = newTraceCache();
    const got = await readSections([5, 6], [w, s, e, n], src, cache, { first: 2, max: 8 });
    expect(got.missing).toEqual([]);
    expect(got.shapes.get(5)!.lines).toHaveLength(2);
    expect(calls).toEqual(["12/660/1404", "12/661/1404"]);
    calls.length = 0;
    await readSections([5, 6], [w, s, e, n], src, cache, { first: 2, max: 8 });
    expect(calls).toEqual([]);
  });
});

describe("the access marks (M2)", () => {
  const POINTS: AccessPoint[] = [
    { kind: "launch", lon: -125.587, lat: 50.0798, name: "Apple Point", source: "rec", camp_sites: 7, possibly_private: null },
    { kind: "camp", lon: -125.589, lat: 50.0763, name: "Brewster Camp", source: "rec", camp_sites: 6, possibly_private: null },
  ];
  it("their source is core's GeoJSON, clustered with core's sums; none draws nothing", () => {
    expect(accessData(POINTS).features).toHaveLength(2);
    expect(accessData(null)).toEqual(EMPTY_INFO);
    expect(accessData([])).toEqual(EMPTY_INFO);
    expect(ACCESS_CLUSTER).toEqual({ cluster: true, clusterRadius: 36, clusterMaxZoom: 16, clusterProperties: ACCESS_CLUSTER_PROPERTIES });
  });
});

describe("the layers, coloured by token in every theme", () => {
  for (const theme of ["light", "dark", "cvd"]) {
    it(`${theme}: the reach shades, the mark ink and paper; text never under 12 px`, () => {
      const L = infoLayers(theme);
      expect(L.reach.map((l) => l.source)).toEqual([INFO_REACH_SOURCE, INFO_REACH_SOURCE, INFO_REACH_SOURCE]);
      expect(L.numbers.every((l) => l.source === INFO_NUMBER_SOURCE)).toBe(true);
      expect(L.access.every((l) => l.source === INFO_ACCESS_SOURCE)).toBe(true);
      expect(L.reach[1]!.paint["line-color"]).toBe(colour(theme, "color.reach.both"));
      expect(L.reach[2]!.paint["line-color"]).toBe(colour(theme, "color.reach.farther"));
      expect(L.reach[2]!.paint["line-dasharray"]).toEqual([1.5, 0.8]);
      expect(L.reach[1]!.paint["line-color"]).not.toBe(L.reach[2]!.paint["line-color"]);
      expect(reachKeyColours(theme)).toEqual({ dark: L.reach[1]!.paint["line-color"], light: L.reach[2]!.paint["line-color"] });
      const { ink, paper } = infoMarkColours(theme);
      expect(ink).toBe(colour(theme, "color.gauge.dot"));
      expect(paper).toBe(colour(theme, "color.outside"));
      // (T1401) the access marks are icons, no circles and no letters: symbol layers whose image names the map's generated images
      expect(L.access.map((l) => [l.id, l.type])).toEqual([["t1332-info-access-dot", "symbol"], ["t1332-info-access-cluster", "symbol"]]);
      for (const l of L.access) expect(l.layout!["icon-image"]).toBeTruthy();
      for (const l of L.numbers) if (l.type === "symbol") for (const size of [l.layout!["text-size"]].flat().filter((v) => typeof v === "number")) expect(size).toBeGreaterThanOrEqual(12);
      // (T2212) "11–20" is written smaller than "1–10", which has room
      expect(L.numbers.find((l) => l.id === "t1332-info-number-cluster-text")!.layout!["text-size"]).toEqual(["case", [">=", ["get", "lo"], 10], 12, 16]);
    });
  }
});

describe("(T1332, owner's C) a tap on a cluster", () => {
  const pt = (lon: number, lat: number) => ({ type: "Point", coordinates: [lon, lat] });
  it("the web's query: the cluster's source from its layer, its id and where it stands; a single mark or no cluster: null", async () => {
    const { clusterTap } = await import("./info-marks");
    expect(clusterTap([{ layer: { id: "t1332-info-access-dot" }, properties: { kind: "launch" }, geometry: pt(-125.4, 50.0) },
                       { layer: { id: "t1332-info-access-cluster" }, properties: { cluster_id: 7, point_count: 4 }, geometry: pt(-125.41, 50.01) }]))
      .toEqual({ source: INFO_ACCESS_SOURCE, clusterId: 7, lon: -125.41, lat: 50.01 });
    expect(clusterTap([{ layer: { id: "t1332-info-number-cluster" }, properties: { cluster_id: 2 }, geometry: pt(-124.3, 49.3) }]))
      .toEqual({ source: INFO_NUMBER_SOURCE, clusterId: 2, lon: -124.3, lat: 49.3 });
    expect(clusterTap([{ layer: { id: "t1332-info-access-dot" }, properties: { kind: "camp" }, geometry: pt(-125.4, 50.0) }])).toBeNull();
    expect(clusterTap([])).toBeNull();
  });
  it("the phone's query names no layer: the source asked is the one said", async () => {
    const { clusterTap } = await import("./info-marks");
    expect(clusterTap([{ properties: { cluster_id: 3 }, geometry: pt(-125, 50) }], INFO_ACCESS_SOURCE))
      .toEqual({ source: INFO_ACCESS_SOURCE, clusterId: 3, lon: -125, lat: 50 });
    // Android's bridge may send the id as a string: read as the number it is; anything else is no cluster
    expect(clusterTap([{ properties: { cluster_id: "12" }, geometry: pt(-125, 50) }], INFO_ACCESS_SOURCE))
      .toEqual({ source: INFO_ACCESS_SOURCE, clusterId: 12, lon: -125, lat: 50 });
    expect(clusterTap([{ properties: { cluster_id: "x1" }, geometry: pt(-125, 50) }], INFO_ACCESS_SOURCE)).toBeNull();
  });
});

describe("(T1536 A tuned, owner 2026-12-11) the Facts small map's marks", () => {
  const L = infoLayers("light");
  const layer = (id: string) => [...L.numbers, ...L.access].find((l) => l.id === id)!;
  it("the river numbers 1.2 times their first size (1.5 was too big)", () => {
    expect(INFO_NUMBER_SCALE).toBe(1.2);
    expect([layer("t1332-info-number-dot").paint["circle-radius"], layer("t1332-info-number-cluster").paint["circle-radius"]]).toEqual([13, 19]);
    expect(layer("t1332-info-number-text").layout!["text-size"]).toBe(16);
  });
  it("(T1744) the lake icons, alone and grouped, grow with the zoom: small on a long lake far out, large on a small lake close in", () => {
    expect(INFO_ACCESS_SIZE).toEqual(["interpolate", ["linear"], ["zoom"], 7, 0.9, 10, 1.1, 13, 1.6]);
    expect([layer("t1332-info-access-dot").layout!["icon-size"], layer("t1332-info-access-cluster").layout!["icon-size"]]).toEqual([INFO_ACCESS_SIZE, INFO_ACCESS_SIZE]);
  });
  it("each number is named beside it from zoom 13, ink on a thick paper halo, never under 12 px", () => {
    const name = layer("t1536-info-number-name");
    expect([name.minzoom, name.layout!["text-field"], name.paint["text-halo-width"]]).toEqual([INFO_NAMES_FROM, ["get", "name"], 2.5]);
    expect(INFO_NAMES_FROM).toBe(13);
    expect(INFO_NAME_TEXT).toBeGreaterThanOrEqual(12);
    expect([name.paint["text-color"], name.paint["text-halo-color"]]).toEqual([colour("light", "color.info.mark"), colour("light", "color.info.mark.text")]);
  });
});
