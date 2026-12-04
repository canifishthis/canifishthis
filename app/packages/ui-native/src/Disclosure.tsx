/**
 * (T1401, UI-SPEC 6.2) NAVROW and DISCLOSURE: the two rows a chevron sits in. Both are at least 44 high and the whole row
 * presses. `NavRow` goes somewhere (its chevron is `next`, or `external` for a jump out); `Disclosure` opens in place (a top
 * `Divider`, a `fold` chevron, `aria-expanded`). The words come in as props (rule 25); open state is the caller's.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Chevron } from "./Chevron";
import { Divider } from "./Divider";
import { TYPE } from "./type";
import { hitProps, MIN_HIT } from "./regs/hit";
import type { Palette } from "./theme";

const ROW = { w: MIN_HIT, h: MIN_HIT } as const;
const rowStyle = { minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", justifyContent: "space-between", columnGap: 12,
                   paddingVertical: 12 } as const;

export function NavRow({ palette, label, onPress, kind = "next", testID, a11yLabel }: {
  palette: Palette; label: string; onPress: () => void; kind?: "next" | "external"; testID?: string;
  /** says where it goes, when the printed label does not */
  a11yLabel?: string;
}) {
  return (
    <Pressable testID={testID} {...hitProps(ROW)} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11yLabel ?? label} style={rowStyle}>
      <Text style={{ ...TYPE.regsBody, color: palette.ink, flex: 1 }}>{label}</Text>
      <Chevron kind={kind} colour={palette.sub} />
    </Pressable>
  );
}

export function Disclosure({ palette, title, open, onToggle, look = "head", children, testID, a11yLabel }: {
  palette: Palette; title: string; open: boolean; onToggle: () => void;
  /** the title's type: a section heading or a strong body line */
  look?: "head" | "strong";
  children?: ReactNode; testID?: string; a11yLabel?: string;
}) {
  return (
    <View testID={testID}>
      <Divider palette={palette} />
      <Pressable {...hitProps(ROW)} onPress={onToggle} accessibilityRole="button" accessibilityLabel={a11yLabel ?? title}
                 aria-expanded={open} style={rowStyle}>
        <Text style={{ ...(look === "head" ? TYPE.sectionHead : TYPE.bodyStrong), color: palette.ink, flex: 1 }}>{title}</Text>
        <Chevron kind="fold" open={open} colour={palette.sub} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}
