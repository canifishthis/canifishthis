import { describe, expect, it } from "vitest";
import { colour } from "./chrome";
import { mePaint } from "./me";

describe("mePaint", () => {
  it("(T2020) the last sure place, while the phone is not sure: the dot and its circle in the quiet grey, else in the blue", () => {
    const at = { lat: 49.1, lon: -122, accuracy: 8 };
    for (const theme of ["light", "dark", "cvd"]) {
      const colours = (old: boolean) => { const p = mePaint(theme, { ...at, old }); return [p.dot["circle-color"], p.accuracy["circle-color"], p.accuracy["circle-stroke-color"]]; };
      expect([colours(false), colours(true)]).toEqual([Array(3).fill(colour(theme, "color.ui.me")), Array(3).fill(colour(theme, "color.ui.quiet"))]);
    }
  });
});
