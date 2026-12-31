/**
 * (T1910) A SCANNED DEPTH CHART LAID ON THE MAP (`MapProps.scan`): what is drawn for it and what of the map's own look steps back, one
 * rule for both engines. The web writes it on the live map (`web/useScan.ts`); a phone into the style it is handed (`native/style.ts`).
 *
 *   white paper on    the sheet as it is printed: a white page, black ink. Nothing of the map lies over it.
 *   white paper off   the ink alone over the app's depth colours. The land goes pale and the lake's own outline goes, so the ink is
 *                     the darkest thing on the map; in the dark theme the ink is turned white and the depth colours dimmed under it.
 *
 * Either way the lake's outline lies over the ink, thin and see-through, so the edge is easy to see and the ink still reads (the owner's pick,
 * 2026-12-31); the map's own are under the paper or gone. The app's own depth lines and every word go too: two sets of lines and numbers on one lake cannot be read.
 */
import type { SheetCorners } from "@app/core";
import { ringPaint, SELECTION_RINGS } from "./paint";
import { resolveTheme } from "./style";

export interface MapScan {
  /** a new key for another chart */
  readonly key: string;
  /** the page's picture (`map/<sheet>.webp`: ink with a white edge, the paper see-through): an https or a file address */
  readonly image: string;
  /** the same page small and bold (`far/<sheet>.webp`): drawn while the sheet is small on the screen, where the fine ink would break into dots */
  readonly far: string;
  readonly corners: SheetCorners;
  /** the page's white ground */
  readonly paper: boolean;
}

/** its sources and layers, named once */
export const SCAN_SOURCE = "scan", SCAN_FAR_SOURCE = "scan-far", SCAN_PAPER_SOURCE = "scan-paper";
export const SCAN_LAYERS = { veil: "scan-veil", dim: "scan-dim", paper: "scan-paper", far: "scan-far", ink: "scan-ink", shore: "scan-shore", marsh: "scan-shore-wetland" } as const;
/** the first water layer: the veil lies under it, over the land */
export const SCAN_VEIL_UNDER = "wetland";
/** the app's depth lines */
const DEPTH_LINES: readonly string[] = ["contour", "contour_index"];
/** the lake's own outline and its ring: they would cover the ink (`SHORE_PX`) */
const SHORE: readonly string[] = ["lake__edge", ...Object.values(SELECTION_RINGS)];

export interface ScanLayer { readonly id: string; readonly type: "raster" | "fill" | "background" | "line"; readonly source?: string; readonly "source-layer"?: string; readonly layout?: Record<string, unknown>; readonly minzoom?: number; readonly maxzoom?: number; readonly paint: Record<string, unknown> }
export interface ScanLook {
  /** layers of the map that are not drawn while the chart is on */
  readonly hide: readonly string[];
  readonly sources: Readonly<Record<string, Record<string, unknown>>>;
  /** in drawing order; `under`: just below that layer, else on top (below the marks a map adds itself) */
  readonly layers: readonly { readonly layer: ScanLayer; readonly under?: string }[];
}

/** the outline over the chart: its width in px, and how much of it is seen, so the chart's own shore reads through it */
const SHORE_PX = 2, SHORE_OPACITY = 0.5;
/** the sheet's width on the screen, px, from which the fine picture is drawn */
const FINE_FROM = 700;
/** (T1910) a screen of one dot a pixel: the engine shrinks a picture without averaging, and there the 3,600 dots of the fine one lose more lines; the bold one is 1,000 dots wide */
const FINE_FROM_COARSE = 1000;
const fineFrom = () => { const d = (globalThis as { devicePixelRatio?: unknown }).devicePixelRatio; return typeof d === "number" && d < 1.5 ? FINE_FROM_COARSE : FINE_FROM; };
/** The zoom at which the sheet is that wide (a 512 px world at zoom 0). */
export function scanFineZoom([a, b]: SheetCorners): number {
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI);
  return Math.log2(fineFrom() / (512 * Math.hypot((b[0] - a[0]) / 360, y(b[1]) - y(a[1]))));
}

/** `layers`: the map's own, as its style has them (the marks added at run time are the caller's to keep on top). */
export function scanLook(layers: readonly { readonly id: string; readonly type: string }[], scan: MapScan, theme: string): ScanLook {
  const T = resolveTheme(theme), ground = T["color.veil"], dim = Number(T["opacity.scan.dim"]), light = dim > 0;
  const hide = layers.filter((l) => l.type === "symbol" || DEPTH_LINES.includes(l.id) || (!scan.paper && SHORE.includes(l.id))).map((l) => l.id);
  const page = [...scan.corners, scan.corners[0]].map((p) => [...p]);
  const over: { layer: ScanLayer; under?: string }[] = scan.paper
    ? [{ layer: { id: SCAN_LAYERS.paper, type: "fill", source: SCAN_PAPER_SOURCE, paint: { "fill-color": T["color.scan.paper"], "fill-antialias": true } } }]
    : [{ layer: { id: SCAN_LAYERS.veil, type: "background", paint: { "background-color": ground, "background-opacity": T["opacity.scan.veil"] } }, under: SCAN_VEIL_UNDER },
       ...(light ? [{ layer: { id: SCAN_LAYERS.dim, type: "background" as const, paint: { "background-color": ground, "background-opacity": dim } } }] : [])];
  const place = scan.corners.map((p) => [...p]), fine = scanFineZoom(scan.corners);
  const paint = { "raster-fade-duration": 0, ...(light && !scan.paper ? { "raster-brightness-min": 1, "raster-brightness-max": 0 } : {}) };
  return {
    hide,
    sources: {
      ...(scan.paper ? { [SCAN_PAPER_SOURCE]: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [page] } } } } : {}),
      [SCAN_SOURCE]: { type: "image", url: scan.image, coordinates: place },
      [SCAN_FAR_SOURCE]: { type: "image", url: scan.far, coordinates: place },
    },
    layers: [...over, { layer: { id: SCAN_LAYERS.far, type: "raster", source: SCAN_FAR_SOURCE, maxzoom: fine, paint } },
             { layer: { id: SCAN_LAYERS.ink, type: "raster", source: SCAN_SOURCE, minzoom: fine, paint } },
             ...([[SCAN_LAYERS.shore, "lake"], [SCAN_LAYERS.marsh, "wetland"]] as const).map(([id, sourceLayer]) => ({   // a few charted lakes are filed as wetlands
               layer: { id, type: "line" as const, source: "atlas", "source-layer": sourceLayer, layout: { "line-join": "round" }, paint: ringPaint(T, SHORE_PX, SHORE_OPACITY) } }))],
  };
}
