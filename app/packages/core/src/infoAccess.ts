/**
 * (T1332 stage C, owner 2026-11-30: positions in 0.11.0) THE ACCESS MARKS ON A WATER'S MAP: public boat launches, docks,
 * marinas and campgrounds, as GeoJSON points the map draws and CLUSTERS (owner: "can we make the icons like on brewster
 * lake not overlap all weird"): MapLibre's GeoJSON clustering joins near marks, and a cluster's badge SAYS WHAT IS IN IT
 * ("3 launches · 1 campground"). The looks' "BC · 3 launches · 1 campground" led with the kinds' map letters (B boat
 * launch, C campground, its legend) — the icons the badge draws — not a source; the source credit goes with an OSM mark
 * (`osm` below), as everywhere an OSM row is shown.
 *
 * THE DATA (lane D, after PR #473): a many-row `access_points` table in the water facts — kind launch | dock | marina |
 * camp, lon / lat at 1e-5 degrees, name, source rec | osm, camp_sites. `AccessPoint` IS the contract's generated row
 * (`AccessPointsRow`): one shape, typed once (AGENTS 40).
 *
 * POSSIBLY PRIVATE (T1354, owner 2026-11-30): an OSM launch, dock or marina next to private land is a row flagged
 * `possibly_private`. It is never marked on the map (the map shows public access) and never counted; the card says it in
 * one plain line (`possiblyPrivateLine`).
 *
 * The cluster's counts are MapLibre's: `ACCESS_CLUSTER_PROPERTIES` (plain JSON expressions, no map import) sums each
 * kind per cluster, and the badge wears the letters of the kinds in it ("BC"). (Owner 2026-11-30, "C: no words on
 * clusters": the words beside a cluster ran off the map; a tap on a cluster zooms in until its marks separate.)
 */
import { INFO_CARD_WORDS } from "./infoWords";
import type { AccessPointsRow } from "./waterFacts.generated";

const AW = INFO_CARD_WORDS.access;

/** One public access point: the water facts' `access_points` row. */
export type AccessPoint = AccessPointsRow;
export type AccessKind = AccessPoint["kind"];
/** The kinds in the badge's and the legend's order. */
export const ACCESS_KINDS: readonly AccessKind[] = ["launch", "dock", "marina", "camp"];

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

/**
 * The access points a water's map marks: a LAKE's public points (`possibly_private` ones are said in words, never
 * marked). Null for any other water or when the release has no positions: no marks, as before.
 */
export function infoMapAccess(kind: string | null, points: readonly AccessPoint[] | null): readonly AccessPoint[] | null {
  if (kind !== "lake" || points === null) return null;
  return points.filter((p) => !p.possibly_private);
}

/**
 * The one line for a water's possibly private points (T1354): "A boat launch here is next to private land. It may be
 * private." / "2 boat launches and 1 marina here are next to private land. They may be private."; null when it has none.
 * The words are OpenStreetMap's: the caption it goes in ends with the OSM credit.
 */
export function possiblyPrivateLine(points: readonly AccessPoint[] | null | undefined): string | null {
  const flagged = (points ?? []).filter((p) => p.possibly_private);
  if (!flagged.length) return null;
  const PP = AW.possiblyPrivate;
  if (flagged.length === 1) return PP.one(AW.kind[flagged[0]!.kind]);
  const counts = ACCESS_KINDS.map((k) => [k, flagged.filter((p) => p.kind === k).length] as const)
    .filter(([, n]) => n > 0).map(([k, n]) => PP.count[k](n));
  return PP.many(counts);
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
