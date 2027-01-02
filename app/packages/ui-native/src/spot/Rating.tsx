/**
 * (T1317) THE DAY'S STARS and THE WATER'S CLARITY DROPS: drawn from `starsOf` / `clarityOf` (@app/ui). Read-only on a card; pressed
 * on a visit's page while editing, where a press on the chosen one clears it.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SPOT_PAGE_WORDS, VISIT_WORDS } from "@app/core";
import type { ClarityVM, StarsVM } from "@app/ui";
import { AnswerDrop, ClarityDrops } from "../clarity/ClarityDrops";
import { LABEL_SCALE, TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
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

/** (T2210) The same five drops as the question on a river's page, clear to dirty; pressed while editing, else the visit's own stands out. */
export function Drops({ vm, palette, onPress, testID }: { vm: ClarityVM; palette: Palette; onPress?: (n: number) => void; testID: string }) {
  const drops = <ClarityDrops palette={palette} picked={vm.value} onPick={onPress ?? null} label={SPOT_PAGE_WORDS.visit.clarity} id={testID} clears />;
  return onPress ? drops : <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={vm.label}><View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none">{drops}</View></View>;
}

/** a visit's clarity on its card: the one drop and its word; nothing when it was not said */
export const OneDrop = ({ vm, palette, testID }: { vm: ClarityVM; palette: Palette; testID: string }) => vm.value !== null && (
  <View testID={testID} accessibilityRole="image" accessibilityLabel={vm.label} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
    <AnswerDrop palette={palette} clarity={vm.value} size={20} />
    <Text aria-hidden style={{ ...TYPE.small, color: palette.sub }}>{vm.word}</Text>
  </View>
);
