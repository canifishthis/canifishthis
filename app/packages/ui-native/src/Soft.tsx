/**
 * (T2181, owner 2027-01-01: "the brutalist style is holding everything back", "style it a bit better. Still have more openess") THE SOFT PARTS of the
 * river and gauge pages, as on the pictures the owner picked: a card with round corners and a faint shadow on the page's ground, and a quiet switch
 * whose chosen half is a raised piece of paper. The rest of the app keeps its square cards (`Card`, `PickRows`).
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { MIN_HIT, hitProps } from "./regs/hit";
import { Pressable } from "./Pressable";
import { radioKeyProps } from "./radioKeys";
import { Text } from "./Text";
import { LABEL_PROPS, TYPE } from "./type";
import { LOOK_B, SPACE, type Palette } from "./theme";

/** the room inside a soft card; a part that runs to the card's edge takes it back */
export const SOFT_PAD = 16;

/** (T2181) the face of a card of these pages, as Facts' cards: the paper and a 1 px line, no shadow */
export const cardFace = (palette: Palette) => ({ backgroundColor: palette.card, borderRadius: palette.r.soft, borderWidth: 1, borderColor: palette.line, ...(LOOK_B ? palette.softLift : null) }) as const;

export function SoftCard({ palette, children, testID }: { palette: Palette; children: ReactNode; testID?: string }) {
  return <View testID={testID} style={{ ...cardFace(palette), padding: SOFT_PAD }}>{children}</View>;
}

export interface SoftOption { readonly key: string; readonly label: string; readonly on: boolean; readonly onPress: () => void }
export function SoftSwitch({ palette, options, label, testID }: { palette: Palette; options: readonly SoftOption[]; label: string; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          style={{ flexDirection: "row", borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.softIn, overflow: "hidden" }}>
      {options.map((o, i) => (
        <Pressable key={o.key} testID={`${testID}-${o.key}`} onPress={o.onPress} {...hitProps({ w: MIN_HIT, h: MIN_HIT })} accessibilityRole="radio" accessibilityLabel={o.label}
                   aria-checked={o.on} style={{ minHeight: MIN_HIT, minWidth: MIN_HIT, justifyContent: "center", paddingHorizontal: SPACE.s3, borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.line2,
                                                borderTopWidth: 3, borderBottomWidth: 3, borderBottomColor: "transparent", borderTopColor: o.on ? palette.accent : "transparent",
                                                backgroundColor: o.on ? palette.card : palette.wash }}>
          <Text {...LABEL_PROPS} style={{ ...(o.on ? TYPE.metaBold : TYPE.metaSemi), color: o.on ? palette.ink : palette.sub }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
