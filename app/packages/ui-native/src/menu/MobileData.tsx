/**
 * (T298, owner 2026-10-29) THE MOBILE-DATA SETTING: Always / Ask / Wi-Fi only (the first download's answer lands here). (T2120, ui-read-18) One
 * control for the one stored value, on Settings and on Offline maps, whose own Wi-Fi switch showed "Ask" as on and lost it at a tap.
 */
import { View, type ViewStyle } from "react-native";
import { labelled, MOBILE_DATA_WORDS, type MobileDataSetting } from "@app/core";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { hitProps } from "../regs/hit";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

/** The choice, and how to change it. */
export interface MobileDataControl { value: MobileDataSetting; set: (s: MobileDataSetting) => void }

export function MobileData({ palette, metered, style }: { palette: Palette; metered: MobileDataControl; style: ViewStyle }) {
  const C = MOBILE_DATA_WORDS;
  return (
    <View testID="data-updates-metered" style={style}>
      <Text style={{ ...TYPE.legend, color: palette.ink }}>{C.label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={C.label} {...radioKeyProps()}
            style={{ flexDirection: "row", gap: SPACE.s2, flexWrap: "wrap" }}>
        {(["always", "ask", "wifi"] as const).map((k) => {
          const on = metered.value === k;
          return (
            <Pressable {...hitProps({ w: 64, h: 40 })} key={k} testID={`data-mobile-${k}`} onPress={() => metered.set(k)}
                       accessibilityRole="radio" aria-checked={on} accessibilityLabel={labelled(C.label, C.choices[k])}
                       accessibilityHint={C.hint}
                       style={({ pressed }) => ({ minHeight: 40, minWidth: 64, paddingHorizontal: SPACE.s3,
                                                  justifyContent: "center", alignItems: "center", borderWidth: 1.5,
                                                  borderColor: on ? palette.accent : palette.line,
                                                  backgroundColor: on || pressed ? palette.tint : palette.card })}>
              <Text style={{ ...(on ? TYPE.metaBold : TYPE.meta), color: on ? palette.accent : palette.ink }}>{C.choices[k]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
