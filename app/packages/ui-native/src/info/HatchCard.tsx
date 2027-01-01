/**
 * (T2172, owner 2027-01-01 "B: small year chart") INSECT HATCHES ON THE FACTS PAGE: how many are likely now, the one at its best, and the year as
 * small bars. The whole card is one button to the hatch page. Where the words and the bars do not fit side by side (a narrow phone, large text)
 * the bars go under the words.
 */
import { View } from "react-native";
import { HATCH_WORDS, hatchBars, hatchCard, type HatchDay, type Hatches } from "@app/core";
import { Chevron } from "../Chevron";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { HatchBars } from "./HatchBars";

/** the narrowest the twelve month letters stand apart in */
const BARS_MIN = 136;

export function HatchCard({ hatches, day, palette, onOpen }: { hatches: Hatches; day: HatchDay; palette: Palette; onOpen: () => void }) {
  const words = hatchCard(hatches, day);
  return (
    <Pressable testID="info-hatch" accessibilityRole="button" accessibilityLabel={words.label} onPress={onOpen}
               style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT, padding: SPACE.s2,
                        borderWidth: 1, borderColor: palette.accent, borderRadius: palette.r.box, backgroundColor: palette.card }}>
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: SPACE.s1 }}>
        <View style={{ flexGrow: 1, flexShrink: 1 }}>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{HATCH_WORDS.title}</Text>
          <Text testID="info-hatch-now" style={{ ...TYPE.figureBig, color: palette.ink }}>{words.big}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{words.sub}</Text>
        </View>
        <View style={{ flexGrow: 1, flexBasis: BARS_MIN, maxWidth: BARS_MIN * 2 }}>
          <HatchBars bars={hatchBars(hatches.rows)} month={day.month} height={44} palette={palette} />
        </View>
      </View>
      <Chevron kind="next" colour={palette.accent} />
    </Pressable>
  );
}
