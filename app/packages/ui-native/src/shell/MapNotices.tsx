/**
 * (T1314, owner 2026-11-30 "A: strip under the search bar") THE MAP'S NOTICES ARE AN OVERLAY, never a row: the run-timing
 * "out of date / could not load" bar, the ended-rules bar (T1652), the pair banner and the slow-line bar stand over the map directly under the search bar and
 * take no layout height, so the map never resizes or jumps when one comes or goes. Several at once stack in the one strip.
 */
import { View } from "react-native";
import { GEOMETRY, SCALE_RULER } from "@app/map/geometry";
import type { RegsLapsedMapVM } from "@app/core";
import type { Palette } from "../theme";
import { NetBanner } from "../NetBanner";
import { PairBanner } from "./MapLegend";
import { RulesLapsedBar } from "./RulesLapsedBar";
import type { MapColouring } from "./useMapColouring";

/** the map's right-hand controls (rail 16 + 44 px wide, with a gap) stay uncovered */
export const CONTROLS_CLEAR = 66;

/**
 * (T1470) where the strip starts under the search bar's edge: below the day chip AND the scale ruler under it (`scaleAt`), so a
 * notice never covers the search row, the day chip or the scale. The same numbers as the corner's (`GEOMETRY`).
 */
export const NOTICES_BELOW_BAR = GEOMETRY.cornerTop + GEOMETRY.dayChip + GEOMETRY.cornerGap
  + SCALE_RULER.line + SCALE_RULER.above + SCALE_RULER.tick + GEOMETRY.cornerGap;

export function MapNotices({ col, lapsed, palette, top, left, onNet }: {
  col: MapColouring; /** (T1652) the ended rules' warning, said only while the map draws the rules */ lapsed: RegsLapsedMapVM | null;
  palette: Palette; /** the search bar's bottom edge */ top: number; left: number; onNet: () => void;
}) {
  return (
    <View testID="map-notices" pointerEvents="box-none" // the right edge stays clear: the zoom buttons and the map rail start under the search bar there
          style={{ position: "absolute", left, right: CONTROLS_CLEAR, top, zIndex: 2 }}>
      {lapsed && col.regsDrawn && <RulesLapsedBar vm={lapsed} palette={palette} />}
      <PairBanner col={col} palette={palette} />
      <NetBanner palette={palette} onPress={onNet} />
    </View>
  );
}
