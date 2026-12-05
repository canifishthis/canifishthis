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
 * (`web/useInfo.ts`); the phone mounts them as `GeoJSONSource` + `Layer` (`native/maplibre/View.tsx`).
 */
import { ACCESS_CLUSTER_PROPERTIES, accessClusterImage, accessFeatures, accessMarkImage,
         STREAM_MARK_CLUSTER_PROPERTIES, streamMarkClusterText, type AccessPoint, type ReachDraw, type Stem, type StreamMark } from "@app/core";
import { colour } from "./chrome";
import { joinPieces, orientStem, pointAlong, sliceParts } from "./info-geometry";
import { resolveTheme } from "./style";
import type { ReadRange } from "./endpoints";
import { atlasTrace, readSections, type Bbox, type SectionShape } from "./trace-geometry";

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
}

type Pt = [number, number];
type Feature = { type: "Feature"; properties: Record<string, unknown>; geometry: unknown };
export interface InfoCollection { type: "FeatureCollection"; features: Feature[] }
export const EMPTY_INFO: InfoCollection = { type: "FeatureCollection", features: [] };

/** The access source's options: MapLibre clusters marks closer than `clusterRadius` px, below `clusterMaxZoom`. */
export const ACCESS_CLUSTER = { cluster: true, clusterRadius: 30, clusterMaxZoom: 16, clusterProperties: ACCESS_CLUSTER_PROPERTIES };

/** The numbers' source options: numbers that would touch join one badge that says the run ("4–5", core's words). */
export const NUMBER_CLUSTER = { cluster: true, clusterRadius: 24, clusterMaxZoom: 17, clusterProperties: STREAM_MARK_CLUSTER_PROPERTIES };

/**
 * (T1417) `clusterProperties` in the shape the MapLibre NATIVE SDKs both read: per name `[reduce, map]` with the reduce
 * a whole expression over `["accumulated"]` and the cluster's own value, `["+", ["accumulated"], ["get", name]]`. Core
 * writes the short `[operator, map]`; Android takes that, but iOS makes each half an NSExpression, so the bare word "min"
 * became the TEXT "min" and the badge read "min-max". Web (maplibre-gl) takes either.
 */
export function clusterReduceForm(props: Readonly<Record<string, unknown>>): Record<string, unknown[]> {
  const kept = REDUCE_FORMS.get(props);   // the same object each render: the native source is not re-made for a new prop
  if (kept) return kept;
  const out: Record<string, unknown[]> = {};
  for (const [name, spec] of Object.entries(props)) {
    const [op, map] = spec as [unknown, unknown];
    out[name] = typeof op === "string" ? [[op, ["accumulated"], ["get", name]], map] : (spec as unknown[]);
  }
  REDUCE_FORMS.set(props, out);
  return out;
}
const REDUCE_FORMS = new WeakMap<object, Record<string, unknown[]>>();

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
    if (at) numbers.push({ type: "Feature", properties: { n: m.n, label: String(m.n) }, geometry: { type: "Point", coordinates: at } });
  }
  return { reach: { type: "FeatureCollection", features: reach }, numbers: { type: "FeatureCollection", features: numbers } };
}

/**
 * The whole read: the sections out of the atlas at `url` (the same archive and cache the route overlay reads; `read`, a
 * phone's byte-range reader), then `infoData`. Nothing to draw, or no box: empty, with no tile read.
 */
export async function infoOverlay(url: string, p: InfoMapProp, read?: ReadRange):
    Promise<{ reach: InfoCollection; numbers: InfoCollection; missing: number[] }> {
  const ids = infoSections(p);
  if (!ids.length || !p.box || (!p.reach && !p.marks.length)) return { reach: EMPTY_INFO, numbers: EMPTY_INFO, missing: [] };
  const a = atlasTrace(url, read);
  const got = await readSections(ids, [...p.box] as Bbox, a.src, a.cache);
  return { ...infoData(p, got.shapes), missing: got.missing };
}

// ---- the layers ---------------------------------------------------------------------------------------------------------

/** The map glyphs nearest the app's semi-bold (the glyph server's stacks: `Noto Sans Medium`). */
const FONT = ["Noto Sans Medium"];
/** Text sizes, px: the owner reads the card with bad eyes in mind, so never under 12. */
export const INFO_NUMBER_TEXT = 13;

export interface InfoLook {
  reach: { id: string; type: "line"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  numbers: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  access: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
}

/**
 * Every Info mark layer, in this theme: the reach under the numbers; the access marks a source of their own. `images` is the
 * ending of a generated image's name where the engine names them per theme (the phone: `nativeImageName`), else none.
 */
export function infoLayers(theme: string, images = ""): InfoLook {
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
        paint: { "circle-radius": 11, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-number-text", type: "symbol", source: INFO_NUMBER_SOURCE, filter: ["!", isCluster],
        layout: { "text-field": ["get", "label"], "text-font": FONT, "text-size": INFO_NUMBER_TEXT,
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
      { id: "t1332-info-number-cluster", type: "circle", source: INFO_NUMBER_SOURCE, filter: isCluster,
        paint: { "circle-radius": 16, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-number-cluster-text", type: "symbol", source: INFO_NUMBER_SOURCE, filter: isCluster,
        layout: { "text-field": streamMarkClusterText(), "text-font": FONT, "text-size": INFO_NUMBER_TEXT,
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
    ],
    access: [
      { id: "t1332-info-access-dot", type: "symbol", source: INFO_ACCESS_SOURCE, filter: ["!", isCluster],
        layout: { "icon-image": accessMarkImage(images), "icon-anchor": "center", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: {} },
      { id: "t1332-info-access-cluster", type: "symbol", source: INFO_ACCESS_SOURCE, filter: isCluster,
        layout: { "icon-image": accessClusterImage(images), "icon-anchor": "center", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: {} },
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
