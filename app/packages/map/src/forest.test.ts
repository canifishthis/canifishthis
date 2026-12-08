/**
 * (T1443) The forest picture layer: drawn from the app's own archive, right over the basemap's `landuse_park` and under
 * the satellite, with the vector wood's fade; dark greys and dims the one baked file (owner 2026-12-08, option A);
 * nothing drawn or requested without an archive; the basemap's own wood never drawn twice. The baked colour against
 * the flavours' wood: `tools/basemap-filter.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { runtimeStyle } from "./runtime-style";
import { resolveTheme } from "./style";
import { PMTILES } from "./tile-access";
import { FOREST, FOREST_KINDS } from "./forest";

const AT = { atlas: "https://x/atlas.pmtiles", basemap: "https://x/basemap.pmtiles" };
const WITH = { ...AT, forest: "https://x/forest/forest-abc/forest-abc.pmtiles" };
type L = { id: string; type: string; source?: string; filter?: unknown; paint?: Record<string, unknown> };
const ids = (s: { layers: unknown[] }) => (s.layers as L[]).map((l) => l.id);

describe("the forest picture layer", () => {
  for (const theme of ["light", "dark", "cvd"]) {
    it(`sits right over landuse_park and under the satellite and our water (${theme})`, () => {
      const s = runtimeStyle(WITH, theme, {}, PMTILES);
      const order = ids(s);
      expect(order.indexOf(FOREST)).toBe(order.indexOf("landuse_park") + 1);
      expect(order.indexOf(FOREST)).toBeLessThan(order.indexOf("imagery"));
      expect(order.indexOf(FOREST)).toBeLessThan(order.indexOf("water"));
      expect(order.filter((id) => id === FOREST)).toHaveLength(1);
      expect((s.sources as Record<string, unknown>)[FOREST]).toEqual(
        { type: "raster", url: "pmtiles://https://x/forest/forest-abc/forest-abc.pmtiles", tileSize: 256, maxzoom: 10 });
    });
  }

  it("fades in as the vector wood did, and only dark is greyed and dimmed to its flavour's wood", () => {
    const paint = (theme: string) => (runtimeStyle(WITH, theme, {}, PMTILES).layers as L[]).find((l) => l.id === FOREST)!.paint!;
    for (const theme of ["light", "cvd"]) {
      const cover = resolveTheme(theme)["opacity.ground.cover"];
      expect(paint(theme)).toEqual({ "raster-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0, 11, cover],
                                     "raster-saturation": 0, "raster-brightness-max": 1, "raster-fade-duration": 0 });
    }
    const dark = paint("dark");
    expect(dark["raster-opacity"]).toEqual(["interpolate", ["linear"], ["zoom"], 6, 0, 11, 1]);
    expect(dark["raster-saturation"]).toBe(-1);
    // that this lands on dark's own wood from the baked colour: tools/basemap-filter.test.ts (it reads forest.py)
    expect(dark["raster-brightness-max"]).toBeGreaterThan(0);
    expect(dark["raster-brightness-max"]).toBeLessThan(1);
  });

  it("is neither drawn nor requested when the app names no forest archive", () => {
    const s = runtimeStyle(AT, "light", {}, PMTILES);
    expect(ids(s)).not.toContain(FOREST);
    expect(Object.keys(s.sources)).not.toContain(FOREST);
  });

  it("the basemap's own wood and forest are not drawn (the basemap no longer ships them)", () => {
    for (const s of [runtimeStyle(AT, "light", {}, PMTILES), runtimeStyle(WITH, "dark", {}, PMTILES)]) {
      const park = (s.layers as L[]).find((l) => l.id === "landuse_park")!;
      for (const k of FOREST_KINDS) expect(JSON.stringify(park.filter)).not.toContain(`"${k}"`);
    }
  });
});
