/**
 * (T1314, owner 2026-11-30 "A: strip under the search bar") THE MAP'S NOTICES ARE AN OVERLAY, never a row: the run-timing
 * "out of date / could not load" bar, the pair banner and the slow-line bar stand over the map directly under the search bar and
 * take no layout height, so the map never resizes or jumps when one comes or goes. Two at once stack in the one strip.
 */
import { View } from "react-native";
import type { Palette } from "../theme";
import { NetBanner } from "../NetBanner";
import { PairBanner } from "./MapLegend";
import type { MapColouring } from "./useMapColouring";

export function MapNotices({ col, palette, top, left, onNet }: {
  col: MapColouring; palette: Palette; /** the search bar's bottom edge */ top: number; left: number; onNet: () => void;
}) {
  return (
    <View testID="map-notices" pointerEvents="box-none" style={{ position: "absolute", left, right: 0, top, zIndex: 2 }}>
      <PairBanner col={col} palette={palette} />
      <NetBanner palette={palette} onPress={onNet} />
    </View>
  );
}
