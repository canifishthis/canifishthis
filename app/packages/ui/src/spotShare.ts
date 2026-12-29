/**
 * (T1572, owner 2026-12-14: "share for spots doesnt seem to share actual spo info either") SHARE ON A SPOT'S PAGE sends THE SPOT:
 * a link that holds its place, name, note, parking and water (core `spotLink.ts`, format v1), and, only when the sharer turns on
 * "Include my visits (N)", each visit's day, stars, clarity and notes. The site's `/spot/` page shows it to a reader with no app;
 * the app opens the link and asks to add the spot. The spot is in the link's fragment: nothing is stored on a server. Photos and
 * the frozen day records stay on the phone. A link over `LINK_WARN` characters is said plainly, and the sharer may send the spot
 * without its visits. The press is the one every Share control uses (`useSendLink`).
 */
import { useCallback, useMemo } from "react";
import { LINK_WARN, SITE_ORIGIN, bcFields, mintSpotLink, pad2, type SharedSpot } from "@app/core";
import type { Spot } from "@app/data/spots";
import { useSendLink, type SharePort } from "./share";

/** The spot as a link holds it (`withVisits`: its visits too). Its station: the spot's own gauge, else its latest visit's. */
export function sharedSpotOf(s: Spot, withVisits: boolean): SharedSpot {
  const f = bcFields(s.createdAt);
  const latest = [...s.visits].sort((a, b) => b.visitedAt - a.visitedAt).find((v) => v.reading?.station);
  const station = s.gauge?.station ?? latest?.reading?.station ?? undefined;
  // (T2118) the warning that this water is much smaller than its gauge's river goes along, or the receiver's visits show that river's flow as its own
  const small = !!(s.gauge?.station ? s.gauge.smallWater : latest?.smallWater);
  return {
    lat: s.lat, lon: s.lon, name: s.title || s.waterName || "", note: s.about, date: `${f.year}-${pad2(f.month)}-${pad2(f.day)}`,
    ...(s.parking ? { parking: s.parking } : {}),
    ...(s.item ? { item: s.item } : {}), ...(s.waterName ? { waterName: s.waterName } : {}), ...(station ? { station, ...(small ? { smallWater: true as const } : {}) } : {}),
    visits: withVisits ? s.visits.map((v) => ({ at: v.visitedAt, rating: v.rating, clarity: v.clarity, notes: v.notes })) : [],
  };
}

export const spotShareLink = (s: Spot, withVisits: boolean): string => mintSpotLink(SITE_ORIGIN, sharedSpotOf(s, withVisits));

export interface SpotShare {
  /** send the link; `withVisits` only when the spot has visits and the sharer said so */
  press: (withVisits: boolean) => void;
  said: string | null;
  busy: boolean;
  /** the spot's visits, and whether its link with them is over the warning length (the sharer is told, and may send without) */
  visits: number;
  tooLong: boolean;
}

export function useSpotShare(port: SharePort | null, spot: Spot): SpotShare | null {
  const { said, busy, send } = useSendLink(port);
  const visits = spot.visits.length;
  const tooLong = useMemo(() => visits > 0 && spotShareLink(spot, true).length > LINK_WARN, [spot, visits]);
  const press = useCallback((withVisits: boolean) => { send(spotShareLink(spot, withVisits && visits > 0)); }, [send, spot, visits]);
  if (!port) return null;
  return { press, said, busy, visits, tooLong };
}
