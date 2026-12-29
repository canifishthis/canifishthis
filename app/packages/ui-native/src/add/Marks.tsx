/** (T1315) The two ratings' marks: five stars (how good the day was) and five drops (water clarity), each pressed to set and pressed again to clear. */
import { View } from "react-native";
import { ADD_SPOT_WORDS as W, CLARITY, RATING, VISIT_WORDS } from "@app/core";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { LABEL_SCALE, TYPE } from "../type";
import { hitProps } from "../regs/hit";
import type { Palette } from "../theme";

const FIVE = [1, 2, 3, 4, 5] as const;
// (T2125) one answer of five to a screen reader: only the chosen star or drop is "pressed" ("selected" on a phone, `Pressable`), not all that are lit

export function Stars({ palette, value, onChange }: { palette: Palette; value: number | null; onChange: (n: number) => void }) {
  return (
    <View testID="add-rating" style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
      {FIVE.map((n) => {
        const on = value !== null && n <= value;
        return (
          <Pressable key={n} {...hitProps({ w: 44, h: 44 })} onPress={() => onChange(n)} accessibilityRole="button"
                     accessibilityLabel={n === value ? W.rateClear(n) : W.rateLabel(n, RATING.words[n - 1]!)} aria-pressed={n === value}
                     testID={`add-star-${n}`} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text maxFontSizeMultiplier={LABEL_SCALE}
                  style={{ fontSize: 26, lineHeight: 30, color: on ? palette.accent : palette.faint }}>
              {on ? VISIT_WORDS.starOn : VISIT_WORDS.starOff}
            </Text>
          </Pressable>
        );
      })}
      <Text testID="add-rating-word" style={{ ...TYPE.small, color: value === null ? palette.faint : palette.sub, paddingLeft: 6 }}>
        {value === null ? "" : RATING.words[value - 1]}
      </Text>
    </View>
  );
}

/** One drop: a rounded square turned a quarter, filled when lit and outlined when not. */
function Drop({ on, palette }: { on: boolean; palette: Palette }) {
  return (
    <View style={{ width: 16, height: 16, borderTopLeftRadius: 0, borderTopRightRadius: 8, borderBottomLeftRadius: 8,
                   borderBottomRightRadius: 8, transform: [{ rotate: "-45deg" }], borderWidth: 1.5,
                   borderColor: on ? palette.accent : palette.faint, backgroundColor: on ? palette.accent : "transparent" }} />
  );
}

export function Drops({ palette, value, onChange }: { palette: Palette; value: number | null; onChange: (n: number) => void }) {
  return (
    <View testID="add-clarity" style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
      {FIVE.map((n) => (
        <Pressable key={n} {...hitProps({ w: 40, h: 44 })} onPress={() => onChange(n)} accessibilityRole="button"
                   accessibilityLabel={W.clarityLabel(n, CLARITY.words[n - 1]!)} aria-pressed={n === value}
                   testID={`add-drop-${n}`} style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Drop on={value !== null && n <= value} palette={palette} />
        </Pressable>
      ))}
      <Text testID="add-clarity-word" style={{ ...TYPE.small, color: value === null ? palette.faint : palette.sub, paddingLeft: 6 }}>
        {value === null ? "" : CLARITY.words[value - 1]}
      </Text>
    </View>
  );
}
