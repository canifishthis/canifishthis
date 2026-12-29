/** (T1984, look A) The nearest waters under the add page's map, as radio rows: a press is a tap on that water. */
import { View } from "react-native";
import { ADD_SPOT_WORDS as W } from "@app/core";
import type { SectionId } from "@app/data";
import type { NearWaterRow, PickedWater } from "@app/ui";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Icon } from "../icons";
import { hitProps } from "../regs/hit";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

export function NearWaters({ palette, rows, water, onPick }: {
  palette: Palette; rows: readonly NearWaterRow[]; water: PickedWater | null; onPick: (section: SectionId) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{W.nearestWaters}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={W.nearestWaters} style={{ borderTopWidth: 1, borderTopColor: palette.line }}>
        {rows.map((r) => {
          const on = water !== null && water.item === r.item;
          return (
            <Pressable key={r.item} {...hitProps({ w: 300, h: 48 })} onPress={() => onPick(r.section)} accessibilityRole="radio" aria-checked={on}
                       accessibilityLabel={r.label} testID={`add-near-${r.item}`}
                       style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: 8,
                                borderBottomWidth: 1, borderBottomColor: palette.line, backgroundColor: on ? palette.tint : "transparent" }}>
              <Text style={{ ...TYPE.bodyStrong, color: on ? palette.ink : palette.accent, flex: 1 }}>{r.name}</Text>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{r.distance}</Text>
              <View style={{ width: 20 }}>{on && <Icon name="check" colour={palette.ink} size={20} />}</View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
