/**
 * (T1464 pick C, owner 2026-12-07; T1431 pick A, T1420) THE ROW OVER THE FOOT LINE: the Mapbox logo at the left, Esri's badge after it and
 * the bare credit words at the RIGHT edge stand in ONE row (`chrome.ts` `footRow`) over the foot block, on every map; the scale is
 * at the TOP under the day chip (`scaleAt`). The numbers, and that the shell and each engine read them.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { footRow, GEOMETRY, MAPBOX_LOGO, scaleAt } from "../packages/map/src/chrome";
import { SCALE_RULER } from "../packages/map/src/geometry";

const read = (p: string) => readFileSync(new URL(`../packages/map/src/${p}`, import.meta.url), "utf8");

describe("(T1464) the row over the foot, the scale at the top", () => {
  it("(T1497) stands GEOMETRY.rowBottom (3 px) over the foot block, inside the 28 px credit row the foot line keeps UNDER the key", () => {
    expect([GEOMETRY.rowBottom, GEOMETRY.creditRow]).toEqual([3, 28]);
    for (const inset of [0, 54, 106, 182]) {
      const row = footRow(inset, false);
      expect(row.foot).toBe(inset + 3);
      expect([row.wordsBottom, row.logo.bottom]).toEqual([row.wordsBottom, inset + 3]);
      // the logo (21), the words (14) and the badge / folded "i" (28) all stand inside the row
      expect(row.logo.bottom + MAPBOX_LOGO.height).toBeLessThanOrEqual(inset + GEOMETRY.creditRow);
      expect(row.badgeBottom + GEOMETRY.chip).toBeLessThanOrEqual(inset + GEOMETRY.creditRow);
      expect(row.badgeBottom).toBeGreaterThanOrEqual(inset);
    }
    expect(footRow(54, false)).toBe(footRow(54, false));   // one object per place: no prop churn
  });
  it("the credit words stand on the logo's middle line, from the right edge; the logo is 85 x 21 at 16 px", () => {
    const row = footRow(54, true);
    expect([MAPBOX_LOGO.width, MAPBOX_LOGO.height]).toEqual([85, 21]);
    expect([row.logo.left, row.wordsLeft]).toEqual([16, 16 + 85 + 14]);
    expect(row.logo.bottom + MAPBOX_LOGO.height / 2).toBeCloseTo(row.foot + MAPBOX_LOGO.height / 2, -0.5);
    expect(Math.abs(row.wordsBottom + GEOMETRY.lineHeight / 2 - (row.foot + MAPBOX_LOGO.height / 2))).toBeLessThanOrEqual(0.5);   // rounded to a whole dp
    // the web (no logo) keeps the words the whole row to the left grid edge
    expect(footRow(54, false).wordsLeft).toBe(16);
    expect(footRow(54, true)).toBe(footRow(54, true));
    expect(footRow(54, true)).not.toBe(footRow(54, false));
  });
  it("a small map in a card keeps the words clear of its own button at the right foot (the water map's ⤢: 10 in, 44 across)", () => {
    expect(footRow(0, true).wordsRight).toBe(16);
    expect(footRow(0, true, { small: true }).wordsRight).toBe(GEOMETRY.cornerButton);
    expect(GEOMETRY.cornerButton).toBeGreaterThanOrEqual(10 + 44);
  });
  it("Esri's badge stands after the logo and the words keep right of it; a window too narrow for both puts the badge on its own line", () => {
    const G = GEOMETRY;
    const wide = footRow(0, false, { badge: true, width: 1280 });
    expect([wide.stacked, wide.badgeLeft, wide.wordsLeft]).toEqual([false, 16, 16 + G.esriBadgeMax + G.gap]);
    const narrow = footRow(0, true, { badge: true, width: 320 });
    expect([narrow.stacked, narrow.badgeLeft]).toEqual([true, 16]);
    expect(narrow.badgeBottom).toBeGreaterThanOrEqual(narrow.foot + MAPBOX_LOGO.height);
  });
  it("the scale stands under the top-left corner: the bar's foot + the corner's top, the corner's own height (a day chip, 44, until measured), the gap", () => {
    const G = GEOMETRY;
    expect(scaleAt(62)).toEqual({ left: 16, top: 62 + G.cornerTop + G.dayChip + G.cornerGap });
    expect(scaleAt(62).top).toBe(62 + 8 + 44 + 8);            // today's look: 8, the chip's 44, 8 more
    // a corner that wrapped to two rows (a picked day, 320 wide, large text) moves the scale down by what it measures
    expect(scaleAt(62, 96).top).toBe(62 + G.cornerTop + 96 + G.cornerGap);
    // Conditions, Runs and a search have no chip: the corner is empty (0) and the scale takes the chip's place
    expect(scaleAt(62, 0).top).toBe(62 + G.cornerTop);
  });
  it("the corner, the chip and the scale read one set of numbers: MapScreen's corner top and gap, CornerStrip's chip, the engines' scale", () => {
    const G = GEOMETRY, ui = (p: string) => readFileSync(new URL(`../packages/ui-native/src/${p}`, import.meta.url), "utf8");
    expect(ui("MapScreen.tsx")).toContain("top: insetTop + MAP_GEOMETRY.cornerTop");
    expect(ui("MapScreen.tsx")).toContain("gap: MAP_GEOMETRY.cornerGap");
    // (T1532) the corner's measured height goes to the map (the scale) and to the shell (the credits' ceiling)
    expect(ui("MapScreen.tsx")).toMatch(/onLayout=\{\(e\) => \{ const h = Math\.round\(e\.nativeEvent\.layout\.height\); setCornerHeight\(h\); tellTop\?\.\("corner", h\); \}\}/);
    expect(ui("MapScreen.tsx")).toContain("cornerHeight={cornerHeight}");
    expect(ui("CornerStrip.tsx")).toContain("MAP_CELL = MAP_GEOMETRY.dayChip - 2");
    expect(read("native/PhoneMap.tsx")).toContain("cornerHeight={cornerHeight}");
    expect(G).not.toHaveProperty("scaleTop");
  });
  it("the scale's height is the one the shell draws (label 15 + 2, ruler 7 + 1.5), with no card behind it on either engine", () => {
    const shell = read("native/ScaleBar.tsx"), css = read("web/controls.css");
    expect(shell).toMatch(/lineHeight: R\.line, letterSpacing: R\.track, paddingLeft: R\.padLeft,\s+marginBottom: R\.above,/);
    expect(shell).toMatch(/height: R\.tick, borderLeftWidth: R\.rule, borderRightWidth: R\.rule, borderBottomWidth: R\.rule/);
    expect([SCALE_RULER.line, SCALE_RULER.above, SCALE_RULER.tick, SCALE_RULER.rule]).toEqual([15, 2, 7, 1.5]);
    expect(shell).not.toMatch(/backgroundColor/);                  // no box under the ruler (T1400's card is gone)
    expect(css).not.toMatch(/\.maplibregl-ctrl-scale \{[^}]*(background-color|box-shadow)/);
    expect(css).toMatch(/\.maplibregl-ctrl-scale \{[^}]*filter: drop-shadow/);
  });
  it("the shell hands the engine the logo from the row, and no (i); Mapbox's view sets nothing else (never a size or a style)", () => {
    const shell = read("native/PhoneMap.tsx") + read("native/ScaleBar.tsx"), view = read("native/mapbox/View.tsx");
    expect(shell).toContain("logoAt={row.logo}");
    expect(shell).toContain("attributionAt={null}");
    expect(shell).not.toMatch(/dialect\.id === "mapbox"|=== "mapbox"/);
    expect(shell).toContain("left: place.left, top: place.top");
    expect(view).toMatch(/logoPosition=\{logoAt\}/);
    expect(view).toMatch(/attributionEnabled=\{attributionAt !== null\}/);
    expect(view).toMatch(/attributionPosition=\{attributionAt \?\? undefined\}/);
    expect(view).not.toMatch(/LOGO_AT|logoStyle|logoScale|attributionStyle/);
  });
});
