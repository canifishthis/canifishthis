/**
 * (T1332 stage C) Access marks → the map's GeoJSON, its cluster sums and the badge words (whole strings, AGENTS 33).
 * The points are literals of the agreed `access_points` shape (lane D builds the table after PR #473).
 */
import { describe, expect, it } from "vitest";
import { ACCESS_CLUSTER_PROPERTIES, accessClusterKinds, accessClusterWords, accessFeatures, accessLegend, accessMarkWords,
         type AccessPoint } from "./infoAccess";

const BREWSTER: AccessPoint[] = [
  { kind: "launch", lon: -125.47012, lat: 50.12345, name: "Brewster Lake Rec Site", source: "rec", camp_sites: null },
  { kind: "launch", lon: -125.47101, lat: 50.12401, name: null, source: "rec", camp_sites: null },
  { kind: "camp", lon: -125.47055, lat: 50.12378, name: "Brewster Lake Rec Site", source: "rec", camp_sites: 40 },
  { kind: "dock", lon: -125.5, lat: 50.2, name: null, source: "osm", camp_sites: null },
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

  it("the cluster sums are plain MapLibre expressions: per kind a count, and whether any mark is OpenStreetMap's", () => {
    expect(ACCESS_CLUSTER_PROPERTIES).toEqual({
      launches: ["+", ["case", ["==", ["get", "kind"], "launch"], 1, 0]],
      docks: ["+", ["case", ["==", ["get", "kind"], "dock"], 1, 0]],
      marinas: ["+", ["case", ["==", ["get", "kind"], "marina"], 1, 0]],
      camps: ["+", ["case", ["==", ["get", "kind"], "camp"], 1, 0]],
      osm: ["max", ["case", ["==", ["get", "source"], "osm"], 1, 0]],
    });
  });

  it("a cluster's badge says what is in it, in the kinds' order", () => {
    expect(accessClusterWords({ launches: 3, camps: 1 })).toBe("3 launches · 1 campground");
    expect(accessClusterWords({ launches: 1, docks: 2, marinas: 1, camps: 2 })).toBe("1 launch · 2 docks · 1 marina · 2 campgrounds");
    expect(accessClusterWords({ launches: 0, docks: 1 })).toBe("1 dock");
    expect(accessClusterKinds({ launches: 3, camps: 1 })).toEqual(["launch", "camp"]);
  });

  it("one mark in words; the legend names each kind shown", () => {
    expect(BREWSTER.map((p) => accessMarkWords(accessFeatures([p]).features[0]!.properties))).toEqual([
      "Brewster Lake Rec Site · boat launch", "Boat launch", "Brewster Lake Rec Site · campground · 40 sites", "Dock †"]);
    expect(accessLegend(BREWSTER)).toEqual([{ kind: "launch", words: "boat launch" }, { kind: "dock", words: "dock" },
                                            { kind: "camp", words: "campground" }]);
  });
});
