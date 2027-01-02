/** (T1825) The key's "zoom in" is the style's own zoom. */
import { describe, expect, it } from "vitest";
import { MAP_KEY, OBSTACLE_Z, PRIVATE_LAND_Z } from "@app/core";
import { MAP_STYLE } from "../packages/map/src/style";

describe("the key's words for private land", () => {
  it("say to zoom in exactly where the map does not draw it yet", () => {
    expect(MAP_STYLE.layers.find((l) => l.id === "parcel_private")!.minzoom).toBe(PRIVATE_LAND_Z);
    expect(MAP_STYLE.layers.find((l) => l.id === "obstacle")!.minzoom).toBe(OBSTACLE_Z);   // (T2122)
    expect([MAP_KEY.privateLand, MAP_KEY.privateLandFar]).toEqual(["Private land", "Private land: zoom in to see it"]);
  });
});
