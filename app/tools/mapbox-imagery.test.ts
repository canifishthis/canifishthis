/**
 * (T1411) A MAPBOX PHONE BUILD'S SATELLITE: Mapbox Satellite (`mapbox://mapbox.satellite`), credited to Mapbox / Maxar,
 * never Esri (owner on build 51: "why does the satellite on mapbox build still say powered by esri?"). Metro hands a
 * Mapbox phone bundle `core/src/engine-imagery/mapbox.ts` (`apps/mobile/map-engine.js` `engineResolver`, held by
 * `tools/map-engine.test.ts`); here vitest makes the same swap, and every reader of the provider in use is read.
 * The web and a MapLibre phone build (Esri, unchanged) are `tools/imagery.test.ts`.
 */
import { describe, expect, it, vi } from "vitest";
import { IMAGERY, IMAGERY_CREDIT, LICENCE_ROWS, MAPBOX, MENU_WORDS } from "@app/core";
import { runtimeStyle } from "@app/map";
import { PMTILES } from "../packages/map/src/tile-access";
import { imageryTiles } from "../packages/map/src/endpoints";
import { nativeStyle } from "../packages/map/src/native-style";
import { mapboxDialect } from "../packages/map/src/native/mapbox/dialect";
import { IMAGERY_LINE, linkAt, partsText } from "../packages/map/src/credits";

vi.mock("../packages/core/src/engine-imagery/index.ts", async () => await import("../packages/core/src/engine-imagery/mapbox.ts"));
// the Mapbox dialect's tile server module, faked as `tools/style-golden.test.ts` fakes it (archives are not read here)
vi.mock("expo", () => ({ requireNativeModule: () => ({ archive: (path: string) => ({ url: `http://127.0.0.1:8123/${path}.json`, tag: 1 }) }) }));

const AT = { atlas: "https://example.invalid/atlas.pmtiles", basemap: "https://example.invalid/basemap.pmtiles" };
const WORDS = "© Mapbox © OpenStreetMap © Maxar · Improve this map";
type Src = { tiles?: string[]; url?: string; attribution?: string; tileSize?: number; type?: string };

describe("(T1411) a Mapbox phone build's satellite is Mapbox's", () => {
  it("the provider in use is Mapbox Satellite: no Esri badge, its own credit row", () => {
    expect(IMAGERY).toBe(MAPBOX);
    expect([IMAGERY.id, IMAGERY.url, IMAGERY.badge, IMAGERY.credit, IMAGERY.attribution])
      .toEqual(["mapbox", "mapbox://mapbox.satellite", null, "imagery_mapbox", WORDS]);
    expect(IMAGERY_CREDIT).toBe(`Satellite imagery: ${WORDS}`);
  });
  it("the credits card's Imagery line names Mapbox / Maxar, linked as Mapbox's attribution guide asks", () => {
    expect(partsText(IMAGERY_LINE.parts)).toBe(WORDS);
    expect(IMAGERY_LINE.parts.filter((p) => typeof p !== "string").map((p) => typeof p !== "string" && p.href)).toEqual([
      "https://www.mapbox.com/about/maps", "https://www.openstreetmap.org/copyright", "https://www.maxar.com/",
      "https://apps.mapbox.com/feedback/#/{lng}/{lat}/{zoom}"]);
    // (T1411 review) the feedback link names the map's place when opened, as Mapbox's guide asks of a phone map
    const improve = IMAGERY_LINE.parts.find((p) => typeof p !== "string" && p.text === "Improve this map");
    const href = typeof improve === "string" || !improve ? "" : improve.href;
    expect(linkAt(href, { lon: -121.95123456, lat: 49.2, zoom: 11.456 })).toBe("https://apps.mapbox.com/feedback/#/-121.95123/49.20000/11.46");
    expect(linkAt(href, null)).toBe("https://apps.mapbox.com/feedback/");
    expect(linkAt("https://www.maxar.com/", { lon: 1, lat: 2, zoom: 3 })).toBe("https://www.maxar.com/");
  });
  it("the Sources and licences page lists Mapbox's satellite row and not Esri's; no row or Sources line says Esri", () => {
    const keys = LICENCE_ROWS.map((r) => r.k);
    expect([keys.includes("imagery_mapbox"), keys.includes("imagery")]).toEqual([true, false]);
    expect(LICENCE_ROWS.filter((r) => /esri/i.test(JSON.stringify(r)))).toEqual([]);
    expect(JSON.stringify(MENU_WORDS)).not.toMatch(/esri/i);
  });
  it("the tiles are Mapbox's TileJSON url, never an ArcGIS key; the probe asks Mapbox's host (the JS holds no token)", () => {
    expect(imageryTiles(IMAGERY, null)).toBe("mapbox://mapbox.satellite");
    expect(() => imageryTiles(IMAGERY, "k-123")).toThrow('imagery provider "mapbox" takes no key');
    expect(IMAGERY.probe("mapbox://mapbox.satellite")).toBe("https://api.mapbox.com/");
  });
  it("the phone's style reads it by url (no Esri template), credited while satellite is drawn and not on the map", () => {
    const src = (basemap: "map" | "satellite") => nativeStyle({ at: { ...AT, imagery: imageryTiles(IMAGERY, null) },
      theme: "light", view: "plain", basemap, gauges: "" }, mapboxDialect).style.sources.imagery as Src;
    expect(src("satellite")).toEqual({ type: "raster", url: "mapbox://mapbox.satellite", tileSize: 256, maxzoom: 19, attribution: WORDS });
    expect(src("map").attribution).toBeUndefined();
    // whatever template was handed in, the source is Mapbox's url
    expect((runtimeStyle(AT, "light", {}, PMTILES).sources.imagery as Src).url).toBe("mapbox://mapbox.satellite");
  });
});
