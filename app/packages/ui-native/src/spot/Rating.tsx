/**
 * (T1317) THE DAY'S STARS and THE WATER'S CLARITY DROPS: drawn from `starsOf` / `clarityOf` (@app/ui). Read-only on a card; pressed
 * on a visit's page while editing, where a press on the lit rating clears it. Each drop is a picture of a drop, lit or outlined; the
 * word for the clarity (core `CLARITY`) is said aloud and written beside the drops on the visit's page.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SPOT_PAGE_WORDS, VISIT_WORDS } from "@app/core";
import type { ClarityVM, StarsVM } from "@app/ui";
import { LABEL_SCALE } from "../type";
import type { Palette } from "../theme";
import { Icon } from "../icons";
import { hitProps } from "../regs/hit";


export function Stars({ vm, palette, size = 16, onPress, testID }: {
  vm: StarsVM; palette: Palette; size?: number; onPress?: (n: number) => void; testID?: string;
}) {
  if (!onPress) {
    return (
      <View testID={testID} accessibilityRole="image" accessibilityLabel={vm.label} style={{ flexDirection: "row", gap: 2 }}>
        {vm.stars.map((s) => (
          <Text key={s.n} aria-hidden maxFontSizeMultiplier={LABEL_SCALE}
                style={{ fontSize: size, lineHeight: size + 4, color: s.on ? palette.accent : palette.faint }}>
            {s.on ? VISIT_WORDS.starOn : VISIT_WORDS.starOff}
          </Text>
        ))}
      </View>
    );
  }
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center" }}>
      {vm.stars.map((s) => (
        <Pressable key={s.n} {...hitProps({ w: 44, h: 44 })} onPress={() => onPress(s.n)} accessibilityRole="button" aria-pressed={s.n === vm.value}
                   testID={`${testID ?? "stars"}-${s.n}`}
                   accessibilityLabel={s.n === vm.value ? SPOT_PAGE_WORDS.visit.dayClear(s.n) : VISIT_WORDS.rateLabel(s.n)}
                   style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ fontSize: size + 8, lineHeight: size + 12, color: s.on ? palette.accent : palette.faint }}>
            {s.on ? VISIT_WORDS.starOn : VISIT_WORDS.starOff}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** a drop of the app's icon set: filled when lit, outlined when not */
const Drop = ({ on, palette, size }: { on: boolean; palette: Palette; size: number }) => (
  <Icon name="droplet" colour={on ? palette.live : palette.faint} fill={on ? palette.live : undefined} size={size} />
);

export function Drops({ vm, palette, size = 14, onPress, testID }: {
  vm: ClarityVM; palette: Palette; size?: number; onPress?: (n: number) => void; testID?: string;
}) {
  if (!onPress) {
    return (
      <View testID={testID} accessibilityRole="image" accessibilityLabel={vm.label} style={{ flexDirection: "row", gap: 3 }}>
        {vm.drops.map((d) => <View key={d.n}><Drop on={d.on} palette={palette} size={size} /></View>)}
      </View>
    );
  }
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center" }}>
      {vm.drops.map((d) => (
        <Pressable key={d.n} {...hitProps({ w: 44, h: 44 })} onPress={() => onPress(d.n)} accessibilityRole="button" aria-pressed={d.n === vm.value}
                   testID={`${testID ?? "drops"}-${d.n}`}
                   accessibilityLabel={d.n === vm.value ? SPOT_PAGE_WORDS.visit.clarityClear(d.n) : SPOT_PAGE_WORDS.visit.clarityLabel(d.n)}
                   style={{ width: 36, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Drop on={d.on} palette={palette} size={size + 6} />
        </Pressable>
      ))}
    </View>
  );
}
