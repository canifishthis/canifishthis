/**
 * (T2171) THE FIVE DROPS: how clear the water is, clear (empty) to dirty (full), a word under each. The same five in the question on a river's page and
 * on a saved visit (T2210, owner 2027-01-02: "Yes, fix all"), so one answer never has two pictures.
 */
import { View } from "react-native";
import { CLARITY, CLARITY_ASKED, SPOT_PAGE_WORDS } from "@app/core";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { hitProps } from "../regs/hit";
import { ClarityDrop } from "../StandingCharts";
import { Text } from "../Text";
import { useStackedRows } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

/** how full the drop of an answer is */
const fillOf = (clarity: number) => CLARITY_ASKED.find((a) => a.clarity === clarity)!.fill;

/** the drop of one answer, alone */
export const AnswerDrop = ({ palette, clarity, size }: { palette: Palette; clarity: number; size: number }) => (
  <ClarityDrop palette={palette} clarity={{ steps: palette.clarity }} step={0} fill={fillOf(clarity)} size={size} />
);

export function ClarityDrops({ palette, picked, onPick, label, id, clears = false }: {
  palette: Palette; picked: number | null; /** null: only shown */ onPick: ((n: number) => void) | null; /** the group's name for a screen reader */ label: string;
  /** the drops' testID, before "-3" */ id: string; /** a press on the picked one takes it off (a visit's), and it says so */ clears?: boolean;
}) {
  const under = useStackedRows();   // large text or a narrow window: an answer a row
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()} style={under ? undefined : { flexDirection: "row", marginHorizontal: -SPACE.s2 }}>
      {CLARITY_ASKED.map((c) => {
        const on = picked === c.clarity, word = CLARITY.words[c.clarity - 1]!, faint = picked !== null && !on;
        return (
          <Pressable key={c.clarity} testID={`${id}-${c.clarity}`} onPress={onPick ? () => onPick(c.clarity) : undefined} disabled={!onPick} aria-disabled={!onPick} accessibilityRole="radio" accessibilityLabel={on && clears ? SPOT_PAGE_WORDS.visit.clarityClear(c.clarity) : word} aria-checked={on} {...hitProps({ w: 50, h: 72 })}
                     style={under ? { flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 52, paddingHorizontal: SPACE.s2, borderLeftWidth: 4, borderLeftColor: on ? palette.accent : "transparent" }
                       : { flex: 1, minWidth: 0, alignItems: "center", gap: SPACE.s1, paddingVertical: SPACE.s2, borderBottomWidth: 4, borderBottomColor: on ? palette.accent : "transparent" }}>
            <View style={{ opacity: faint ? 0.45 : 1 }}><AnswerDrop palette={palette} clarity={c.clarity} size={under ? 36 : 44} /></View>
            <Text {...LABEL_PROPS} numberOfLines={2} style={{ ...(under ? TYPE.body : TYPE.metaSemi), color: faint ? palette.sub : palette.ink, textAlign: under ? "left" : "center" }}>{word}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
