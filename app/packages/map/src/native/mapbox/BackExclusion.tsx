/**
 * (T2158) WHERE A SLIDE MAY BEGIN AT THE SCREEN'S EDGE. Laid over a control that is slid sideways, it tells Android that its back swipe does not begin there
 * (`apps/mobile/modules/back-exclusion`); without it the slide is taken from the app and the window closes. Takes no touch itself. An iPhone has no such
 * call, and its swipe is the app's own (`EDGE_BACK`): nothing is drawn there.
 */
import { requireNativeView } from "expo";
import type { ComponentType } from "react";
import { Platform, StyleSheet, View, type ViewProps } from "react-native";

let native: ComponentType<ViewProps> | null = null;

export function BackExclusion() {
  if (!Platform.select({ android: true, default: false })) return null;
  const Native = (native ??= requireNativeView<ViewProps>("BackExclusion"));
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" collapsable={false} style={StyleSheet.absoluteFill} testID="back-exclusion">
      <Native style={{ flex: 1 }} />
    </View>
  );
}
