/**
 * (T1431 pick A, T1420; owner 2026-12-05) THE ROW OVER THE FOOT LINE: the Mapbox logo, the credit button, the scale and Esri's
 * badge stand in ONE row (`chrome.ts` `footRow`), from the left, over the foot block, on every map: the numbers, and that the
 * shell and each engine read them (nothing else places a logo, a credit button or the scale).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { footRow, GEOMETRY, MAPBOX_LOGO } from "../packages/map/src/chrome";

const read = (p: string) => readFileSync(new URL(`../packages/map/src/${p}`, import.meta.url), "utf8");

describe("(T1431) the row over the foot", () => {
  it("stands GEOMETRY.scaleBottom (8 px) over the foot block; the scale's card reaches 6 px out and 5 over it", () => {
    const G = GEOMETRY;
    for (const inset of [0, 54, 106, 182]) {
      const row = footRow(inset, false, true);
      expect(row.foot).toBe(inset + 8);
      expect(row.top).toBe(inset + 8 + G.scaleTall + G.scaleCard);
      expect(row.credit.bottom).toBe(inset);                     // the 44 px press box never reaches into the foot line's cells
    }
    expect(footRow(54, false, true)).toBe(footRow(54, false, true));   // one object per place: no prop churn
  });
  it("the web and MapLibre: the © (a 28 px chip in its 44 px press) first at 16 px, the scale 14 px after the chip, Esri's badge after the widest scale", () => {
    const row = footRow(0, false, true), G = GEOMETRY;
    expect([row.credit.left, row.scaleLeft, row.badgeLeft]).toEqual([8, 16 + 28 + 14, 16 + 28 + 14 + 92 + 6 + 6]);
    // 320 wide: the badge (at most 100) ends inside the window's right edge less the grid
    expect(row.badgeLeft + G.esriBadgeMax).toBeLessThanOrEqual(320 - G.scaleLeft);
  });
  it("Mapbox: the 85 x 21 logo first at 16 px, the SDK's (i) right after it, the scale 14 px after the (i)'s glyph; the logo centred on the row", () => {
    const row = footRow(54, true, true);
    expect([MAPBOX_LOGO.width, MAPBOX_LOGO.height]).toEqual([85, 21]);
    expect([row.logo.left, row.credit.left, row.scaleLeft]).toEqual([16, 16 + 85, 16 + 85 + 8 + 28 + 14]);
    expect(row.logo.bottom + MAPBOX_LOGO.height / 2).toBeCloseTo(row.foot + GEOMETRY.scaleTall / 2, -0.5);
    // 320 wide: the scale's widest end and its card end inside the window
    expect(row.scaleLeft + GEOMETRY.scaleMax + GEOMETRY.scaleRing).toBeLessThan(320);
  });
  it("(T1435) Mapbox with the printed line: the logo first at 16 px, no credit button, the scale 14 px after the logo", () => {
    const row = footRow(54, true, true, { line: true });
    expect([row.logo.left, row.scaleLeft]).toEqual([16, 16 + 85 + 14]);
    expect(row.scaleLeft + GEOMETRY.scaleMax + GEOMETRY.scaleRing).toBeLessThan(320);
    expect(footRow(54, true, true, { line: true })).toBe(footRow(54, true, true, { line: true }));
    expect(footRow(54, true, true, { line: true })).not.toBe(footRow(54, true, true));
  });
  it("(T1435) the SDK's (i) is OFF on a Mapbox map and our printed line stands in its place; the line's words are core's", () => {
    const view = read("native/mapbox/View.tsx"), shell = read("native/PhoneMap.tsx");
    expect(view).toContain("MAPBOX_CREDITS: EngineCredits = { logo: true, sdkButton: false, line: true }");
    expect(shell).toContain("button={!MAPBOX_CREDITS.sdkButton && !MAPBOX_CREDITS.line} line={MAPBOX_CREDITS.line}");
    expect(read("MapCredits.tsx")).toContain("printedCredit(look.basemap)");
    expect(read("credits.ts")).toContain("mapCreditLine(basemap === \"satellite\")");
  });
  it("a map with no scale keeps the badge where the scale would be", () => {
    const row = footRow(0, false, false);
    expect(row.badgeLeft).toBe(row.scaleLeft);
  });
  it("the scale's height it stands over is the scale the shell draws (label 15 + 2, ruler 7 + 1.5), its foot the web's 8 px margin", () => {
    const shell = read("native/ScaleBar.tsx"), css = read("web/controls.css");
    expect(shell).toMatch(/lineHeight: 15, letterSpacing: 0\.2, paddingLeft: 4,\s+marginBottom: 2,/);
    expect(shell).toMatch(/height: 7, borderLeftWidth: 1\.5, borderRightWidth: 1\.5, borderBottomWidth: 1\.5/);
    expect(shell).toMatch(/top: -5, bottom: -6/);
    expect(Math.ceil(15 + 2 + 7 + 1.5)).toBe(GEOMETRY.scaleTall);
    expect([GEOMETRY.scaleCard, GEOMETRY.scaleRing, GEOMETRY.scaleBottom]).toEqual([5, 6, 8]);
    expect(css).toMatch(/\.maplibregl-ctrl-scale \{[^}]*margin: 0 0 8px;/);
  });
  it("the shell hands the engine the logo and the (i) from the row; Mapbox's view sets nothing else (never a size or a style)", () => {
    const shell = read("native/PhoneMap.tsx") + read("native/ScaleBar.tsx"), view = read("native/mapbox/View.tsx");
    expect(shell).toContain("logoAt={row.logo}");
    expect(shell).toMatch(/attributionAt=\{MAPBOX_CREDITS\.sdkButton && \(!bare \|\| creditsChip\) \? row\.credit : null\}/);
    expect(shell).not.toMatch(/dialect\.id === "mapbox"|=== "mapbox"/);
    expect(shell).toContain("left: row.scaleLeft, bottom: row.foot");
    expect(view).toMatch(/logoPosition=\{logoAt\}/);
    expect(view).toMatch(/attributionEnabled=\{attributionAt !== null\}/);
    expect(view).toMatch(/attributionPosition=\{attributionAt \?\? undefined\}/);
    expect(view).not.toMatch(/LOGO_AT|logoStyle|logoScale|attributionStyle/);
  });
});
