/** (T2031) What search tells the map it covers, by the window's width: the lower half, or the panel at the left when there is room beside it. */
import { expect, it } from "vitest";
import { searchCover } from "./SearchSheet";

it("under 900 px the list covers the lower half, as on a phone; from 900 px it is the panel at the left", () => {
  const half = { top: 68, sheet: 0.55 }, side = { top: 0, sheet: 0, left: 454 };
  expect([390, 719, 720, 899, 900, 1280].map((w) => [w, searchCover(60, w)]))
    .toEqual([[390, half], [719, half], [720, half], [899, half], [900, side], [1280, side]]);
});
