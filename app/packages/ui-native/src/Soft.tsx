/**
 * (T2196) THE PARTS OF THE RIVER AND GAUGE PAGES: a card and a two-way switch, in the app's square look with its hard shadow (owner 2027-01-02, after
 * softer trials: "D: square, hard shadow"). Roomier inside than `Card`.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { MIN_HIT, hitProps } from "./regs/hit";
import { Pressable } from "./Pressable";
import { radioKeyProps } from "./radioKeys";
import { Text } from "./Text";
import { useNarrowWindow } from "./NameValue";
import { LABEL_PROPS, TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

/** the room inside a soft card; a part that runs to the card's edge takes it back */
export const SOFT_PAD = 16;

/** (owner 2027-01-02 "D: square, hard shadow") the face of a card of these pages: the app's own look, a dark line and the hard shadow */
export const cardFace = (palette: Palette) => ({ backgroundColor: palette.card, borderRadius: palette.r.box, borderWidth: 1.5, borderColor: palette.ink, ...palette.lift }) as const;

export function SoftCard({ palette, children, testID }: { palette: Palette; children: ReactNode; testID?: string }) {
  return <View testID={testID} style={{ ...cardFace(palette), padding: SOFT_PAD }}>{children}</View>;
}

export interface SoftOption { readonly key: string; readonly label: string; readonly on: boolean; readonly onPress: () => void }
/** `fill`: choices that may need a second row, in a box that is as wide as they are; each row is then filled, with a line between the rows */
export function SoftSwitch({ palette, options, label, testID, fill = false }: { palette: Palette; options: readonly SoftOption[]; label: string; testID: string; fill?: boolean }) {
  const narrow = useNarrowWindow(), filled = fill || narrow;
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          // (T2212) the choices go on a second row where one has no room for them (a phone's browser at 200 %)
          style={{ flexDirection: "row", flexWrap: "wrap", maxWidth: "100%", borderWidth: 1, ...(filled ? { borderRightWidth: 0, borderBottomWidth: 0 } : {}), borderColor: palette.ink, borderRadius: palette.r.box }}>
      {options.map((o, i) => (
        <Pressable key={o.key} testID={`${testID}-${o.key}`} onPress={o.onPress} {...hitProps({ w: MIN_HIT, h: MIN_HIT })} accessibilityRole="radio" accessibilityLabel={o.label}
                   aria-checked={o.on} style={{ flexGrow: filled ? 1 : 0, alignItems: "center", minHeight: MIN_HIT, minWidth: MIN_HIT, justifyContent: "center", paddingHorizontal: SPACE.s3, borderLeftWidth: i && !filled ? 1 : 0, borderLeftColor: palette.ink, borderRightWidth: filled ? 1 : 0, borderRightColor: palette.ink,
                                                borderTopWidth: 3, borderBottomWidth: filled ? 1 : 3, borderBottomColor: filled ? palette.ink : "transparent", borderTopColor: o.on ? palette.accent : "transparent",
                                                backgroundColor: o.on ? palette.card : palette.wash }}>
          <Text {...LABEL_PROPS} style={{ ...(o.on ? TYPE.metaBold : TYPE.metaSemi), color: o.on ? palette.ink : palette.sub }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
