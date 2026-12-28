/**
 * (T1314, owner 2026-11-30 "A: strip under the search bar") THE MAP'S NOTICES ARE AN OVERLAY, never a row: the run-timing
 * "out of date / could not load" bar, the ended-rules bar (T1652), the pair banner and the slow-line bar stand over the map directly under the search bar and
 * take no layout height, so the map never resizes or jumps when one comes or goes. Several at once stack in the one strip.
 */
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { GEOMETRY, SCALE_RULER } from "@app/map/geometry";
import type { RegsLapsedMapVM } from "@app/core";
import type { Palette } from "../theme";
import { NetBanner } from "../NetBanner";
import { TOP_BAR } from "../barParts";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { LostMarksBar } from "./LostMarksBar";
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

/** (T1655) a desktop's slow / offline card starts this far right of the map's left edge: past the search field and one more of its edges */
export const noticesBesideSearch = (): number => TOP_BAR.side + TOP_BAR.panel + 2 * TOP_BAR.side;

export function MapNotices({ col, lapsed, palette, top, left, onNet, onHeight }: {
  col: MapColouring; /** (T1652) the ended rules' warning, said only while the map draws the rules */ lapsed: RegsLapsedMapVM | null;
  palette: Palette; /** the search bar's bottom edge */ top: number; left: number; onNet: () => void;
  /** (T1687) the strip's height, 0 with no notice up or no strip: the open key and the credits stay under it (`topControlsFoot`) */
  onHeight?: (h: number) => void;
}) {
  // (T1655, owner 2026-12-19 "slow connection also is badddd on desktop"; picked "B: Card beside search") ON A DESKTOP the slow / offline
  // line is a CARD in the top row, beside the search field (its top, one search-row edge right of it), not a strip across the map; the
  // other notices keep the strip under the search bar
  const desktop = tabsAsRail(useLayoutClass());
  const net = <NetBanner palette={palette} onPress={onNet} card={desktop} />;
  const told = useRef(onHeight);
  told.current = onHeight;
  useEffect(() => () => told.current?.(0), []);
  return (
    <>
      <View testID="map-notices" pointerEvents="box-none" onLayout={(e) => told.current?.(Math.round(e.nativeEvent.layout.height))} // the right edge stays clear: the zoom buttons and the map rail start under the search bar there
            style={{ position: "absolute", left, right: CONTROLS_CLEAR, top, zIndex: 2 }}>
        {lapsed && col.regsDrawn && <RulesLapsedBar vm={lapsed} palette={palette} />}
        <LostMarksBar notices={col.standing.map} onClose={col.standing.close} onRetry={col.runs.problem === "failed" ? { runs: col.runs.again } : {}} palette={palette} />
        <PairBanner col={col} palette={palette} />
        {!desktop && net}
      </View>
      {desktop && (
        <View testID="map-net-notice" pointerEvents="box-none"
              style={{ position: "absolute", left: left + noticesBesideSearch(), right: CONTROLS_CLEAR, top: TOP_BAR.top, zIndex: 2, alignItems: "flex-start" }}>
          {net}
        </View>
      )}
    </>
  );
}
