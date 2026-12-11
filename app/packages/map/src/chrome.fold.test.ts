/** (T1497, owner Q42) the folded credits mark: ink on the map, paper white on satellite, in every theme. */
import { describe, expect, it } from "vitest";
import { colour, foldMarkColour, foldMarkTone, footRow, MAPBOX_LOGO, smallKeyBottom } from "./chrome";
import { GEOMETRY } from "./geometry";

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

describe("(T1536 A, owner 2026-12-11 \"move the Mapbox logo clear of the Key button\") a small map's Key button", () => {
  it("stands over the corner credits row: its bottom is above the logo's top, the same on both engines", () => {
    const row = footRow(0, true, { corner: true });
    expect(smallKeyBottom()).toBeGreaterThan(row.logo.bottom + MAPBOX_LOGO.height);
    expect(smallKeyBottom()).toBe(Math.round(footRow(0, false, { corner: true }).foot + MAPBOX_LOGO.height + GEOMETRY.gap));
  });
});
