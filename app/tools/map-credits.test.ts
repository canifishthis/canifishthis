/**
 * (T424) Web and phone draw the SAME credits and the corners never meet — pinned on the sources: both maps draw the one
 * `MapCredits` from the one look, neither renderer's own attribution control is on, and (T1431) the scale, the © and Esri's
 * badge stand in the one row over the foot on both, at the narrowest width with Esri's badge showing.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { footRow, GEOMETRY } from "../packages/map/src/chrome";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const web = read("packages/map/src/Map.web.tsx"), native = read("packages/map/src/Map.native.tsx");
/** (T1154) the native map element itself: the engine's tree */
const nativeView = read("packages/map/src/native/maplibre/View.tsx");
const instance = read("packages/map/src/web/useMapInstance.ts"), css = read("packages/map/src/controls.css");

describe("web and phone draw the same credits, and the corners never meet (T424)", () => {
  it("both maps draw MapCredits from the same look, and neither renderer's own attribution control is on", () => {
    expect(web).toContain("<MapCredits look={{ view, modes, groups, basemap }}");
    expect(native).toContain("<MapCredits look={{ view, modes, groups, basemap }}");
    expect(instance).toMatch(/attributionControl:\s*false/);
    expect(nativeView).toMatch(/attribution=\{false\}/);
    // the renderer's own control has no styling left, and nothing but the one component draws an Esri badge
    expect(css).not.toContain(".maplibregl-ctrl-attrib {");
    expect(web).not.toMatch(/IMAGERY\.badge|esri-badge/);
    expect(native).not.toMatch(/IMAGERY\.badge|esri-badge/);
    expect(nativeView).not.toMatch(/IMAGERY\.badge|esri-badge/);
  });

  it("the scale bar is bottom-LEFT on both, after the © in the one row (T1431)", () => {
    expect(instance).toMatch(/ScaleControl\([^)]*\),\s*"bottom-left"/);
    expect(native).toMatch(/left: row\.scaleLeft/);
    expect(native).not.toMatch(/right: 10, bottom: 24/);
    expect(web).toContain('"--map-scale-left": `${row.scaleLeft}px`');
    expect(css).toMatch(/\.maplibregl-ctrl-bottom-left \.maplibregl-ctrl\.maplibregl-ctrl-scale \{ margin-left: var\(--map-scale-left, 58px\); \}/);
  });

  it("at the narrowest width (320) and wider, the scale's widest end and Esri's badge end inside the window", () => {
    const G = GEOMETRY;
    for (const width of [320, 360, 390, 1440]) {
      const row = footRow(0, false, true);
      expect(row.scaleLeft + G.scaleMax + G.scaleRing).toBeLessThan(row.badgeLeft);
      expect(row.badgeLeft + G.esriBadgeMax).toBeLessThanOrEqual(width - G.scaleLeft);
    }
  });
});

describe("(T1401) the scale's words are 12 px, the floor, on both maps", () => {
  it("the web ruler's font is 12 px and the phone's Text is 12", () => {
    expect(css).toMatch(/\.maplibregl-ctrl-scale \{[^}]*font: 12px\/1 Archivo/);
    expect(native).toMatch(/fontSize: 12, lineHeight: 15, letterSpacing: 0\.2, paddingLeft: 4/);
  });
});

describe("(T1431) the © and the scale on one grid, in one row; + / − for wide windows only", () => {
  it("both maps hand MapCredits the row over the foot (footRow of insetBottom), and the web its nav rail's insetLeft", () => {
    expect(web).toContain("row={row}");
    expect(native).toContain("row={row}");
    expect(web).toContain("insetLeft={insetLeft}");
    expect(web).toContain("footRow(insetBottom, NO_ENGINE_CREDITS.logo, !bare && SHOW_SCALE)");
    expect(native).toContain("footRow(insetBottom, engineCredits.logo, !bare && SHOW_SCALE)");
    expect(`${web}${native}`).not.toMatch(/insetCredits/);
  });

  it("the web's scale is on the row's grid: GEOMETRY.scaleLeft is 16, the css reads the row's own number", () => {
    expect(GEOMETRY.scaleLeft).toBe(16);
  });

  it("a phone-wide web map hides MapLibre's + / − (zoomButtons false); wide windows and bare maps keep theirs", () => {
    expect(web).toContain('data-zoom-buttons={zoomButtons ? undefined : "off"}');
    expect(web).toMatch(/zoomButtons = true/);
    expect(css).toMatch(/\[data-zoom-buttons="off"\] \.maplibregl-ctrl-top-right \.maplibregl-ctrl-group \{ display: none; \}/);
  });

  it("the web has no Mapbox logo and no (i): only the phone's Mapbox engine is handed them", () => {
    expect(web).not.toMatch(/logoAt|attributionAt|MAPBOX_LOGO/);
    expect(nativeView).not.toMatch(/logoAt|attributionAt/);
    expect(instance).not.toMatch(/logo|attributionAt/);
  });
});
