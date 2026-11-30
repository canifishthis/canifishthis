/**
 * (T1332 stage C, owner 2026-11-30: positions in 0.11.0) THE ACCESS MARKS ON A WATER'S MAP: public boat launches, docks,
 * marinas and campgrounds, as GeoJSON points the map draws and CLUSTERS (owner: "can we make the icons like on brewster
 * lake not overlap all weird"): MapLibre's GeoJSON clustering joins near marks, and a cluster's badge SAYS WHAT IS IN IT
 * ("3 launches · 1 campground"). The looks' "BC · 3 launches · 1 campground" led with the kinds' map letters (B boat
 * launch, C campground, its legend) — the icons the badge draws — not a source; the source credit goes with an OSM mark
 * (`osm` below), as everywhere an OSM row is shown.
 *
 * THE DATA (lane D, after PR #473): a many-row `access_points` table in the water facts — kind launch | dock | marina |
 * camp, lon / lat at 1e-5 degrees, name, source rec | osm, camp_sites. It is not in the contract yet: `AccessPoint` is
 * that agreed shape, held here until the generated row type replaces it.
 *
 * The cluster's counts are MapLibre's: `ACCESS_CLUSTER_PROPERTIES` (plain JSON expressions, no map import) sums each
 * kind per cluster; `accessClusterWords` words a cluster from those sums.
 */
import { INFO_CARD_WORDS } from "./infoWords";

const AW = INFO_CARD_WORDS.access;

export type AccessKind = "launch" | "dock" | "marina" | "camp";
/** The kinds in the badge's and the legend's order. */
export const ACCESS_KINDS: readonly AccessKind[] = ["launch", "dock", "marina", "camp"];

/** One public access point (the agreed `access_points` row). */
export interface AccessPoint {
  readonly kind: AccessKind;
  readonly lon: number;
  readonly lat: number;
  readonly name: string | null;
  readonly source: "rec" | "osm";
  readonly camp_sites: number | null;
}

/** A mark's properties, as the map layer reads them (`name` and `sites` absent when the data has none). */
export interface AccessMarkProps {
  readonly kind: AccessKind;
  readonly source: "rec" | "osm";
  readonly name?: string;
  readonly sites?: number;
}

export interface AccessFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly {
    readonly type: "Feature";
    readonly geometry: { readonly type: "Point"; readonly coordinates: readonly [number, number] };
    readonly properties: AccessMarkProps;
  }[];
}

/** The water's access points as the map's GeoJSON source. */
export function accessFeatures(points: readonly AccessPoint[]): AccessFeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] as const },
      properties: { kind: p.kind, source: p.source, ...(p.name ? { name: p.name } : {}),
                    ...(p.camp_sites !== null ? { sites: p.camp_sites } : {}) },
    })),
  };
}

/** The cluster property each kind's count is summed into. */
export const ACCESS_CLUSTER_COUNT: Readonly<Record<AccessKind, string>> =
  { launch: "launches", dock: "docks", marina: "marinas", camp: "camps" };

const isKind = (k: AccessKind) => ["case", ["==", ["get", "kind"], k], 1, 0];

/**
 * The GeoJSON source's `clusterProperties`: per kind the marks of it in the cluster, and `osm` 1 when any is an
 * OpenStreetMap mark (its credit is then shown with the map). Plain JSON (MapLibre's [operator, map expression]).
 */
export const ACCESS_CLUSTER_PROPERTIES = {
  launches: ["+", isKind("launch")],
  docks: ["+", isKind("dock")],
  marinas: ["+", isKind("marina")],
  camps: ["+", isKind("camp")],
  osm: ["max", ["case", ["==", ["get", "source"], "osm"], 1, 0]],
} as const;

/** A cluster's sums as the map reports them (`ACCESS_CLUSTER_PROPERTIES`). */
export type AccessClusterCounts = Partial<Readonly<Record<"launches" | "docks" | "marinas" | "camps", number>>>;

/** The kinds a cluster holds, in order: the icons its badge draws. */
export function accessClusterKinds(c: AccessClusterCounts): AccessKind[] {
  return ACCESS_KINDS.filter((k) => (c[ACCESS_CLUSTER_COUNT[k] as keyof AccessClusterCounts] ?? 0) > 0);
}

/** A cluster's badge: what is in it, "3 launches · 1 campground". */
export function accessClusterWords(c: AccessClusterCounts): string {
  return accessClusterKinds(c)
    .map((k) => AW.count[k](c[ACCESS_CLUSTER_COUNT[k] as keyof AccessClusterCounts]!)).join(AW.sep);
}

/** One mark in words (its name, what it is, a campground's sites; † for an OSM mark): "Brewster Lake · campground · 40 sites". */
export function accessMarkWords(p: AccessMarkProps): string {
  const what = AW.kind[p.kind];
  const head = p.name ? [p.name, what] : [what.charAt(0).toUpperCase() + what.slice(1)];
  const sites = p.kind === "camp" && p.sites ? [INFO_CARD_WORDS.tiles.sites(p.sites)] : [];
  return [...head, ...sites].join(AW.sep) + (p.source === "osm" ? ` ${INFO_CARD_WORDS.osmMark}` : "");
}

/** The map card's legend for the kinds shown: a letter-free name per kind ("boat launch", "campground"). */
export function accessLegend(points: readonly AccessPoint[]): { readonly kind: AccessKind; readonly words: string }[] {
  return ACCESS_KINDS.filter((k) => points.some((p) => p.kind === k)).map((k) => ({ kind: k, words: AW.kind[k] }));
}
