/**
 * (T1820) THE MAP SAYS WHAT IT DOES NOT SHOW: DFO's closures (a closed river then looks open) and the bait ban and fly-only marks, while
 * their files are lost or DFO was last checked too long ago (`useMapColouring`). In the map's notices, and as a row over a water's own map.
 */
import { View } from "react-native";
import { DFO_GAP_WORDS, dfoGapMap, type DfoGap } from "@app/core";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function LostMarksBar({ dfo, gear, palette, row = false }: {
  dfo: DfoGap | null; gear: boolean; palette: Palette; /** over a water's own map: the screen's width */ row?: boolean;
}) {
  const lines = [...(dfo ? [dfoGapMap(dfo)] : []), ...(gear ? [DFO_GAP_WORDS.map.gear] : [])];
  if (!lines.length) return null;
  return (
    <View testID="lost-marks" accessibilityRole="alert"
          style={{ alignSelf: row ? "stretch" : "flex-start", maxWidth: "100%", paddingVertical: SPACE.s2, paddingHorizontal: SPACE.s3, gap: SPACE.s1, backgroundColor: palette.noAccessBand,
                   borderLeftWidth: 4, borderLeftColor: palette.warning }}>
      {lines.map((l) => <Text key={l} style={{ ...TYPE.metaBold, color: palette.ink }}>{l}</Text>)}
    </View>
  );
}
