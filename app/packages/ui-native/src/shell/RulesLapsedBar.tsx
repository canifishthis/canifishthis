/**
 * (T1652) THE MAP SAYS WHEN ITS RULES HAVE ENDED: once the release's edition has lapsed (core `regsLapsedMap`, the one lapse rule),
 * the Rules map still draws the old book's open and closed waters, so this bar stands in the map's notices (`MapNotices`) the whole
 * time and has no close; a water's own map, which draws the same colours, has it as a row on top. A press opens the Province's fishing-regulations page. As wide as its words, never past the strip.
 */
import { View } from "react-native";
import type { RegsLapsedMapVM } from "@app/core";
import { Chevron } from "../Chevron";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { openLink } from "../openLink";
import { hitProps } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function RulesLapsedBar({ vm, palette, row = false }: {
  vm: RegsLapsedMapVM; palette: Palette;
  /** a row over a water's own map (`WaterModeHost`), the screen's width; absent: over the browse map */
  row?: boolean;
}) {
  return (
    <Pressable {...hitProps({ w: 200, h: 44 })} testID="rules-lapsed" onPress={() => void openLink(vm.url)}
               accessibilityRole="link" accessibilityLabel={vm.aloud}
               style={({ pressed }) => ({ alignSelf: row ? "stretch" : "flex-start", maxWidth: "100%", minHeight: 44, paddingVertical: SPACE.s2,
                                          paddingHorizontal: SPACE.s3, backgroundColor: palette.noAccessBand, borderLeftWidth: 4,
                                          borderLeftColor: palette.warning, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ ...TYPE.metaBold, color: palette.ink }}>{vm.line}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
        <Text style={{ ...TYPE.metaBold, color: palette.accent, flexShrink: 1 }}>{vm.link}</Text>
        <Chevron kind="external" colour={palette.accent} size={16} />
      </View>
    </Pressable>
  );
}
