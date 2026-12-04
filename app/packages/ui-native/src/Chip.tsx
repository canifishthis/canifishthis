/**
 * (T260) THE CHIP — one pill-shaped choice, extracted unchanged from the three the screens had typed out. Three looks of
 * one control, named by the job:
 *
 *   choice  a radio in a group on a sheet or page (Sheet `Choice`, "Who is fishing?"): wash ground, ink frame; accent when on.
 *   day     a quick pick beside a field (SpotCapture's Today / Yesterday …): clear ground, hairline frame; accent when on.
 *   toggle  (T1399, UI-SPEC 6.5) an on / off box that is not a choice among others (the forecast models, a chart's switch): off = card
 *           ground, `line2` frame, `ink` words; on = `tint` ground, `accent` frame, bold `ink` words and a check at 16, so it reads
 *           without colour. `leading` (a model's coloured dash swatch) sits before the words. 44 high to press.
 *
 * `tools/one-button.test.ts` refuses a chip typed out again (an accent-filled pill Pressable with the same padding).
 */
import type { ComponentRef, ReactNode, Ref } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Icon } from "./icons";
import { Pressable } from "./Pressable";
import { LABEL_SCALE, TYPE } from "./type";
import { hitProps } from "./regs/hit";
import { GUTTER, type Palette } from "./theme";

export type ChipLook = "choice" | "day" | "toggle";

export function Chip({ palette, look, label, on, onPress, role = "radio", testID, a11yLabel, hit, disabled = false, leading, note, busy }: {
  palette: Palette; look: ChipLook; label: string; on: boolean; onPress: () => void;
  /** "radio" in a group (aria-checked / aria-selected as the look had it), "button" for a quick pick */
  role?: "radio" | "button" | "checkbox" | "tab";
  testID?: string; a11yLabel?: string;
  /** the press's known box (hitProps); the default is the look's own */
  hit?: { w: number; h: number };
  /** (T527) shown but not pickable (aria-disabled, dimmed); the caller says why beside it */
  disabled?: boolean;
  /** (toggle) a mark before the words: a forecast model's dash swatch */
  leading?: ReactNode;
  /** (toggle) a second small word under the label: why a choice is greyed ("Checking", "Could not load") */
  note?: string;
  /** the choice is loading: `aria-busy` */
  busy?: boolean;
}) {
  const box = hit ?? (look === "toggle" ? { w: 60, h: 44 } : { w: 60, h: 36 });
  const state = role === "tab" ? { "aria-selected": on } : look === "choice" ? { "aria-checked": on } : look === "toggle" ? { "aria-checked": on }
    : role === "radio" ? { "aria-checked": on } : {};
  const frame = look === "toggle"
    ? { minHeight: 44, flexDirection: "row", alignItems: "center", columnGap: 6, paddingVertical: 4, paddingHorizontal: 12,
        borderRadius: palette.r.pill, borderWidth: 1, borderColor: on ? palette.accent : palette.line2,
        backgroundColor: on ? palette.tint : palette.card } as const
    : look === "choice"
    ? { paddingVertical: 9, paddingHorizontal: 14, borderRadius: palette.r.pill, backgroundColor: on ? palette.accent : palette.wash,
        borderWidth: 1, borderColor: on ? palette.accent : palette.ink }
    : { paddingVertical: 9, paddingHorizontal: 14, borderRadius: palette.r.pill, borderWidth: 1,
        borderColor: on ? palette.accent : palette.line2, backgroundColor: on ? palette.accent : "transparent" };
  const words = look === "toggle"
    ? { ...(on ? TYPE.metaBold : TYPE.meta), color: palette.ink } as const
    : { ...TYPE.micro, fontSize: 12.5, color: on ? palette.onAccent : look === "choice" ? palette.sub : palette.ink } as const;
  return (
    <Pressable {...hitProps(box)} testID={testID} onPress={disabled ? undefined : onPress} disabled={disabled}
               accessibilityRole={role} accessibilityLabel={a11yLabel ?? label}
               {...state} {...(disabled ? { "aria-disabled": true } : {})} {...(busy ? { "aria-busy": true } : {})} style={disabled ? [frame, { opacity: 0.45 }] : frame}>
      {look === "toggle" && on && <Icon name="check" colour={palette.ink} size={16} />}
      {leading}
      {note ? (
        <View>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={words}>{label}</Text>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.meta, color: palette.sub }}>{note}</Text>
        </View>
      ) : <Text maxFontSizeMultiplier={LABEL_SCALE} style={words}>{label}</Text>}
    </Pressable>
  );
}

/**
 * (T1399, UI-SPEC 6.10) THE CHIP BAR: the `wash` strip a row of toggle chips sits on (the Rules page's Gear / Methods / Licence
 * tabs). The row wraps, so a larger text size drops a chip to the next line whole. The caller says what it is (`role`, `label`).
 */
export function ChipBar({ palette, children, role, label, viewRef }: {
  palette: Palette; children: ReactNode; role?: "tablist"; label?: string; viewRef?: Ref<ComponentRef<typeof View>>;
}) {
  return (
    <View ref={viewRef} collapsable={false} accessibilityRole={role} accessibilityLabel={label}
          style={{ paddingHorizontal: GUTTER, paddingVertical: 4, columnGap: 8, rowGap: 4, flexDirection: "row", flexWrap: "wrap",
                   backgroundColor: palette.wash }}>
      {children}
    </View>
  );
}
