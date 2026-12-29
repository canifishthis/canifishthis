/**
 * (T1572) A SPOT FROM A SHARE LINK, saved as the reader's own once they said yes: the sender's place, name, note, parking and
 * water, made today (`createdAt` is when it was added HERE, not the sender's day: that day is shown on the sheet, not kept).
 * The water: its durable id (only if this app reads it as one) and name, and the gauge station that speaks for it, so a visit
 * added later reads conditions. The panel and the route (frozen section data) are not in a link: `members` and `trace` null. (T2118) Whether the
 * water is much smaller than that gauge's river is in it, and `smallText`, the release's sentence, is kept with the gauge for every visit.
 * Visits (when the sharer sent them) are the sender's day, stars, clarity and notes ONLY: their reading, weather, panel and route are null
 * (never faked), and their week before is absent, so the refresh the app already runs fills the weather and the week from history;
 * what it cannot know stays null. No photos, no folder: the link has none.
 */
import { now as clockNow, sharedName, type SharedSpot } from "@app/core";
import { isItemId } from "../itemId";
import type { Spot, Visit } from "./model";

const rand = () => Math.random().toString(36).slice(2, 8);

export function spotFromSharedLink(s: SharedSpot, now: number = clockNow(), id: () => string = () => `spot_${now.toString(36)}_${rand()}`,
                                   smallText: string | null = null): Spot {
  if (s.smallWater && !smallText) throw new Error("a shared spot carries the small-water warning and its sentence was not read");
  const visits: Visit[] = s.visits.map((v, i) => ({
    id: `visit_${now.toString(36)}_${i}_${rand()}`, visitedAt: v.at, createdAt: now, notes: v.notes, photos: [],
    rating: v.rating, clarity: v.clarity, reading: null, weather: null, trace: null, panel: null,
    // the refresh fills "Flow that day" from the same gauge
    ...(s.smallWater && smallText ? { smallWater: smallText } : {}),
  })).sort((a, b) => a.visitedAt - b.visitedAt);
  return {
    id: id(), createdAt: now, updatedAt: now, lat: s.lat, lon: s.lon,
    item: s.item && isItemId(s.item) ? s.item : null, waterName: s.item && isItemId(s.item) ? s.waterName ?? null : null,
    title: s.name, about: s.note, ...(s.parking ? { parking: s.parking } : {}), folder: null, visits,
    gauge: { members: null, station: s.station ?? null, trace: null, ...(s.smallWater && smallText ? { smallWater: smallText } : {}) },
  };
}

/** A saved spot with the same name at the same place (about 30 m): importing the link again would make a twin. (T1838) The names are compared as
 *  a link carries them (`sharedName`): a long name is cut there, and an emoji made of several loses its joiners. */
export function hasSameSpot(saved: readonly Pick<Spot, "title" | "lat" | "lon">[], s: Pick<SharedSpot, "name" | "lat" | "lon">): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.0003;
  return saved.some((x) => sharedName(x.title).toLowerCase() === sharedName(s.name).toLowerCase() && near(x.lat, s.lat) && near(x.lon, s.lon));
}
