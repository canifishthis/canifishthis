/**
 * (T1214, owner 2026-11-28: "make button better looking to toggle it") THE APP'S SWITCH: a pill track with a round thumb,
 * on the row's right, its label on the left. Off: an outlined track, the thumb at the left in the muted ink. On: the
 * track filled in the accent, the thumb at the right in `onAccent`. The state is the thumb's SIDE and the word beside it
 * ("On" / "Off", as every other setting says it), not the colour alone. The whole row is the target (44 px at least,
 * and it grows with the label); `role=switch` and `aria-checked` carry it to a screen reader and the keyboard (Space or
 * Enter on the web, where react-native-web turns them into a press). Draws the state it is given and decides nothing.
 */
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { TYPE } from "./type";
import { round, type Palette } from "./theme";
import { hitProps } from "./regs/hit";

/**
 * react-native-web presses on Enter for any role but on Space only for role=button, and a switch's keyboard contract is
 * Space (WAI-ARIA): on the web Space presses it here, and the page does not scroll. Native has no key events: unused there.
 */
const spaceToggles = (press: () => void) => ({
  onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === " ") { e.preventDefault(); press(); } },
}) as Record<string, unknown>;

const TRACK = { w: 52, h: 30 } as const;
const THUMB = 22;
const GAP = (TRACK.h - THUMB) / 2;

export function SwitchControl({ palette, testID, label, hint, on, onPress, words }: {
  palette: Palette; testID: string; label: string; hint: string; on: boolean; onPress: () => void;
  words: { on: string; off: string };
}) {
  return (
    <Pressable {...hitProps({ w: 200, h: 44 })} {...spaceToggles(onPress)} testID={testID} onPress={onPress}
               accessibilityRole="switch" aria-checked={on} accessibilityLabel={label} accessibilityHint={hint}
               style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
      <Text style={{ ...TYPE.bodyStrong, fontSize: 14, color: palette.ink, flex: 1 }}>{label}</Text>
      <Text style={{ ...TYPE.metaBold, color: on ? palette.accent : palette.sub }}>{on ? words.on : words.off}</Text>
      <View testID={`${testID}-track`} importantForAccessibility="no-hide-descendants" aria-hidden
            style={{ width: TRACK.w, height: TRACK.h, borderRadius: round(TRACK.h), borderWidth: 2,
                     borderColor: on ? palette.accent : palette.faint, backgroundColor: on ? palette.accent : "transparent",
                     justifyContent: "center" }}>
        <View testID={`${testID}-thumb`}
              style={{ width: THUMB, height: THUMB, borderRadius: round(THUMB), marginLeft: on ? TRACK.w - 4 - THUMB - (GAP - 2) : GAP - 2,
                       backgroundColor: on ? palette.onAccent : palette.faint }} />
      </View>
    </Pressable>
  );
}
