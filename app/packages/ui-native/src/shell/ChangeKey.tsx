/**
 * (T1284, owner 2026-11-28: "when change is toggled the legend for what the colors means should be on the map like the run colors";
 * then "the rising stead failling legend is very big it is the expec changetext that is taking up way to muh space")
 * THE CHANGE KEY, ON THE MAP: while the Conditions map shows Change, a small card down the map's right, in the Runs key's corner,
 * card and tokens (`RunsKey`; `CORNER_CLEAR` over the attribution and the scale, never in the way of a tap): one swatch and one word
 * each for rising, steady and falling, in the colours the streams wear (`changeRampStops`). No heading: the selected Change cell
 * names it, and the screen reader gets `CHANGE_LEGEND.describe`. The foot keeps one height with Change on or off.
 */
import { CHANGE_LEGEND, type Horizon } from "@app/core";
import { View } from "react-native";
import { Text } from "../Text";
import { round, rampColour, changeRampStops, type Palette } from "../theme";
import { TYPE } from "../type";
import { CORNER_CLEAR } from "./InfoFoot";

/** the key shows on the Conditions tab while Change is the answered horizon (only Flow answers it: Level and Temperature answer as Now) */
export const changeKeyOn = (tab: string, horizon: Horizon, flowParam: string): boolean =>
  tab === "conditions" && horizon === "change" && flowParam === "discharge";

export function ChangeKey({ theme, palette, bottom }: { theme: string; palette: Palette; bottom: number }) {
  const stops = changeRampStops(theme);
  const word = { ...TYPE.small, fontSize: 12, lineHeight: 15, color: palette.ink } as const;
  // rising at the top, as the ramp runs: the last stop first
  const rows = [[CHANGE_LEGEND.high, 1], [CHANGE_LEGEND.mid, 0.5], [CHANGE_LEGEND.low, 0]] as const;
  return (
    <View testID="change-key" accessibilityRole="image" accessibilityLabel={CHANGE_LEGEND.describe}
          style={{ pointerEvents: "none", position: "absolute", right: 8, bottom: bottom + CORNER_CLEAR, flexDirection: "column", gap: 4,
                   paddingVertical: 6, paddingLeft: 7, paddingRight: 8, borderRadius: palette.r.chip, borderWidth: 1,
                   borderColor: palette.line, backgroundColor: palette.card, opacity: 0.96 }}>
      {rows.map(([w, at]) => (
        <View key={w} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 14, borderRadius: round(4), backgroundColor: rampColour(stops, at) }} />
          <Text style={word}>{w}</Text>
        </View>
      ))}
    </View>
  );
}
