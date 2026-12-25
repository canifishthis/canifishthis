import { View } from "react-native";
import { NOTIFY_WORDS } from "@app/core";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

/** A switch row: its label and hint, On / Off in words, the whole row the target. */
export function SwitchRow({ palette, testID, label, hint, on, onPress, first = false, aloud }: {
  palette: Palette; testID: string; label: string; hint?: string; on: boolean; onPress: () => void; first?: boolean;
  /** what a screen reader says, when the label alone is not unique on the page */
  aloud?: string;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="switch" aria-checked={on} accessibilityLabel={aloud ?? label}
               accessibilityHint={hint} {...hitProps({ w: 300, h: 44 })}
               style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 44,
                        borderTopWidth: first ? 0 : 1, borderTopColor: palette.line, paddingTop: first ? 0 : SPACE.s2 }}>
      <View style={{ flex: 1, gap: SPACE.s1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{label}</Text>
        {hint ? <Text style={{ ...TYPE.small, color: palette.sub }}>{hint}</Text> : null}
      </View>
      <View style={{ minWidth: 44, alignItems: "center", paddingVertical: 4, paddingHorizontal: SPACE.s2, borderWidth: 1.5,
                     borderColor: on ? palette.accent : palette.line2, backgroundColor: on ? palette.tint : "transparent" }}>
        <Text style={{ ...TYPE.metaBold, color: on ? palette.accent : palette.sub }}>{on ? NOTIFY_WORDS.master.on : NOTIFY_WORDS.master.off}</Text>
      </View>
    </Pressable>
  );
}
