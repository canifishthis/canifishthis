/**
 * (T1284, owner 2026-11-28: "when change is toggled the legend for what the colors means should be on the map like the run colors")
 * THE CHANGE KEY, ON THE MAP: while the Conditions map shows Change, a vertical bar down the map's right, rising at the top, steady
 * in the middle, falling at the bottom, in the colours the streams wear (`changeRampStops`), each end and the middle named. Drawn
 * as the Runs map's key is (`RunsKey`: same corner, card, tokens, `CORNER_CLEAR` over the attribution and the scale, never in the
 * way of a tap), so the foot keeps one height with Change on or off. Core's `CHANGE_LEGEND` words it.
 */
import { CHANGE_LEGEND, type Horizon } from "@app/core";
import { View } from "react-native";
import { Text } from "../Text";
import { round, rampColour, changeRampStops, type Palette } from "../theme";
import { TYPE } from "../type";
import { CORNER_CLEAR } from "./InfoFoot";

/** the bar is drawn as this many flat steps of the ramp (the Runs key's bar is flat bands too) */
const STEPS = 12;

/** the key shows on the Conditions tab while Change is the answered horizon (only Flow answers it: Level and Temperature answer as Now) */
export const changeKeyOn = (tab: string, horizon: Horizon, flowParam: string): boolean =>
  tab === "conditions" && horizon === "change" && flowParam === "discharge";

export function ChangeKey({ theme, palette, bottom }: { theme: string; palette: Palette; bottom: number }) {
  const stops = changeRampStops(theme);
  // rising at the top: the last step of the ramp first
  const steps = Array.from({ length: STEPS }, (_, i) => rampColour(stops, 1 - (i + 0.5) / STEPS));
  const word = { ...TYPE.small, fontSize: 12, lineHeight: 15, color: palette.ink } as const;
  return (
    <View testID="change-key" accessibilityRole="image" accessibilityLabel={CHANGE_LEGEND.describe}
          style={{ pointerEvents: "none", position: "absolute", right: 8, bottom: bottom + CORNER_CLEAR, gap: 4, maxWidth: 190,
                   paddingVertical: 6, paddingLeft: 7, paddingRight: 8, borderRadius: palette.r.chip, borderWidth: 1,
                   borderColor: palette.line, backgroundColor: palette.card, opacity: 0.96 }}>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{CHANGE_LEGEND.title}</Text>
      <View style={{ flexDirection: "row", alignItems: "stretch", gap: 5 }}>
        <View style={{ width: 8, borderRadius: round(8), overflow: "hidden" }}>
          {steps.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}
        </View>
        <View style={{ justifyContent: "space-between", gap: 14 }}>
          {[CHANGE_LEGEND.high, CHANGE_LEGEND.mid, CHANGE_LEGEND.low].map((w) => (
            <View key={w} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 5, height: 1.5, backgroundColor: palette.sub }} />
              <Text style={word}>{w}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
