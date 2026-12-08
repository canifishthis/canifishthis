/**
 * (T1438, T1439) THE TILE MARKERS, APPLIED TO EVERY ATLAS LAYER IN ONE STEP.
 *
 * The atlas's top tile is z12 (T1438) and holds every feature; two tile properties say what the old ladder drew elsewhere:
 *   `lt`  first drawn at z13 (a small creek, a tiny lake): HIDDEN BELOW z13, so z12 looks as it did (owner 2026-12-06,
 *         "Hide until z13").
 *   `le`  drawn only up to z12 (a lake link through a tiny lake, a z12-only name or depth band): HIDDEN FROM z13, where
 *         the lake and its thread take over (owner 2026-12-07, lake-link option 2).
 * Which source-layer carries which is the tile contract's (`STYLE_META.markers`, written by `tools/build-style.mjs` from
 * `pipeline/deliver/tiles/tile-contract.json`). `withMarkers` ANDs the clauses into the filter of every layer drawing such
 * a source-layer from the atlas archive, the generated ones and the ones `runtimeStyle` builds (selection rings, gear
 * marks, the closed cue, the veil, ...) alike: a mark on a hidden creek is a mark on nothing (T1439 review). The water
 * copy is not the atlas: what it keeps is drawn where the reader kept it.
 *
 * An archive without the markers (z13-top, before T1438) passes every clause: `has` is false on each feature.
 */
import { LADDER_LAST_ZOOM } from "@app/core";
import { STYLE_META } from "./style";
import { ATLAS_SOURCES } from "./sections";

type Marker = "lt" | "le";
const CLAUSE: Record<Marker, unknown[]> = {
  lt: ["any", [">=", ["zoom"], LADDER_LAST_ZOOM], ["!", ["has", "lt"]]],
  le: ["!", ["all", [">=", ["zoom"], LADDER_LAST_ZOOM], ["has", "le"]]],
};

/** The visibility clauses a layer drawing `sourceLayer` from `source` takes ([] for none). */
export function markerClauses(source: string | undefined, sourceLayer: string | undefined): unknown[][] {
  if (source === undefined || sourceLayer === undefined || !ATLAS_SOURCES.includes(source)) return [];
  return (STYLE_META.markers[sourceLayer] ?? []).map((m) => CLAUSE[m]);
}

type Filtered = { source?: string; "source-layer"?: string; filter?: unknown };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `layers` with each atlas layer's marker clauses ANDed into its filter (a clause already there is not added twice). */
export function withMarkers<L>(layers: readonly L[]): L[] {
  return layers.map((layer) => {
    const l = layer as L & Filtered;
    const clauses = markerClauses(l.source, l["source-layer"]);
    if (!clauses.length) return layer;
    const own = l.filter === undefined ? [] : Array.isArray(l.filter) && l.filter[0] === "all" ? l.filter.slice(1) : [l.filter];
    const add = clauses.filter((c) => !own.some((o) => same(o, c)));
    return add.length ? { ...l, filter: ["all", ...own, ...add] } : layer;
  });
}
