import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { CONDITIONS_WORDS } from "@app/core";
import { Divider } from "./Divider";
import { Icon } from "./icons";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

/**
 * THE ONE FOLD. Closed by default; its label is core's, and opening it changes no words —
 * it only stops the small print competing with the answer.
 */
export function Fold({ palette, children, label = CONDITIONS_WORDS.fold, testID, head, plain = false }: {
  palette: Palette; children: ReactNode;
  /** (T2196) inside a card of its own: no line over it, its words as a strong body line */
  plain?: boolean;
  /** (T920) the fold's words; default "Sources and notes" (the gauge legend's is its count, `gaugesFold`) */
  label?: string; testID?: string;
  /**
   * (T991 round 3) a line of links drawn in place of the label (the Conditions tab's Source row): the chevron alone then
   * opens the fold, a 44 × 44 press named by `label`, so the links stay presses of their own.
   */
  head?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (head) return (
    <View testID={testID}>
      <Divider palette={palette} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <View style={{ flex: 1 }}>{head}</View>
        <Pressable {...hitProps({ w: 44, h: 44 })} onPress={() => setOpen(!open)} accessibilityRole="button" testID="fold-toggle"
                   aria-expanded={open} accessibilityLabel={label}
                   style={{ width: 44, height: 44, alignItems: "flex-end", justifyContent: "center" }}>
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
        </Pressable>
      </View>
      {open && <View style={{ gap: SPACE.s3, paddingBottom: SPACE.s3 }}>{children}</View>}
    </View>
  );
  return (
    <View testID={testID} >
      {!plain && <Divider palette={palette} />}
      <Pressable {...hitProps({ w: 300, h: 40 })} onPress={() => setOpen(!open)} accessibilityRole="button"
                 aria-expanded={open} accessibilityLabel={label}
                 style={{ flexDirection: "row", alignItems: "center",
                          paddingVertical: SPACE.s3, gap: SPACE.s2 }}>
        <Text style={{ ...(plain ? TYPE.regsBody : TYPE.kicker), color: plain ? palette.ink : palette.sub, flex: 1 }}>
          {label}
        </Text>
        {/* The set's chevron (N1): down while closed, up while open; it carries no words. */}
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View style={{ gap: SPACE.s3, paddingBottom: SPACE.s3 }}>{children}</View>}
    </View>
  );
}
