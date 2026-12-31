/** (T1910) a scanned depth chart on the map: what is drawn for it and what steps back, and the same in the phone's style. */
import { describe, expect, it, vi } from "vitest";
import { nativeStyle } from "./native/style";
import { RING_PX, ringPaint } from "./paint";
import { runtimeStyle } from "./runtime-style";
import { PMTILES } from "./tile-access";
import { SCAN_LAYERS, SCAN_VEIL_UNDER, scanFineZoom, scanLook, type MapScan } from "./scan";
import { NO_VALUES, resolveTheme } from "./style";

const Q = [[-120, 50.01], [-119.98, 50.01], [-119.98, 50], [-120, 50]] as const;
const SCAN: MapScan = { key: "00000001", image: "https://x/map/00000001.webp", far: "https://x/far/00000001.webp", corners: Q, paper: true };
const WHITE = resolveTheme("light")["color.ui.card"];
const BARE = { ...SCAN, paper: false };
type Top = ReturnType<typeof scanLook>["layers"][number];
type L = { id: string; type: string; layout?: { visibility?: string }; paint?: Record<string, unknown> };
const own = (runtimeStyle({ atlas: "a", basemap: "b", outside: "c", assets: "https://x/" } as never, "light", { type: "FeatureCollection", features: [] } as never, PMTILES) as unknown as { layers: L[] }).layers;
const ids = (l: ReturnType<typeof scanLook>) => l.layers.map((x) => x.layer.id);

describe("what is drawn", () => {
  it("white paper: a white page under the ink; every word and the app's depth lines go, the lake's outline stays", () => {
    const l = scanLook(own, SCAN, "light");
    expect(ids(l)).toEqual([SCAN_LAYERS.paper, SCAN_LAYERS.far, SCAN_LAYERS.ink, SCAN_LAYERS.shore, SCAN_LAYERS.marsh]);
    expect(l.layers[0]!.layer.paint["fill-color"]).toBe(WHITE);
    expect(own.filter((x) => x.type === "symbol").every((x) => l.hide.includes(x.id))).toBe(true);
    expect(l.hide).toEqual(expect.arrayContaining(["contour", "contour_index"]));
    expect(l.hide).not.toContain("lake__edge");
  });
  it("no paper: the land pale under the water, the lake's outline gone", () => {
    const l = scanLook(own, BARE, "light");
    expect(ids(l)).toEqual([SCAN_LAYERS.veil, SCAN_LAYERS.far, SCAN_LAYERS.ink, SCAN_LAYERS.shore, SCAN_LAYERS.marsh]);
    expect(l.layers[0]!.under).toBe(SCAN_VEIL_UNDER);
    expect(own.some((x) => x.id === SCAN_VEIL_UNDER)).toBe(true);
    expect(l.hide).toContain("lake__edge");
  });
  it("the dark theme turns the bare ink white and dims the depth colours; a white page keeps its black ink", () => {
    const bare = scanLook(own, BARE, "dark"), page = scanLook(own, SCAN, "dark");
    expect(ids(bare)).toEqual([SCAN_LAYERS.veil, SCAN_LAYERS.dim, SCAN_LAYERS.far, SCAN_LAYERS.ink, SCAN_LAYERS.shore, SCAN_LAYERS.marsh]);
    expect(bare.layers[3]!.layer.paint).toEqual({ "raster-fade-duration": 0, "raster-brightness-min": 1, "raster-brightness-max": 0 });
    expect(page.layers[2]!.layer.paint).toEqual({ "raster-fade-duration": 0 });
    expect(page.layers[0]!.layer.paint["fill-color"]).toBe(WHITE);
  });
  it.each(["light", "dark"])("the opened lake's outline is on top of the ink, thin and see-through, shown for the same water as the map's own ring (%s)", (theme) => {
    for (const scan of [SCAN, BARE]) {
      const [top, marsh] = scanLook(own, scan, theme).layers.slice(-2) as [Top, Top], ring = ringPaint(resolveTheme(theme));
      expect(top.under).toBeUndefined();
      expect(top.layer).toMatchObject({ id: SCAN_LAYERS.shore, type: "line", source: "atlas", "source-layer": "lake" });
      expect(marsh.layer).toEqual({ ...top.layer, id: SCAN_LAYERS.marsh, "source-layer": "wetland" });
      expect(top.layer.paint["line-color"]).toEqual(ring["line-color"]);
      expect(top.layer.paint["line-width"]).toBeLessThan(RING_PX);
      const shown = JSON.stringify(top.layer.paint["line-opacity"]);
      expect(shown).toContain('["*",0.5,');
      expect(shown.replace(/\["\*",0\.5,(\["case".*?\])\]/g, "$1")).toBe(JSON.stringify(ring["line-opacity"]));
    }
  });
  it("the bold small page is drawn until the sheet is 700 px wide, then the fine one, never both", () => {
    const [, far, ink] = scanLook(own, SCAN, "light").layers.map((x) => x.layer), z = scanFineZoom(Q);
    expect([far!.maxzoom, ink!.minzoom]).toEqual([z, z]);
    expect(512 * 2 ** z * (0.02 / 360)).toBeCloseTo(700, 6);
    vi.stubGlobal("devicePixelRatio", 1);                       // a computer's plain screen: the fine page would lose its thin lines there
    expect(512 * 2 ** scanFineZoom(Q) * (0.02 / 360)).toBeCloseTo(1000, 6);
    vi.stubGlobal("devicePixelRatio", 2.625);
    expect(scanFineZoom(Q)).toBe(z);
    vi.unstubAllGlobals();
  });
});

describe("the phone's style", () => {
  const AT = { atlas: "file:///d/a.pmtiles", basemap: "file:///d/b.pmtiles", outside: "file:///d/o.geojson", assets: "file:///d/assets/" };
  const make = (scan: MapScan | null, theme = "light") => nativeStyle({ at: AT, theme, view: "plain", modes: {}, hide: [], groups: {}, basemap: "map",
    gauges: '{"type":"FeatureCollection","features":[]}', values: NO_VALUES, scan }).style as unknown as { layers: L[]; sources: Record<string, { url?: string }> };
  it("holds the chart on top, its veil under the water, and hides the words", () => {
    const s = make(BARE), at = (id: string) => s.layers.findIndex((l) => l.id === id);
    // over it the lake's outline, then only the two empty layers that carry the map credits
    expect(s.layers.slice(at(SCAN_LAYERS.ink) + 1).map((l) => l.id)).toEqual([SCAN_LAYERS.shore, SCAN_LAYERS.marsh, "credit-ground-basemap", "credit-ground-atlas"]);
    expect(at(SCAN_LAYERS.veil)).toBe(at(SCAN_VEIL_UNDER) - 1);
    expect(s.sources.scan!.url).toBe(BARE.image);
    expect(s.layers.filter((l) => l.type === "symbol").every((l) => l.layout?.visibility === "none")).toBe(true);
  });
  it("without a chart holds nothing of it", () => {
    expect(JSON.stringify(make(null))).not.toContain("scan-");
  });
});
