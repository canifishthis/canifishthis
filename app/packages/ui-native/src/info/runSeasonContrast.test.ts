/**
 * (T1332, owner: "too hard to read. needs to be good for bad eyes too") THE SEASON COLOURS OF THE FISH-RUNS TABLE are dark
 * enough to see: each of the eight is at least 3:1 (the WCAG floor for a graphic) against the card it sits on, in the light,
 * the dark and the colour-blind theme, and no two seasons share a colour in a theme. The ratios are computed here from the
 * hexes the palettes hold (the themes' tokens), never typed in.
 */
import { describe, expect, it } from "vitest";
import { SEASONS, SEASON_TOKEN } from "@app/core";
import { paletteFor } from "../theme";

const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe("the run-season colours", () => {
  for (const theme of ["light", "dark", "cvd"]) {
    const p = paletteFor(theme);
    it(`${theme}: every season is at least 3:1 on the card, and each is its own colour`, () => {
      const ratios = SEASONS.map((s) => [s, Math.round(contrast(p.runSeason[s], p.card) * 100) / 100] as const);
      expect(ratios.filter(([, r]) => r < 3)).toEqual([]);
      expect(new Set(SEASONS.map((s) => p.runSeason[s])).size).toBe(SEASONS.length);
    });
  }
  it("each season has a token of its own, named for it", () => {
    expect(SEASONS.map((s) => SEASON_TOKEN[s])).toEqual([
      "color.ui.run-season.early", "color.ui.run-season.spring", "color.ui.run-season.early-summer", "color.ui.run-season.summer",
      "color.ui.run-season.fall", "color.ui.run-season.late", "color.ui.run-season.winter", "color.ui.run-season.other"]);
  });
});
