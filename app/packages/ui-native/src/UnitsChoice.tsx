/**
 * (T1458, owner 2026-12-08 "B: its own step") THE TWO UNITS CHOICES, Metric | Imperial, as one radio group: the same
 * control in the first-open step and in More > Settings > Display. The setting's own look (Settings' other choices):
 * square, the chosen one framed in the accent. Words are core's (`UNITS_WORDS`); decides nothing.
 */
import { View } from "react-native";
import { labelled, UNITS_WORDS, type Units } from "@app/core";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { LABEL_PROPS, TYPE } from "./type";
import { SPACE, type Palette } from "./theme";
import { radioKeyProps } from "./radioKeys";
import { hitProps } from "./regs/hit";

export function UnitsChoice({ palette, units, idPrefix }: {
  palette: Palette; units: { units: Units; set: (u: Units) => void }; idPrefix: string;
}) {
  const W = UNITS_WORDS;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={W.label} {...radioKeyProps()}
          style={{ flexDirection: "row", gap: SPACE.s2, marginTop: SPACE.s1, flexWrap: "wrap" }}>
      {(["metric", "imperial"] as const).map((k) => {
        const on = units.units === k;
        return (
          <Pressable {...hitProps({ w: 64, h: 40 })} key={k} testID={`${idPrefix}-${k}`} onPress={() => units.set(k)}
                     accessibilityRole="radio" aria-checked={on} accessibilityLabel={labelled(W.label, W.choices[k])}
                     style={({ pressed }) => ({ minHeight: 40, minWidth: 64, paddingHorizontal: SPACE.s3, justifyContent: "center",
                                                alignItems: "center", borderWidth: 1.5,
                                                borderColor: on ? palette.accent : palette.line,
                                                backgroundColor: on || pressed ? palette.tint : palette.card })}>
            <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.meta), color: on ? palette.accent : palette.ink }}>
              {W.choices[k]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
