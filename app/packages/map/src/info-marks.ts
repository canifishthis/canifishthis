/**
 * (T1332 stage C: R3 + M2, owner 2026-11-30) THE INFO CARD'S MAP MARKS: a stream's sea-run reach line (dark where salmon
 * and steelhead both get, light and dashed where only the farther fish goes on), its "Along the river" numbers standing
 * where they are, and a lake's access marks (boat launch, dock, marina, campground) CLUSTERED by MapLibre so they never
 * overlap (owner: "make the icons like on brewster lake not overlap all weird"): a cluster wears its kinds' letters and
 * says what is in it ("3 launches · 1 campground", @app/core `accessClusterText`, the words `accessClusterWords` says).
 *
 * RUNTIME GEOJSON, like the route overlay and the boundary marks (`trace-overlay.ts`, `point-marks.ts`): what they draw is
 * one water's, handed in by the screen, never a tile layer, so they are not in `layers.source.json` (whose layers are the
 * atlas's tile layers, AGENTS 28); their colours are theme TOKENS by name (`color.reach.*`, `color.info.mark*`), resolved
 * here per theme, never a literal. The reach and the numbers are cut out of the tiles' own lines (`info-geometry.ts`).
 *
 * Platform-free (both maps read it): the sources' data and options, and the layers' specs. The web adds them at run time
 * (`web/useInfo.ts`); the phone mounts them as `GeoJSONSource` + `Layer` (`native/maplibre/View.tsx`).
 */
import { ACCESS_CLUSTER_PROPERTIES, accessClusterLetters, accessClusterText, accessFeatures, accessMarkLetter,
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
export const INFO_LETTER_TEXT = 13;
export const INFO_WORDS_TEXT = 13;

export interface InfoLook {
  reach: { id: string; type: "line"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  numbers: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
  access: { id: string; type: "circle" | "symbol"; source: string; filter?: unknown; layout?: Record<string, unknown>; paint: Record<string, unknown> }[];
}

/** Every Info mark layer, in this theme: the reach under the numbers; the access marks a source of their own. */
export function infoLayers(theme: string): InfoLook {
  const both = colour(theme, "color.reach.both"), farther = colour(theme, "color.reach.farther");
  const casing = colour(theme, "color.reach.casing"), ink = colour(theme, "color.info.mark"), paper = colour(theme, "color.info.mark.text");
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
      { id: "t1332-info-access-dot", type: "circle", source: INFO_ACCESS_SOURCE, filter: ["!", isCluster],
        paint: { "circle-radius": 11, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-access-letter", type: "symbol", source: INFO_ACCESS_SOURCE, filter: ["!", isCluster],
        layout: { "text-field": accessMarkLetter(), "text-font": FONT, "text-size": INFO_LETTER_TEXT,
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
      { id: "t1332-info-access-cluster", type: "circle", source: INFO_ACCESS_SOURCE, filter: isCluster,
        paint: { "circle-radius": 14, "circle-color": ink, "circle-stroke-color": paper, "circle-stroke-width": 2 } },
      { id: "t1332-info-access-cluster-letters", type: "symbol", source: INFO_ACCESS_SOURCE, filter: isCluster,
        layout: { "text-field": accessClusterLetters(), "text-font": FONT, "text-size": INFO_LETTER_TEXT,
                  "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": paper } },
      // what is in it, beside the badge: on whichever side is free, always drawn (a cluster unnamed would be a guess)
      { id: "t1332-info-access-cluster-words", type: "symbol", source: INFO_ACCESS_SOURCE, filter: isCluster,
        layout: { "text-field": accessClusterText(), "text-font": FONT, "text-size": INFO_WORDS_TEXT,
                  "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1.35,
                  "text-justify": "auto", "text-max-width": 14, "text-allow-overlap": true },
        paint: { "text-color": ink, "text-halo-color": paper, "text-halo-width": 2 } },
    ],
  };
}
