/**
 * (T342) THE APP'S PRESSABLE: React Native's, with its words never selectable — a tap target's long-press keeps its own
 * meaning inside a pane whose reading text is (`Text.tsx`). (T2081) `copies`: words that state a
 * rule, a day or an access fact are selectable on the web, so a copied page keeps them; the phones are as before.
 * (T1736) On the web Space presses it whatever its role (`spaceKey`). Every ui-native component takes `Pressable` from here.
 */
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes } from "react";
import { Platform, Pressable as RNPressable, type PressableProps, type ViewInstance } from "react-native";
import { Selectable } from "./Text";
import { spaceKey, type KeyPress } from "./spaceKey";

/** Do a press's words leave with a copied page? A browser copies a page; a phone's long press is the press's own. */
const pageCopies = () => Platform.select({ web: true, default: false });

export type AppPressableProps = PressableProps & { /** (T2081) its words are facts of the page, copied with it on the web */ readonly copies?: boolean | undefined };

export const Pressable: ForwardRefExoticComponent<AppPressableProps & RefAttributes<ViewInstance>> = forwardRef<ViewInstance, AppPressableProps>(function Pressable({ children, copies = false, ...p }, ref) {
  const selectable = copies && pageCopies();
  const q = p as { onPress?: ((e: unknown) => void) | null; onKeyDown?: (e: KeyPress) => void };
  const keys = spaceKey({ role: p.role ?? p.accessibilityRole, disabled: p.disabled === true, onPress: q.onPress ?? null, onKeyDown: q.onKeyDown }) as Partial<PressableProps>;
  // (T2125) a phone's screen reader has no "pressed": it says "selected"
  const on = (p as { "aria-pressed"?: boolean })["aria-pressed"];
  const pressed = Platform.OS !== "web" && on !== undefined ? { "aria-selected": on } : null;
  return (
    <RNPressable ref={ref} {...p} {...keys} {...pressed}>
      {typeof children === "function"
        ? (s) => <Selectable on={selectable}>{children(s)}</Selectable>
        : <Selectable on={selectable}>{children}</Selectable>}
    </RNPressable>
  );
});
