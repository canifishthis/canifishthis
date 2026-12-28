/** (T2031) What search tells the map it covers, by the window's width: the lower half, or the panel at the left when there is room beside it. */
import { expect, it } from "vitest";
import { searchCover } from "./SearchSheet";

it("under 900 px the list covers the lower half, as on a phone; from 900 px it is the panel at the left", () => {
  const half = { top: 68, sheet: 0.55 }, side = { top: 0, sheet: 0, left: 454 };
  expect([390, 719, 720, 899, 900, 1280].map((w) => [w, searchCover(60, w, 1000)]))
    .toEqual([[390, half], [719, half], [720, half], [899, half], [900, side], [1280, side]]);
});

it("(T2062) a phone held sideways: the pick goes beside the list as soon as the list is a panel, never into the strip over it", () => {
  const half = { top: 68, sheet: 0.55 }, side = { top: 0, sheet: 0, left: 454 };
  expect([[640, 360], [740, 360], [844, 390], [820, 1180]].map(([w, h]) => searchCover(60, w!, h!))).toEqual([half, side, side, half]);
});
