/** (T1497, owner Q42) the folded credits mark: ink on the map, paper white on satellite, in every theme. */
import { describe, expect, it } from "vitest";
import { colour, foldMarkColour, foldMarkTone } from "./chrome";

describe("the folded credits mark's tone", () => {
  it("is ink on the map and paper on satellite", () => {
    expect(foldMarkTone("map")).toBe("ink");
    expect(foldMarkTone(undefined)).toBe("ink");
    expect(foldMarkTone("satellite")).toBe("paper");
  });
  it("keeps the theme's ink on the map, and is the same paper white on satellite in every theme (the light theme's card, never a literal)", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const ink = colour(theme, "color.ui.ink");
      expect(foldMarkColour("map", ink)).toBe(ink);
      expect(foldMarkColour("satellite", ink)).toBe(colour("light", "color.ui.card"));
    }
  });
});
