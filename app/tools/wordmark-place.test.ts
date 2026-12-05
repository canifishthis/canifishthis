/**
 * (T1411, owner 2026-12-04: "bottom left is good but can it be made smaller too?") THE MAPBOX WORDMARK sits bottom-left
 * above the scale bar (`chrome.ts` `wordmarkAt`), on the scale's grid line, clear of the scale's card and the foot
 * block; at the SDK's own size (Mapbox: "You may not style the Mapbox logo"; the SDKs offer no size).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GEOMETRY, wordmarkAt } from "../packages/map/src/chrome";

const read = (p: string) => readFileSync(new URL(`../packages/map/src/${p}`, import.meta.url), "utf8");

describe("(T1411) the Mapbox wordmark's place", () => {
  it("is on the scale's left edge, `gap` above the scale's card, above any foot block", () => {
    const G = GEOMETRY;
    for (const inset of [0, 49, 120]) {
      const at = wordmarkAt(inset, true);
      const scaleCardTop = inset + G.scaleBottom + G.scaleTall + G.scaleCard;
      expect(at).toEqual({ left: G.scaleLeft, bottom: scaleCardTop + G.gap });
      expect(at.bottom).toBeGreaterThan(inset);                        // never in the key / mode row or a sheet
    }
    expect(wordmarkAt(49, false)).toEqual({ left: G.scaleLeft, bottom: 49 + G.scaleBottom });   // no scale: its place
    expect(wordmarkAt(49, true)).toBe(wordmarkAt(49, true));          // one object per place: no prop churn
  });
  it("the scale's height it stands over is the scale the shell draws (label 15 + 2, ruler 7 + 1.5)", () => {
    const shell = read("Map.native.tsx");
    expect(shell).toMatch(/lineHeight: 15, letterSpacing: 0\.2, paddingLeft: 4,\s+marginBottom: 2,/);
    expect(shell).toMatch(/height: 7, borderLeftWidth: 1\.5, borderRightWidth: 1\.5, borderBottomWidth: 1\.5/);
    expect(shell).toMatch(/top: -5, bottom: -6/);
    expect(Math.ceil(15 + 2 + 7 + 1.5)).toBe(GEOMETRY.scaleTall);
    expect(GEOMETRY.scaleCard).toBe(5);
  });
  it("the shell hands it to the engine; Mapbox's view places its logo there and nowhere else, at the SDK's size", () => {
    expect(read("Map.native.tsx")).toMatch(/wordmarkAt=\{wordmarkAt\(insetBottom, !bare && SHOW_SCALE\)\}/);
    const view = read("native/mapbox/View.tsx");
    expect(view).toMatch(/logoPosition=\{wordmarkAt\}/);
    expect(view).not.toMatch(/LOGO_AT|logoStyle|logoScale/);
  });
});
