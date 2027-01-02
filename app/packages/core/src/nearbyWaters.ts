/**
 * (T1152, owner 2027-01-01 "B: nearby waters") THE BOX AT THE FOOT OF A WATER'S RULES PAGE: four named waters near it and, on the website,
 * the page of its region. A water's page linked to no other water, so a search engine met each one alone.
 */
import { NEAR_KM, rankNear, type WaterSignals } from "./near";

export const NEARBY_WORDS = {
  title: "Nearby waters",
  region: (n: number) => `All of Region ${n}`,
  /** the first-visit notice's link to the page that lists the regions, and that page's heading */
  regions: "Waters by region",
} as const;

/** How many waters the box names, and how far it looks (km, from the middle of the page's part). */
export const NEARBY = { count: 4, km: NEAR_KM } as const;
/** The website's page of every region. */
export const REGIONS_PATH = "/regions";
/** A region's page on the website: `/region/2`; the book's two halves of Region 7 share one. */
export const regionPath = (n: number): string => `/region/${n}`;

/** One water the box may name. `whole`: the lake it is a part of, or itself; `part`: the part of it that is near, which a press opens. */
export interface NearbyHit { readonly item: string; readonly name: string; readonly kind: string; readonly km: number; readonly whole: string; readonly part: number; readonly signals: WaterSignals }

/**
 * The waters named, most worth a visit first (`rankNear`, the order search lists a town's waters in). Never two of one name, nor one of the
 * page's own name: nothing in the box tells them apart. A lake in several parts is named once.
 */
export function nearbyWaters<T extends NearbyHit>(own: { readonly name: string; readonly whole: string }, hits: readonly T[]): T[] {
  const names = new Set([own.name]), lakes = new Set([own.whole]), out: T[] = [];
  for (const h of rankNear(hits)) {
    if (!h.name || names.has(h.name) || lakes.has(h.whole)) continue;
    names.add(h.name); lakes.add(h.whole); out.push(h);
    if (out.length === NEARBY.count) break;
  }
  return out;
}

/** The region pages of a water's regions as the release writes them ("7a", "7b" are one page), in order. */
export function regionNumbers(regions: readonly string[]): number[] {
  return [...new Set(regions.map((r) => {
    const n = /^([1-8])[ab]?$/i.exec(r)?.[1];
    if (!n) throw new Error(`no region page for "${r}"`);
    return Number(n);
  }))].sort((a, b) => a - b);
}
