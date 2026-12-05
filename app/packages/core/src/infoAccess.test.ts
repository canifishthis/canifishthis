/**
 * (T1332 stage C) Access marks → the map's GeoJSON, its cluster sums and the badge words (whole strings, AGENTS 33).
 * The points are literals of the agreed `access_points` shape (lane D builds the table after PR #473).
 */
import { describe, expect, it } from "vitest";
import { ACCESS_CLUSTER_PROPERTIES, accessClusterKinds, accessFeatures, accessLegend, accessMarkWords, infoMapAccess,
         possiblyPrivateLine, type AccessPoint } from "./infoAccess";

const BREWSTER: AccessPoint[] = [
  { kind: "launch", lon: -125.47012, lat: 50.12345, name: "Brewster Lake Rec Site", source: "rec", camp_sites: null, possibly_private: null },
  { kind: "launch", lon: -125.47101, lat: 50.12401, name: null, source: "rec", camp_sites: null, possibly_private: null },
  { kind: "camp", lon: -125.47055, lat: 50.12378, name: "Brewster Lake Rec Site", source: "rec", camp_sites: 40, possibly_private: null },
  { kind: "dock", lon: -125.5, lat: 50.2, name: null, source: "osm", camp_sites: null, possibly_private: null },
];

describe("access marks", () => {
  it("as GeoJSON points: kind, source, and a name and sites only where the data has them", () => {
    const fc = accessFeatures(BREWSTER);
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features.map((f) => [f.geometry.coordinates, f.properties])).toEqual([
      [[-125.47012, 50.12345], { kind: "launch", source: "rec", name: "Brewster Lake Rec Site" }],
      [[-125.47101, 50.12401], { kind: "launch", source: "rec" }],
      [[-125.47055, 50.12378], { kind: "camp", source: "rec", name: "Brewster Lake Rec Site", sites: 40 }],
      [[-125.5, 50.2], { kind: "dock", source: "osm" }],
    ]);
    expect(accessFeatures([]).features).toEqual([]);
  });

  it("the cluster sums are plain MapLibre expressions: per kind a public count, (T1354) a possibly private one, and OSM", () => {
    const PRIV = ["to-boolean", ["get", "private"]];
    expect(ACCESS_CLUSTER_PROPERTIES).toEqual({
      launches: ["+", ["case", ["all", ["==", ["get", "kind"], "launch"], ["!", PRIV]], 1, 0]],
      docks: ["+", ["case", ["all", ["==", ["get", "kind"], "dock"], ["!", PRIV]], 1, 0]],
      marinas: ["+", ["case", ["all", ["==", ["get", "kind"], "marina"], ["!", PRIV]], 1, 0]],
      camps: ["+", ["case", ["all", ["==", ["get", "kind"], "camp"], ["!", PRIV]], 1, 0]],
      launches_private: ["+", ["case", ["all", ["==", ["get", "kind"], "launch"], PRIV], 1, 0]],
      docks_private: ["+", ["case", ["all", ["==", ["get", "kind"], "dock"], PRIV], 1, 0]],
      marinas_private: ["+", ["case", ["all", ["==", ["get", "kind"], "marina"], PRIV], 1, 0]],
      camps_private: ["+", ["case", ["all", ["==", ["get", "kind"], "camp"], PRIV], 1, 0]],
      private: ["+", ["case", PRIV, 1, 0]],
      osm: ["max", ["case", ["==", ["get", "source"], "osm"], 1, 0]],
    });
  });

  it("a cluster's badge says what is in it, in the kinds' order", () => {
    expect(accessClusterKinds({ launches: 3, camps: 1 })).toEqual(["launch", "camp"]);
  });

  it("one mark in words; the legend names each kind shown", () => {
    expect(BREWSTER.map((p) => accessMarkWords(accessFeatures([p]).features[0]!.properties))).toEqual([
      "Brewster Lake Rec Site · boat launch", "Boat launch", "Brewster Lake Rec Site · campground · 40 sites", "Dock †"]);
    expect(accessLegend(BREWSTER)).toEqual([{ kind: "launch", words: "boat launch" }, { kind: "dock", words: "dock" },
                                            { kind: "camp", words: "campground" }]);
  });
});

/** (T1354) OSM points next to private land: flagged rows. */
const flagged = (kind: AccessPoint["kind"], lon: number): AccessPoint =>
  ({ kind, lon, lat: 50.1, name: null, source: "osm", camp_sites: null, possibly_private: true });

describe("possibly private points (T1354)", () => {
  it("one point: its kind in one plain line", () => {
    expect(possiblyPrivateLine([...BREWSTER, flagged("launch", -125.4)]))
      .toBe("A boat launch here may be private. The boat launch is next to private land.");
    expect(possiblyPrivateLine([flagged("marina", -125.4)])).toBe("A marina here may be private. The marina is next to private land.");
    expect(possiblyPrivateLine([flagged("dock", -125.4)])).toBe("A dock here may be private. The dock is next to private land.");
  });

  it("more points: each kind counted, in the kinds' order", () => {
    expect(possiblyPrivateLine([flagged("marina", -125.1), flagged("launch", -125.2), flagged("launch", -125.3)]))
      .toBe("2 boat launches and 1 marina here may be private. Each one is next to private land.");
    expect(possiblyPrivateLine([flagged("dock", -125.1), flagged("launch", -125.2)]))
      .toBe("1 boat launch and 1 dock here may be private. Each one is next to private land.");
  });

  it("none, or no positions in the release: no line", () => {
    expect(possiblyPrivateLine(BREWSTER)).toBeNull();
    expect(possiblyPrivateLine([])).toBeNull();
    expect(possiblyPrivateLine(null)).toBeNull();
  });

  it("the map marks a lake's points, a possibly private one with `private` (brown); a stream, or no positions: none", () => {
    const pts = [...BREWSTER, flagged("launch", -125.4)];
    expect(infoMapAccess("lake", pts)).toEqual(pts);
    expect(accessFeatures([flagged("launch", -125.4)]).features[0]!.properties)
      .toEqual({ kind: "launch", source: "osm", private: true });
    expect(infoMapAccess("stream", pts)).toBeNull();
    expect(infoMapAccess("lake", null)).toBeNull();
  });
});
