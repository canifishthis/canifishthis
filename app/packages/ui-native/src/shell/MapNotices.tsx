/**
 * (T1314, owner 2026-11-30 "A: strip under the search bar") THE MAP'S NOTICES ARE AN OVERLAY, never a row: the run-timing
 * "out of date / could not load" bar, the pair banner and the slow-line bar stand over the map directly under the search bar and
 * take no layout height, so the map never resizes or jumps when one comes or goes. Two at once stack in the one strip.
 */
import { View } from "react-native";
import { GEOMETRY, SCALE_RULER } from "@app/map/geometry";
import type { Palette } from "../theme";
import { NetBanner } from "../NetBanner";
import { TOP_BAR } from "../barParts";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { PairBanner } from "./MapLegend";
import type { MapColouring } from "./useMapColouring";

/** the map's right-hand controls (rail 16 + 44 px wide, with a gap) stay uncovered */
export const CONTROLS_CLEAR = 66;

/**
 * (T1470) where the strip starts under the search bar's edge: below the day chip AND the scale ruler under it (`scaleAt`), so a
 * notice never covers the search row, the day chip or the scale. The same numbers as the corner's (`GEOMETRY`).
 */
export const NOTICES_BELOW_BAR = GEOMETRY.cornerTop + GEOMETRY.dayChip + GEOMETRY.cornerGap
  + SCALE_RULER.line + SCALE_RULER.above + SCALE_RULER.tick + GEOMETRY.cornerGap;

/** (T1637) a desktop's notices start this far right of the map's left edge: past the search field and one more of its edges */
export const noticesBesideSearch = (): number => TOP_BAR.side + TOP_BAR.panel + 2 * TOP_BAR.side;

export function MapNotices({ col, palette, top, left, onNet }: {
  col: MapColouring; palette: Palette; /** the search bar's bottom edge */ top: number; left: number; onNet: () => void;
}) {
  // (T1637, owner 2026-12-19 "slow connection also is badddd on desktop"; picked "B: Card beside search") ON A DESKTOP the slow / offline
  // line is a CARD in the top row, beside the search field (its top, one search-row edge right of it), not a strip across the map
  const desktop = tabsAsRail(useLayoutClass());
  const place = desktop
    ? { left: left + noticesBesideSearch(), right: CONTROLS_CLEAR, top: TOP_BAR.top, alignItems: "flex-start" as const }
    : { left, right: CONTROLS_CLEAR, top };
  return (
    <View testID="map-notices" pointerEvents="box-none" // the right edge stays clear: the zoom buttons and the map rail start under the search bar there
          style={{ position: "absolute", ...place, zIndex: 2 }}>
      <PairBanner col={col} palette={palette} />
      <NetBanner palette={palette} onPress={onNet} card={desktop} />
    </View>
  );
}
