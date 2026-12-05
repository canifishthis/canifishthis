/** (T1419) The browser's: a plain scroll view, no hold (`touch-action` on the map's box does it). See `PageScroll.d.ts`. */
import { ScrollView, type ScrollViewProps } from "react-native";
import type { ComponentRef, ReactNode, Ref } from "react";
import type { GestureResponderEvent } from "react-native";

export function PageScroll(props: ScrollViewProps & { ref?: Ref<ComponentRef<typeof ScrollView>> }): ReactNode {
  return <ScrollView {...props} />;
}

export function usePageScrollHold(): { onTouchStart?: (e: GestureResponderEvent) => void } {
  return {};
}
