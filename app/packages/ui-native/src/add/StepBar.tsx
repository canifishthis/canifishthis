/** (T1315) The add page's three-step bar: 1 Where · 2 The spot · 3 This visit. The step you are on is lit; each wraps at the largest text. */
import { View } from "react-native";
import { ADD_SPOT_WORDS as W } from "@app/core";
import { Text } from "../Text";
import { TYPE } from "../type";
import type { Palette } from "../theme";

export function StepBar({ palette, step }: { palette: Palette; step: 1 | 2 | 3 }) {
  return (
    <View accessibilityRole="list" testID="add-steps"
          style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
      {W.steps.map((name, i) => {
        const on = i + 1 === step;
        const done = i + 1 < step;
        return (
          <View key={name} testID={`add-step-${i + 1}`} accessibilityRole="listitem" accessibilityLabel={W.stepLabel(i + 1, name, on)}
                aria-current={on ? "step" : undefined} style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 3, backgroundColor: on || done ? palette.accent : palette.line2 }} />
            <Text style={{ ...TYPE.micro, fontSize: 12, color: on ? palette.accent : palette.sub,
                           fontWeight: on ? "700" : "500" }}>{name}</Text>
          </View>
        );
      })}
    </View>
  );
}
