/** (T1119) The browse map's launches, marinas and piers: the layer both maps draw and its pictures. */
import type { AccessPoint } from "@app/core";
import { describe, expect, it } from "vitest";
import { launchData, launchLayers } from "./launch-marks";

const P: AccessPoint = { kind: "launch", lon: -119.5, lat: 49.9, name: "Town Launch", source: "osm", camp_sites: null, possibly_private: true };

describe("(T1119) the launch marks' layer", () => {
  it("draws the icon from zoom 11 and the name from zoom 14", () => {
    const [l] = launchLayers("light", ".light");
    expect([l!.minzoom, l!.layout["text-field"], l!.layout["icon-image"].at(-1)])
      .toEqual([11, ["step", ["zoom"], "", 14, ["coalesce", ["get", "name"], ""]], ".light"]);
  });
  it("holds a point's place, kind, name and private flag; none for no points", () => {
    expect(launchData([P]).features.map((f) => [(f as { geometry: unknown }).geometry, (f as { properties: unknown }).properties]))
      .toEqual([[{ type: "Point", coordinates: [-119.5, 49.9] }, { kind: "launch", source: "osm", name: "Town Launch", private: true }]]);
    expect(launchData(null).features).toEqual([]);
  });
});
