/**
 * (T342) THE APP'S PRESSABLE: React Native's, with its words never selectable — a tap target's long-press keeps its own
 * meaning inside a pane whose reading text is (`Text.tsx`). (T1736) On the web Space presses it whatever its role (`spaceKey`). Every ui-native component takes `Pressable` from here.
 */
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes } from "react";
import { Pressable as RNPressable, type PressableProps, type ViewInstance } from "react-native";
import { Selectable } from "./Text";
import { spaceKey, type KeyPress } from "./spaceKey";

export const Pressable: ForwardRefExoticComponent<PressableProps & RefAttributes<ViewInstance>> = forwardRef<ViewInstance, PressableProps>(function Pressable({ children, ...p }, ref) {
  const q = p as { onPress?: ((e: unknown) => void) | null; onKeyDown?: (e: KeyPress) => void };
  const keys = spaceKey({ role: p.role ?? p.accessibilityRole, disabled: p.disabled === true, onPress: q.onPress ?? null, onKeyDown: q.onKeyDown }) as Partial<PressableProps>;
  return (
    <RNPressable ref={ref} {...p} {...keys}>
      {typeof children === "function"
        ? (s) => <Selectable on={false}>{children(s)}</Selectable>
        : <Selectable on={false}>{children}</Selectable>}
    </RNPressable>
  );
});
