/**
 * (T1332 stage C: R3 + M2, owner 2026-11-30) THE INFO CARD'S MAP MARKS: a stream's sea-run reach line (dark where salmon
 * and steelhead both get, light and dashed where only the farther fish goes on), its "Along the river" numbers standing
 * where they are, and a lake's access marks (boat launch, dock, marina, campground) CLUSTERED by MapLibre so they never
 * overlap (owner: "make the icons like on brewster lake not overlap all weird"): each mark is a SOLID ICON, 26 px, no box, in
 * the dock ink with a paper edge (T1401, owner 2026-12-04: a sailboat, an anchor, a tent: `access-icons.ts`, generated images,
 * symbol layers); a cluster is the icons of its kinds side by side in one group and no words (owner 2026-11-30, "C: no words
 * on clusters": they ran off the map); a TAP on a cluster, of access marks or
 * of numbers, zooms the map in to where it splits (`clusterTap`, then the source's own expansion zoom, on both maps).
 *
 * RUNTIME GEOJSON, like the route overlay and the boundary marks (`trace-overlay.ts`, `point-marks.ts`): what they draw is
 * one water's, handed in by the screen, never a tile layer, so they are not in `layers.source.json` (whose layers are the
 * atlas's tile layers, AGENTS 28); their colours are theme TOKENS by name (`color.reach.*`, `color.info.mark*`), resolved
 * here per theme, never a literal. The reach and the numbers are cut out of the tiles' own lines (`info-geometry.ts`).
 *
 * Platform-free (both maps read it): the sources' data and options, and the layers' specs. The web adds them at run time
 * (`web/useInfo.ts`); the phone mounts them as `ShapeSource` + layers (`native/mapbox/View.tsx`).
 */
import { ACCESS_CLUSTER_PROPERTIES, accessClusterImage, accessFeatures, accessMarkImage,
         STREAM_MARK_CLUSTER_PROPERTIES, streamMarkClusterText, type AccessPoint, type ReachDraw, type Stem, type StreamMark } from "@app/core";
import { colour } from "./chrome";
import { joinPieces, orientStem, pointAlong, sliceParts } from "./info-geometry";
import { resolveTheme } from "./style";
import { atlasTrace, readSections, type ArchiveOpener, type Bbox, type SectionShape } from "./trace-geometry";

export const INFO_REACH_SOURCE = "t1332-info-reach";
export const INFO_NUMBER_SOURCE = "t1332-info-numbers";
export const INFO_ACCESS_SOURCE = "t1332-info-access";

/**
 * WHAT A SCREEN HANDS THE MAP (`MapProps.info`): one water's marks. `key` names them: the lines are read out of the tiles
 * again only on a new key. `stem` and `box` say where to read (the main stem mouth first, the water's box).
 */
export interface InfoMapProp {
  key: string;
  box: readonly [number, number, number, number] | null;
  stem: Stem | null;
  /** the R3 line (`reachDraw`): whole sections by id, the cut ones as fraction pieces; null draws none */
  reach: Pick<ReachDraw, "dark" | "light" | "pieces"> | null;
  /** "Along the river"'s numbers placed on the stem */
  marks: readonly StreamMark[];
  /** a lake's access points (`access_points`); null draws none */
  access: readonly AccessPoint[] | null;
  /** (T1536 A) each number's words ("Skutz Falls"), its name on the map from `INFO_NAMES_FROM`; absent: numbers only */
  names?: Readonly<Record<number, string>>;
}

type Pt = [number, number];
type Feature = { type: "Feature"; properties: Record<string, unknown>; geometry: unknown };
export interface InfoCollection { type: "FeatureCollection"; features: Feature[] }
export const EMPTY_INFO: InfoCollection = { type: "FeatureCollection", features: [] };

/** The access source's options: MapLibre clusters marks closer than `clusterRadius` px, below `clusterMaxZoom`. */
export const ACCESS_CLUSTER = { cluster: true, clusterRadius: 36, clusterMaxZoom: 16, clusterProperties: ACCESS_CLUSTER_PROPERTIES };

/** The numbers' source options: numbers that would touch join one badge that says the run ("4–5", core's words). */
export const NUMBER_CLUSTER = { cluster: true, clusterRadius: 24, clusterMaxZoom: 17, clusterProperties: STREAM_MARK_CLUSTER_PROPERTIES };


/** The access marks as their source's data (null or none: an empty collection). */
export const accessData = (points: readonly AccessPoint[] | null | undefined): InfoCollection =>
  (points?.length ? accessFeatures(points) as unknown as InfoCollection : EMPTY_INFO);

/** The sections the reach and the marks stand on: what is read out of the tiles. */
export function infoSections(p: InfoMapProp): number[] {
  const ids = new Set<number>([...(p.stem?.spans.map((s) => s.sid) ?? []), ...(p.reach?.dark ?? []), ...(p.reach?.light ?? []),
                               ...(p.reach?.pieces.map((x) => x.sid) ?? []), ...p.marks.map((m) => m.at.sid)]);
  return [...ids].sort((a, b) => a - b);
}

/**
 * THE REACH LINE AND THE NUMBERS from the sections' shapes (`readSections`): the stem's lines joined and pointed upstream
 * (`orientStem`), a whole section drawn whole, a cut one sliced at its fractions, a number at its point. A section the
 * tiles did not give is not drawn; neither is a number on it (the list keeps it).
 */
export function infoData(p: InfoMapProp, shapes: ReadonlyMap<number, Pick<SectionShape, "lines">>):
    { reach: InfoCollection; numbers: InfoCollection } {
  const spans = p.stem?.spans ?? [];
  const joined = (sid: number): Pt[][] | null => {
    const s = shapes.get(sid);
    const parts = s ? joinPieces(s.lines) : [];
    return parts.length ? parts : null;
  };
  const oriented = orientStem(spans.map((s) => joined(s.sid)), spans.slice(0, -1).map((s, i) => s.hi === spans[i + 1]!.lo));
  const lineOf = new Map<number, Pt[][]>();
  spans.forEach((s, i) => { if (oriented[i]) lineOf.set(s.sid, oriented[i]!); });
  const line = (sid: number): Pt[][] | null => lineOf.get(sid) ?? joined(sid);
  const reach: Feature[] = [];
  const add = (shade: "dark" | "light", parts: Pt[][] | null) => {
    if (parts?.length) reach.push({ type: "Feature", properties: { shade }, geometry: { type: "MultiLineString", coordinates: parts } });
  };
  for (const sid of p.reach?.dark ?? []) add("dark", line(sid));
  for (const sid of p.reach?.light ?? []) add("light", line(sid));
  for (const x of p.reach?.pieces ?? []) {
    const l = line(x.sid);
    if (l) add(x.shade, sliceParts(l, x.from, x.to));
  }
  const numbers: Feature[] = [];
  for (const m of p.marks) {
    const l = line(m.at.sid);
    const at = l ? pointAlong(l, m.at.f) : null;
    if (at) numbers.push({ type: "Feature", properties: { n: m.n, label: String(m.n), name: p.names?.[m.n] ?? "" }, geometry: { type: "Point", coordinates: at } });
  }
  return { reach: { type: "FeatureCollection", features: reach }, numbers: { type: "FeatureCollection", features: numbers } };
}

/**
 * The whole read: the sections out of the atlas at `url` (the same archive and cache the route overlay reads; `open`, a
 * phone's reader through its tile server), then `infoData`. Nothing to draw, or no box: empty, with no tile read.
 */
export async function infoOverlay(url: string, p: InfoMapProp, open?: ArchiveOpener):
    Promise<{ reach: InfoCollection; numbers: InfoCollection; missing: number[] }> {
  const ids = infoSections(p);
  if (!ids.length || !p.box || (!p.reach && !p.marks.length)) return { reach: EMPTY_INFO, numbers: EMPTY_INFO, missing: [] };
  const a = atlasTrace(url, open);
  const got = await readSections(ids, [...p.box] as Bbox, a.src, a.cache);
  return { ...infoData(p, got.shapes), missing: got.missing };
}

/** (T1910) how large the access marks are over a scanned chart, times their own size */
export const ACCESS_OVER_SCAN = 0.5;
// ---- the layers ---------------------------------------------------------------------------------------------------------

/** The map glyphs nearest the app's semi-bold (the glyph server's stacks: `Noto Sans Medium`). */
const FONT = ["Noto Sans Medium"];
/**
 * (T1536 A tuned, owner 2026-12-11 "river icons too big but the lake icons are very small still ... make labels stand out a little better")
 * THE MARKS' SIZES: the "Along the river" numbers 1.2 times their first size (1.5 was too big), the lake's access icons
 * (`INFO_ACCESS_SIZE`), and each number's name on the map from zoom 13, in a heavier halo than the base map's labels.
 */
export const INFO_NUMBER_SCALE = 1.2;
/**
 * (T1744, owner 2026-12-22 "icons are huge? ???", on Kootenay Lake) THE LAKE'S ACCESS ICONS GROW WITH THE ZOOM, in times their drawn size
 * (`ICON_H`): small where a long lake is seen from far out (twice their size covered it), large on a small lake seen close in (they were
 * "very small still" at one size).
 */
export const INFO_ACCESS_SIZE = ["interpolate", ["linear"], ["zoom"], 7, 0.9, 10, 1.1, 13, 1.6];
export const INFO_NAMES_FROM = 13;
/** Text sizes, px: the owner reads the card with bad eyes in mind, so never under 12. */
export const INFO_NUMBER_TEXT = Math.round(13 * INFO_NUMBER_SCALE);
const INFO_WIDE_TEXT = 12;
export const INFO_NAME_TEXT = 14;
const NUMBER_DOT = Math.round(11 * INFO_NUMBER_SCALE), NUMBER_CLUSTER_DOT = Math.round(16 * INFO_NUMBER_SCALE);

export interface InfoLook {
  reach: { id: string; type: "line"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  numbers: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; minzoom?: number; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  access: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; minzoom?: number; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
}

/**
 * Every Info mark layer, in this theme: the reach under the numbers; the access marks a source of their own. `images` is the
 * ending of a generated image's name where the engine names them per theme (the phone: `nativeImageName`), else none.
 */
export function infoLayers(theme: string, images = "", accessScale = 1): InfoLook {
  // (T1910) smaller over a scanned chart: at their own size they hide a bay of it
  const accessSize = accessScale === 1 ? INFO_ACCESS_SIZE : INFO_ACCESS_SIZE.map((v, i) => (i >= 4 && i % 2 === 0 ? (v as number) * accessScale : v));
  const both = colour(theme, "color.reach.both"), farther = colour(theme, "color.reach.farther");
  const casing = colour(theme, "color.reach.casing"), ink = colour(theme, "color.info.mark"), paper = colour(theme, "color.info.mark.text");
  // (T1401) the access marks are icons: their colours (the ink, a possibly private one's brown, the paper edge) are in the images
  const dash = resolveTheme(theme)["dash.reach.farther"] as number[];
  const round = { "line-cap": "round" as const, "line-join": "round" as const };
  const isCluster = ["has", "point_count"];
  return {
    reach: [
      { id: "t1332-info-reach-casing", type: "line", source: INFO_REACH_SOURCE, layout: round,
        paint: { "line-color": casing, "line-width": 8 } },
      { id: "t1332-info-reach-dark", type: "line", source: INFO_REACH_SOURCE, filter: ["==", ["get", "shade"], "dark"], layout: round,
        paint: { "line-color": both, "line-width": 5 } },
      { id: "t1332-info-reach-light", type: "line", source: INFO_REACH_SOURCE, filter: ["==", ["get", "shade"], "light"],
        layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-color": farther, "line-width": 5, "line-dasharray": dash } },
    ],
    numbers: [
      { id: "t1332-info-number-dot", type: "circle", source: INFO_NUMBER_SOURCE, filter: ["!", isCluster],
        paint: { "circle-radius": NUMBER_DOT, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-number-text", type: "symbol", source: INFO_NUMBER_SOURCE, filter: ["!", isCluster],
        layout: { "text-field": ["get", "label"], "text-font": FONT, "text-size": INFO_NUMBER_TEXT,
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
      // (T1536 A) the number's name beside it from `INFO_NAMES_FROM`: ink on a thick paper halo, so it reads over any base map
      { id: "t1536-info-number-name", type: "symbol", source: INFO_NUMBER_SOURCE, filter: ["!", isCluster], minzoom: INFO_NAMES_FROM,
        layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": INFO_NAME_TEXT, "text-anchor": "left",
                  "text-offset": [(NUMBER_DOT + 4) / INFO_NAME_TEXT, 0], "text-max-width": 9, "text-optional": true },
        paint: { "text-color": ink, "text-halo-color": paper, "text-halo-width": 2.5 } },
      { id: "t1332-info-number-cluster", type: "circle", source: INFO_NUMBER_SOURCE, filter: isCluster,
        paint: { "circle-radius": NUMBER_CLUSTER_DOT, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-number-cluster-text", type: "symbol", source: INFO_NUMBER_SOURCE, filter: isCluster,
        // (T2212) two numbers of two digits ("11–20") are wider than the dot at the one size
        layout: { "text-field": streamMarkClusterText(), "text-font": FONT, "text-size": ["case", [">=", ["get", "lo"], 10], INFO_WIDE_TEXT, INFO_NUMBER_TEXT],
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
    ],
    access: [
      { id: "t1332-info-access-dot", type: "symbol", source: INFO_ACCESS_SOURCE, filter: ["!", isCluster],
        layout: { "icon-image": accessMarkImage(images), "icon-size": accessSize, "icon-anchor": "center", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: {} },
      { id: "t1332-info-access-cluster", type: "symbol", source: INFO_ACCESS_SOURCE, filter: isCluster,
        layout: { "icon-image": accessClusterImage(images), "icon-size": accessSize, "icon-anchor": "center", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: {} },
    ],
  };
}

// ---- a tap on a cluster -------------------------------------------------------------------------------------------------

/** A tap on a cluster is asked of a box this wide (px) around the finger: the least a touch target may be (T1401: the icons are drawn smaller than that). */
export const CLUSTER_TAP = 44;

/** The cluster badges' layers, each with its source: a tap on one zooms in to where it splits (owner 2026-11-30, C). */
export const INFO_CLUSTER_LAYERS: Readonly<Record<string, string>> = {
  "t1332-info-access-cluster": INFO_ACCESS_SOURCE,
  "t1332-info-number-cluster": INFO_NUMBER_SOURCE,
};

/** A rendered feature as both maps hand one back from a query (web `queryRenderedFeatures`, the phone's binding). */
interface Rendered {
  readonly layer?: { readonly id?: string };
  readonly properties?: Record<string, unknown> | null;
  readonly geometry?: unknown;
}

/** The cluster a tap hit, from the features under it (the cluster badges' layers only): its source, its id and where it
 *  stands; null when the tap is on no cluster. A phone's query does not say the layer: there `source` names the one asked. */
export function clusterTap(features: readonly Rendered[], source?: string):
    { readonly source: string; readonly clusterId: number; readonly lon: number; readonly lat: number } | null {
  for (const f of features) {
    const src = source ?? (f.layer?.id ? INFO_CLUSTER_LAYERS[f.layer.id] : undefined);
    // a phone's bridge may hand a number as a string (Android sends feature ids that way)
    const raw = f.properties?.cluster_id;
    const id = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
    const g = f.geometry as { readonly type?: string; readonly coordinates?: unknown } | null | undefined;
    const c = g?.type === "Point" && Array.isArray(g.coordinates) ? g.coordinates as readonly unknown[] : null;
    if (src && typeof id === "number" && c && typeof c[0] === "number" && typeof c[1] === "number")
      return { source: src, clusterId: id, lon: c[0], lat: c[1] };
  }
  return null;
}
