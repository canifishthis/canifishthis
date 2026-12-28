/**
 * (T424) Web and phone draw the SAME credits and the corners never meet — pinned on the sources: both maps draw the one
 * `MapCredits` from the one look, the web renderer's own attribution control is off (the phone's Mapbox keeps its own (i),
 * T1431, placed by the shell), and (T1431) the scale, the © and Esri's
 * badge stand in the one row over the foot on both, at the narrowest width with Esri's badge showing.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { footRow, GEOMETRY, MAPBOX_LOGO } from "../packages/map/src/chrome";
import { SCALE_RULER } from "../packages/map/src/geometry";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/** (T1433) each map in its own folder: the web's `web/WebMap.tsx`, the phone's shell and the scale bar it draws */
const web = read("packages/map/src/web/WebMap.tsx"),
      native = read("packages/map/src/native/PhoneMap.tsx") + read("packages/map/src/native/ScaleBar.tsx");
/** (T1154, T1433) the native map element itself: the engine's tree (Mapbox's) */
const nativeView = read("packages/map/src/native/mapbox/View.tsx");
const instance = read("packages/map/src/web/useMapInstance.ts"), css = read("packages/map/src/web/controls.css");

describe("web and phone draw the same credits, and the corners never meet (T424)", () => {
  it("both maps draw MapCredits from the same look; the web's own attribution control is off, Mapbox's (i) only where the shell puts it", () => {
    expect(web).toContain("<MapCredits look={{ view, modes, groups, basemap }}");
    expect(native).toContain("<MapCredits look={{ view, modes, groups, basemap }}");
    expect(instance).toMatch(/attributionControl:\s*false/);
    expect(nativeView).toMatch(/attributionEnabled=\{attributionAt !== null\}/);
    // the renderer's own control has no styling left, and nothing but the one component draws an Esri badge
    expect(css).not.toContain(".maplibregl-ctrl-attrib {");
    expect(web).not.toMatch(/IMAGERY\.badge|esri-badge/);
    expect(native).not.toMatch(/IMAGERY\.badge|esri-badge/);
    expect(nativeView).not.toMatch(/IMAGERY\.badge|esri-badge/);
  });

  it("the scale bar is at the TOP under the day chip on both, no box (T1464)", () => {
    expect(instance).toMatch(/ScaleControl\([^)]*\),\s*"top-left"/);
    expect(native).toMatch(/left: place\.left, top: place\.top/);
    expect(native).not.toMatch(/right: 10, bottom: 24/);
    expect(web).toContain('"--map-scale-top": `${scaleAt(insetTop, cornerHeight).top}px`');
    expect(web).toContain('"--map-scale-left": `${scaleAt(insetTop, cornerHeight).left}px`');
    expect(css).toMatch(/\.maplibregl-ctrl-top-left \{ top: var\(--map-scale-top, 60px\);/);
    expect(css).not.toMatch(/maplibregl-ctrl-bottom-left/);
  });

  it("at the narrowest width (320) and wider, on every engine path, the row's furniture ends inside the window (a badge that cannot stands on its own line)", () => {
    const G = GEOMETRY;
    for (const width of [320, 360, 390, 1440]) for (const logo of [false, true]) {
      const row = footRow(0, logo, { width, badge: true });
      expect(row.badgeLeft + G.esriBadgeMax).toBeLessThanOrEqual(width - G.scaleLeft);
      if (row.stacked) {
        // on its own line: from the grid's left edge, clear over the row; the words keep the whole width after the logo
        expect([row.badgeLeft, row.badgeBottom >= row.foot + MAPBOX_LOGO.height]).toEqual([G.scaleLeft, true]);
      } else {
        // beside the badge the words keep at least `wordsMin` to its right
        expect(width - G.right - row.wordsLeft).toBeGreaterThanOrEqual(G.wordsMin);
      }
    }
    // the Mapbox logo + Esri's badge cannot share a 320-wide row; the web (no logo) can
    expect([footRow(0, true, { width: 320, badge: true }).stacked, footRow(0, false, { width: 320, badge: true }).stacked]).toEqual([true, false]);
    // no badge drawn: never stacked
    expect(footRow(0, true, { width: 320 }).stacked).toBe(false);
  });
});

describe("(T1401) the scale's words are 12 px, the floor, on both maps", () => {
  it("the web ruler's font is 12 px and the phone's Text is 12", () => {
    expect(css).toMatch(/\.maplibregl-ctrl-scale \{[^}]*font: 12px\/1 Archivo/);
    // (T1403) the phone's ruler reads its numbers from SCALE_RULER; the web's CSS types the same ones
    expect(native).toMatch(/fontSize: R\.font, lineHeight: R\.line, letterSpacing: R\.track, paddingLeft: R\.padLeft/);
    expect(SCALE_RULER.font).toBe(12);
    const rule = css.match(/\n\.maplibregl-ctrl-scale \{[^}]*\}/)![0];
    expect(rule).toContain(`font: ${SCALE_RULER.font}px/1 Archivo`);
    expect(rule).toContain(`padding: 0 0 5px ${SCALE_RULER.padLeft}px`);
    expect(rule.match(/(\d+(?:\.\d+)?)px (\d+)px no-repeat/g)).toEqual(Array(2).fill(`${SCALE_RULER.rule}px ${SCALE_RULER.tick}px no-repeat`));
    expect(rule).toContain(`100% ${SCALE_RULER.rule}px no-repeat`);
  });
});

describe("(T1431, T1464) the credit words and the scale on one grid; + / − for wide windows only", () => {
  it("both maps hand MapCredits the row at the map's foot, raised over the foot's cards (footRow(creditsBottom, ...), T1497, T1532), and the web its nav rail's insetLeft", () => {
    expect(web).toContain("row={row}");
    expect(native).toContain("row={row}");
    expect(web).toContain("insetLeft={insetLeft}");
    expect(web).toContain("footRow(creditsBottom, NO_ENGINE_CREDITS.logo, { width: mapWidth - insetLeft, badge: badgeShown(basemap), small: !!cornerButton, corner: !!(bare && creditsChip) })");
    expect(native).toContain("footRow(creditsBottom, MAPBOX_CREDITS.logo, { width: windowWidth, badge: badgeShown(basemap), small: !!cornerButton, corner: !!(bare && creditsChip) || !!creditsWindow })");
    // (T1464) the credit words are bare at the foot's right on both: the web's in core's `WEB_CREDIT_LINE_WORDS`, the phone's `mapCreditLine`
    expect(web).toContain("words={printedCreditWeb()}");
    expect(native).toContain("words={printedCredit(basemap)}");
    expect(`${web}${native}`).not.toMatch(/insetCredits/);
  });

  it("the web's scale is on the grid: GEOMETRY.scaleLeft is 16, the css reads the scale's own numbers", () => {
    expect(GEOMETRY.scaleLeft).toBe(16);
  });

  it("a phone-wide web map hides MapLibre's + / − (zoomButtons false); wide windows and bare maps keep theirs", () => {
    expect(web).toContain('data-zoom-buttons={zoomButtons ? undefined : "off"}');
    expect(web).toMatch(/zoomButtons = true/);
    expect(css).toMatch(/\[data-zoom-buttons="off"\] \.maplibregl-ctrl-top-right \.maplibregl-ctrl-group \{ display: none; \}/);
  });

  it("the web has no Mapbox logo and no (i): only the phone's Mapbox engine is handed them", () => {
    expect(web).not.toMatch(/logoAt|attributionAt|MAPBOX_LOGO/);
    expect(nativeView).toMatch(/attributionPosition=\{attributionAt \?\? undefined\}/);
    expect(instance).not.toMatch(/logo|attributionAt/);
  });
});

describe("(T1431 review) the phone's (i) lists the style's source attributions, so the phone's own passes may not touch them", () => {
  // The Mapbox SDK's (i) is the credit button on a Mapbox map: it lists each style source's `attribution`, which
  // `credits.test.ts` proves whole for every look (OpenStreetMap, the Province, ECCC, DFO, the imagery). The phone's own
  // passes after the composition (`native/style.ts`: `phoneFinish`, `mapboxSpelling`, and what they call, all written
  // after `composePhoneStyle`) only readdress tiles, swap image names and respell anchors: one that read or wrote
  // `attribution` could drop a credit unseen by that test. (T1433: these were the engine dialect's own files.)
  it("the phone's own passes read or write no source's attribution", () => {
    const src = readFileSync(new URL("../packages/map/src/native/style.ts", import.meta.url), "utf8");
    const passes = src.slice(src.indexOf("export function areaLayer("));
    for (const f of ["function phoneFinish(", "function mapboxSpelling(", "function mapboxVariableAnchor("])
      expect(passes, f).toContain(f);
    expect(passes).not.toMatch(/attribution/);
  });
});

it("(T1687) the web's + / − wear the rail's hard shadow: MapLibre's own ring is `:not(:empty)`, one step above a plain class", () => {
  expect(css.match(/^\.maplibregl-ctrl-group.*box-shadow.*$/gm)).toEqual([".maplibregl-ctrl-group:not(:empty) { box-shadow: 3px 3px 0 var(--map-shadow); }"]);
});
