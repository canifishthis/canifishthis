/** (T1707) Which camera a problem report lists. */
import { expect, it } from "vitest";
import { reportCamera } from "./reportCamera";
import { HOME } from "./useMapColouring";

it("the water's map in front, else the browse map's; a browse map never shown lists none", () => {
  const water = { lon: -122, lat: 50, zoom: 12 };
  const moved = { lon: -128, lat: 54, zoom: 7 };
  expect([reportCamera(water, HOME, false), reportCamera(null, moved, false), reportCamera(null, HOME, true), reportCamera(null, HOME, false)])
    .toEqual([water, moved, HOME, null]);
});
