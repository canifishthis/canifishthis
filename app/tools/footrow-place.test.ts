/**
 * (T1462 pick C, owner 2026-12-07; T1431 pick A, T1420) THE ROW OVER THE FOOT LINE: the Mapbox logo at the left, Esri's badge after it and
 * the bare credit words at the RIGHT edge stand in ONE row (`chrome.ts` `footRow`) over the foot block, on every map; the scale is
 * at the TOP under the day chip (`scaleAt`). The numbers, and that the shell and each engine read them.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { footRow, GEOMETRY, MAPBOX_LOGO, scaleAt } from "../packages/map/src/chrome";

const read = (p: string) => readFileSync(new URL(`../packages/map/src/${p}`, import.meta.url), "utf8");

describe("(T1462) the row over the foot, the scale at the top", () => {
  it("stands GEOMETRY.rowBottom (8 px) over the foot block; its top is the logo's height over it", () => {
    for (const inset of [0, 54, 106, 182]) {
      const row = footRow(inset, false);
      expect(row.foot).toBe(inset + 8);
      expect(row.top).toBe(inset + 8 + MAPBOX_LOGO.height);
      expect(row.credit.bottom).toBe(inset);                     // the 44 px press box never reaches into the foot line's cells
    }
    expect(footRow(54, false)).toBe(footRow(54, false));   // one object per place: no prop churn
  });
  it("the credit words stand on the logo's middle line, from the right edge; the logo is 85 x 21 at 16 px", () => {
    const row = footRow(54, true, { line: true });
    expect([MAPBOX_LOGO.width, MAPBOX_LOGO.height]).toEqual([85, 21]);
    expect([row.logo.left, row.wordsLeft]).toEqual([16, 16 + 85 + 14]);
    expect(row.logo.bottom + MAPBOX_LOGO.height / 2).toBeCloseTo(row.foot + MAPBOX_LOGO.height / 2, -0.5);
    expect(Math.abs(row.wordsBottom + GEOMETRY.lineHeight / 2 - (row.foot + MAPBOX_LOGO.height / 2))).toBeLessThanOrEqual(0.5);   // rounded to a whole dp
    // the web (no logo) keeps the words the whole row to the left grid edge
    expect(footRow(54, false, { line: true }).wordsLeft).toBe(16);
    expect(footRow(54, true, { line: true })).toBe(footRow(54, true, { line: true }));
    expect(footRow(54, true, { line: true })).not.toBe(footRow(54, true));
  });
  it("a small map in a card keeps the words clear of its own button at the right foot (the water map's ⤢: 10 in, 44 across)", () => {
    expect(footRow(0, true, { line: true }).wordsRight).toBe(16);
    expect(footRow(0, true, { line: true, small: true }).wordsRight).toBe(GEOMETRY.cornerButton);
    expect(GEOMETRY.cornerButton).toBeGreaterThanOrEqual(10 + 44);
  });
  it("Esri's badge stands after the logo and the words keep right of it; a window too narrow for both puts the badge on its own line", () => {
    const G = GEOMETRY;
    const wide = footRow(0, false, { line: true, badge: true, width: 1280 });
    expect([wide.stacked, wide.badgeLeft, wide.wordsLeft]).toEqual([false, 16, 16 + G.esriBadgeMax + G.gap]);
    const narrow = footRow(0, true, { line: true, badge: true, width: 320 });
    expect([narrow.stacked, narrow.badgeLeft]).toEqual([true, 16]);
    expect(narrow.badgeBottom).toBeGreaterThanOrEqual(narrow.foot + MAPBOX_LOGO.height);
  });
  it("the scale stands under the day chip: the bar's foot + the corner's 8, the chip's 44, 8 more, on the grid's left edge", () => {
    expect(scaleAt(62)).toEqual({ left: 16, top: 62 + 8 + 44 + 8 });
    expect(GEOMETRY.scaleTop).toBe(60);
  });
  it("the scale's height is the one the shell draws (label 15 + 2, ruler 7 + 1.5), with no card behind it on either engine", () => {
    const shell = read("native/ScaleBar.tsx"), css = read("web/controls.css");
    expect(shell).toMatch(/lineHeight: 15, letterSpacing: 0\.2, paddingLeft: 4,\s+marginBottom: 2,/);
    expect(shell).toMatch(/height: 7, borderLeftWidth: 1\.5, borderRightWidth: 1\.5, borderBottomWidth: 1\.5/);
    expect(shell).not.toMatch(/backgroundColor/);                  // no box under the ruler (T1400's card is gone)
    expect(css).not.toMatch(/\.maplibregl-ctrl-scale \{[^}]*(background-color|box-shadow)/);
    expect(css).toMatch(/\.maplibregl-ctrl-scale \{[^}]*filter: drop-shadow/);
  });
  it("the shell hands the engine the logo and the (i) from the row; Mapbox's view sets nothing else (never a size or a style)", () => {
    const shell = read("native/PhoneMap.tsx") + read("native/ScaleBar.tsx"), view = read("native/mapbox/View.tsx");
    expect(shell).toContain("logoAt={row.logo}");
    expect(shell).toMatch(/attributionAt=\{MAPBOX_CREDITS\.sdkButton && \(!bare \|\| creditsChip\) \? row\.credit : null\}/);
    expect(shell).not.toMatch(/dialect\.id === "mapbox"|=== "mapbox"/);
    expect(shell).toContain("left: place.left, top: place.top");
    expect(view).toMatch(/logoPosition=\{logoAt\}/);
    expect(view).toMatch(/attributionEnabled=\{attributionAt !== null\}/);
    expect(view).toMatch(/attributionPosition=\{attributionAt \?\? undefined\}/);
    expect(view).not.toMatch(/LOGO_AT|logoStyle|logoScale|attributionStyle/);
  });
});
