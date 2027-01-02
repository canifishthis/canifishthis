/** (T1315) The two ratings' marks: five stars (how good the day was) and five drops (water clarity), each pressed to set and pressed again to clear. */
import { View } from "react-native";
import { ADD_SPOT_WORDS as W, RATING, VISIT_WORDS } from "@app/core";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { LABEL_SCALE, TYPE } from "../type";
import { ClarityDrops } from "../clarity/ClarityDrops";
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

/** (T2210) the same five drops as the question on a river's page, clear to dirty */
export const Drops = ({ palette, value, onChange }: { palette: Palette; value: number | null; onChange: (n: number) => void }) => (
  <ClarityDrops palette={palette} picked={value} onPick={onChange} label={W.clarity} id="add-drop" clears />
);
