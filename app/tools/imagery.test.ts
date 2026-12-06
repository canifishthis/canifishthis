/**
 * THE WEB'S SATELLITE GROUND IS ESRI WORLD IMAGERY, ONLINE-ONLY (owner 2026-10-21, decisions.md), replacing EOX's 10 m
 * 2016 mosaic (the phone's is Mapbox Satellite: `tools/mapbox-imagery.test.ts`). Pinned here, against the style both
 * maps are built from (vitest reads the web's provider, `engine-imagery/index.web.ts`):
 *
 *   - the source: Esri's World_Imagery MapServer tiles, `blankTile=false` (a place with no imagery at a zoom answers
 *     404 and the renderer overzooms the parent, instead of drawing Esri's grey "Map data not yet available" tile),
 *     to Esri's z19;
 *   - its credit is Esri's required wording, the same words the app's credit list uses (`IMAGERY_CREDIT`);
 *   - an ArcGIS Location Platform key, when the build has one, swaps the template whole (`at.imagery`);
 *   - the native style (the phone's composition) carries the provider's credit only while satellite is drawn (the web's
 *     control drops a hidden layer's source by itself: MapLibre lists only sources a visible layer uses);
 *   - the BC 'Access Only' imagery is never referenced.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESRI, IMAGERY, IMAGERY_CREDIT, LICENCE_ROWS } from "@app/core";
import { runtimeStyle } from "@app/map";
import { MAP_STYLE } from "../packages/map/src/style";
import { PMTILES } from "../packages/map/src/tile-access";
import { imageryTiles } from "../packages/map/src/endpoints";
import { nativeStyle } from "../packages/map/src/native-style";
import { mapboxDialect } from "../packages/map/src/native/mapbox/dialect";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ESRI_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
  + "?blankTile=false";
const AT = { atlas: "https://example.invalid/atlas.pmtiles", basemap: "https://example.invalid/basemap.pmtiles" };
type Src = { tiles?: string[]; attribution?: string; maxzoom?: number; tileSize?: number; type?: string };
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("the satellite source", () => {
  it("is Esri World Imagery, to z19, credited as Esri requires — the same source in either composition", () => {
    const web = runtimeStyle(AT, "light", {}, PMTILES).sources.imagery as Src;
    const phone = nativeStyle({ at: AT, theme: "light", view: "plain", basemap: "satellite", gauges: "" }, mapboxDialect)
      .style.sources.imagery as Src;
    const want = { type: "raster", tiles: [ESRI_TILES], tileSize: 256, maxzoom: 19,
                   attribution: 'Powered by <a href="https://www.esri.com">Esri</a> · Source: Esri, Vantor, '
                     + "Earthstar Geographics, and the GIS User Community" };
    expect({ web, phone }).toEqual({ web: want, phone: want });
  });

  it("(T1154) the provider in use is drawn by the style source it names, and its credit is that source's, whole", () => {
    const src = (MAP_STYLE.sources as unknown as Record<string, Src>)[IMAGERY.source];
    expect([IMAGERY.source, text(src!.attribution!)]).toEqual(["imagery", IMAGERY.attribution]);
  });

  it("its map credit and the app's credit line are the same words", () => {
    const style = runtimeStyle(AT, "light", {}, PMTILES).sources.imagery as Src;
    expect(`Satellite imagery: ${text(style.attribution!)}`).toBe(IMAGERY_CREDIT);
  });

  it("a Location Platform key swaps the template whole (EXPO_PUBLIC_ARCGIS_API_KEY); none keeps Esri's own URL", () => {
    expect(imageryTiles(IMAGERY, null)).toBe(ESRI_TILES);
    expect(imageryTiles(IMAGERY, "k-123")).toBe("https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer"
      + "/tile/{z}/{y}/{x}?blankTile=false&token=k-123");
    const keyed = runtimeStyle({ ...AT, imagery: imageryTiles(IMAGERY, "k-123") }, "light", {}, PMTILES).sources.imagery as Src;
    expect(keyed.tiles).toEqual([imageryTiles(IMAGERY, "k-123")]);
  });

  it("EOX and the BC 'Access Only' imagery are gone from the style, the runtime and the app", () => {
    const files = ["app/packages/map/style/layers.source.json", "app/packages/map/style/style.json",
                   "app/packages/map/src/runtime-style.ts", "app/packages/map/src/endpoints.ts", "app/apps/mobile/src/App.tsx",
                   "app/apps/mobile/src/config.ts"];
    expect(files.filter((f) => /eox|openmaps\.gov\.bc\.ca|imagex/i.test(read(f)))).toEqual([]);
  });
});

describe("(T1411) the web stays Esri (the phone: tools/mapbox-imagery.test.ts)", () => {
  it("the provider is Esri, its badge and its one row on the Sources and licences page; Mapbox's row is not listed", () => {
    expect([IMAGERY, IMAGERY.badge, IMAGERY.url]).toEqual([ESRI, "Powered by Esri", null]);
    const keys = LICENCE_ROWS.map((r) => r.k);
    expect([keys.includes("imagery"), keys.includes("imagery_mapbox")]).toEqual([true, false]);
    expect(IMAGERY.probe(ESRI_TILES)).toBe(ESRI_TILES.replace("{z}/{y}/{x}", "0/0/0"));
  });
});

describe("the native style's credit follows the ground drawn", () => {
  const credit = (basemap: "map" | "satellite") =>
    (nativeStyle({ at: AT, theme: "light", view: "plain", basemap, gauges: "" }, mapboxDialect).style.sources.imagery as Src)
      .attribution ?? null;
  it("the provider's credit while satellite is drawn; none on the drawn map", () => {
    expect({ satellite: credit("satellite") !== null, map: credit("map") }).toEqual({ satellite: true, map: null });
  });
});
