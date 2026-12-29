/** (T1707) Which camera a problem report lists. */
import { expect, it } from "vitest";
import { reportCamera } from "./reportCamera";
import { HOME } from "./useMapColouring";

it("the water's map in front, else the browse map's; a browse map never shown lists none", () => {
  const water = { lon: -122, lat: 50, zoom: 12 };
  const moved = { lon: -128, lat: 54, zoom: 7 };
  expect([reportCamera(water, HOME, false, HOME), reportCamera(null, moved, false, HOME), reportCamera(null, HOME, true, HOME), reportCamera(null, HOME, false, HOME),
          reportCamera(null, moved, false, moved)])
    .toEqual([water, moved, HOME, null, null]);
});
