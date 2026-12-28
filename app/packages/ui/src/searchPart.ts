/**
 * (T1810) WHERE A WATER PICKED IN SEARCH OPENS, when it has several parts: its Map, the list of parts open, as a plain link to it
 * lands (T1140), on
 *
 *   the MAIN RIVER'S first part, picked by its own name (owner 2026-12-22: "The first part of the main river, with the list
 *   open"): the Squamish's lowest part in the book is 1.4 km of side channels, closed all year;
 *   the part NEAREST THE TOWN, picked from that town's "Water near" list (owner 2026-12-22: "yes").
 *
 * A water of one part opens as before. Release reads only, no tiles. `@app/ui/searchPart`'s one caller is the opener (`openWater.ts`).
 */
import { nearestPart, type LatLon, type PartShape } from "@app/core";
import type { ItemId } from "@app/data";
import type { NavRows, RegsReads } from "@app/data/regs";
import { liveParts } from "./place";

/** The town whose list a water was picked from, and how far the water is from it (`NearHit.km`). */
export interface FromTown { at: LatLon; km: number }
/** `part` null: the water's own first part. `parts`: the Map's list of parts starts open. */
export interface SearchPart { part: number | null; parts: boolean }

type Reads = Pick<RegsReads, "itemOrd" | "parts" | "partPlaces" | "navRows">;

/** A part as the release draws it: its box, and its ends and middle in a line (core `nearestPart`). */
export function partShape(nav: NavRows, item: string, ix: number): PartShape {
  const g = nav.geo.find((x) => x.partIx === ix);
  if (!g) throw new Error(`search: ${item}'s part ${ix} has no part_geo row`);
  const point = (m: { lon: number; lat: number }): LatLon => ({ lat: m.lat, lon: m.lon });
  return { box: g.box, line: [...nav.marks.filter((m) => m.up.includes(ix)).map(point), { lon: g.mid[0], lat: g.mid[1] },
                              ...nav.marks.filter((m) => m.down === ix).map(point)] };
}

export function searchPartOf(reads: () => Promise<Reads>): (item: ItemId, from: FromTown | null) => Promise<SearchPart> {
  return async (item, from) => {
    const store = await reads();
    const ord = await store.itemOrd(item);
    const live = ord === null ? [] : await liveParts(store, ord);
    if (ord === null || live.length < 2) return { part: null, parts: false };
    // the parts the book answers for; the ones outside B.C. have no key and are never opened on
    const own = live.filter((p) => p.akey !== null).map((p) => p.partIx);
    if (from) {
      const nav = await store.navRows(ord);
      const at = nearestPart(from.at, from.km, own.map((ix) => partShape(nav, item, ix)));
      return { part: at === null ? null : own[at]!, parts: true };
    }
    // a release cut before the place facts cannot say which part is the main river: its first part, as before
    const places = await store.partPlaces(ord);
    return { part: own.find((ix) => places?.parts.get(ix)?.shape === "stem") ?? null, parts: true };
  };
}
