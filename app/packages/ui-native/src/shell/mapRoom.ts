/** (T1532, T1795) THE ROOM OF THE MAP'S FOOT AND TOP, as plain numbers: where the credits stand, how high an open key's popup may grow. `useMapRoom` measures, `MapCard` draws. */
import { createContext } from "react";
import { creditsRowHeight } from "@app/map";
import { MAP_EDGE } from "../theme";

/** the gap between what floats at the map's foot and what stands under or over it */
export const FOOT_ROW_GAP = 8;

/**
 * (T1532; the Mapbox logo stood on the scale bar with the Conditions key open at text 1.3) THE CREDITS' CEILING: the highest the credits
 * row's bottom may stand (dp over the map's foot), so the whole row stays `MAP_EDGE` under the top controls (`scaleFoot`: the search bar,
 * the corner's day chip, the scale). `undefined` until the map's area is measured.
 */
export function creditsCeiling(areaH: number, topControlsFoot: number): number | undefined {
  return areaH > 0 ? Math.max(0, areaH - topControlsFoot - MAP_EDGE - creditsRowHeight()) : undefined;
}

/** the foot's room for what opens in it (`MapCard`), and where it says its heights */
export interface KeyRoom {
  /** told how far the open popup makes the foot taller; null once it is shut */
  readonly onOver?: (h: number | null) => void;
  /** (T2103) told the height of the foot with nothing open: the map's own cover */
  readonly onBody?: (h: number) => void;
  /** (T2023) the most the foot may take of the map, its credits row over it (`ceiling`); absent: not measured */
  readonly overBar?: number;
  /** the same for the key's popup, which stands at the right: where the map is wide enough, past the day chip and the scale at the left */
  readonly overKey?: number;
}
export const KeyRoomContext = createContext<KeyRoom>({});
/**
 * (T1532) the browse map's top controls say where they end, to the shell, for the ceiling: the corner its measured height (`MapScreen`;
 * the scale stands under it, `scaleFoot`), the rail its foot (dp from the map's top; `MapRail`, 0 once gone)
 */
export type MapTopPart = "corner" | "rail";
export const MapTopContext = createContext<((part: MapTopPart, px: number) => void) | undefined>(undefined);
/** (T1532) the foot of the map's top controls: the scale's (under the corner), the rail's, or (T1687) the notices' strip while one is up, whichever is lowest */
export function topControlsFoot(scale: number, railFoot: number, noticesFoot = 0): number { return Math.max(scale, railFoot, noticesFoot); }
