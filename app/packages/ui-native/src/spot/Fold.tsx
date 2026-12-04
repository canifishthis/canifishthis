/** (T1317) A FOLD: a heading that opens and closes what is under it; closed on arrival. The visit's two folds sit last, always. */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Icon } from "../icons";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { hitProps } from "../regs/hit";

export function Fold({ palette, title, testID, children }: { palette: Palette; title: string; testID: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View testID={testID} style={{ gap: 14 }}>
      <Pressable {...hitProps({ w: 300, h: 44 })} onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={title} testID={`${testID}-toggle`}
                 style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: palette.r.box,
                          borderWidth: 1, borderColor: palette.line2 }}>
        <Text style={{ ...TYPE.bodyStrong, flex: 1, color: palette.ink }}>{title}</Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}
