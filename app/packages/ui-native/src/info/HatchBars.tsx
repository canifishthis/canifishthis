/**
 * (T2172) THE YEAR OF HATCHES as twelve bars, each split by insect group: the small one on the Facts page (no press of its own: the card is the
 * button) and the big one on the hatch page (`onPick`: each month is a button). Core's `hatchBars` counts.
 */
import { View } from "react-native";
import type { HatchBar } from "@app/core";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import type { Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";
import { hatchColour } from "./BugArt";

/** how strong a month that is not the picked one is drawn */
const QUIET = 0.38;
/** a bar's share of its month: the rest stands between two */
const BAR = "86%";

export function HatchBars({ bars, month, height, onPick, palette }: {
  bars: readonly HatchBar[]; /** the strong one, 1 to 12 */ month: number; height: number; onPick?: (month: number) => void; palette: Palette;
}) {
  const top = Math.max(1, ...bars.map((b) => b.total));
  return (
    <View style={{ flexDirection: "row" }}>
      {bars.map((b, i) => {
        const on = i + 1 === month;
        const body = (
          <>
            <View style={{ height, width: BAR, alignSelf: "center", justifyContent: "flex-end" }}>
              {b.total === 0 ? <View style={{ height: 3, backgroundColor: palette.line2 }} /> : (
                <View style={{ height: (height * b.total) / top, opacity: on ? 1 : QUIET }}>
                  {b.parts.map((p, k) => <View key={p.group} style={{ flex: p.n, backgroundColor: hatchColour(p.group, palette), borderTopWidth: k ? 1 : 0, borderTopColor: palette.card }} />)}
                </View>
              )}
            </View>
            <View style={{ borderTopWidth: onPick ? 3 : 1, borderTopColor: on && onPick ? palette.accent : "transparent", width: BAR, alignSelf: "center", minHeight: onPick ? 24 : 18, justifyContent: "center" }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.small, textAlign: "center", color: on ? palette.ink : palette.sub, fontWeight: on ? "700" : "400" }}>{b.letter}</Text>
            </View>
          </>
        );
        return onPick ? (
          <Pressable key={i} testID={`hatch-month-${i + 1}`} accessibilityRole="button" accessibilityLabel={b.label} aria-pressed={on} onPress={() => onPick(i + 1)} style={{ flex: 1, minHeight: MIN_HIT }}>{body}</Pressable>
        ) : <View key={i} style={{ flex: 1 }}>{body}</View>;
      })}
    </View>
  );
}
