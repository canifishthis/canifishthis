/**
 * (T1938, owner 2026-12-25: "This selector is really ugly", then "A: tabs, and the whole week in one row") THE TWO LOOKS OF A
 * CHOICE ON A CONDITIONS CARD. WHAT is shown (Flow | Level | Change) is a row of TABS, the chosen one open to what lies under it.
 * WHEN (a day; the chart's 72 h | 1 week | Year) is a row of plain CELLS, the chosen one filled. Neither has a box or a shadow
 * of its own: they are part of the card they stand on. The maps keep their own strip (`CornerStrip`), which floats on a map.
 */
import { useNarrowWindow } from "./NameValue";
import { PixelRatio, View } from "react-native";
import { useCoachTarget } from "./CoachMarks";
import { Pressable } from "./Pressable";
import { radioKeyProps } from "./radioKeys";
import { MIN_HIT, hitProps } from "./regs/hit";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { LABEL_PROPS, LABEL_SCALE, TYPE, labelMinWidth } from "./type";

export interface PickOption {
  readonly key: string;
  readonly chip: string;
  /** said aloud */
  readonly label: string;
  readonly on: boolean;
  readonly onPress: () => void;
}
/** the reader's text size, as far as a label follows it (T1201) */
export const labelScale = () => Math.min(PixelRatio.getFontScale(), LABEL_SCALE);
/** a mixed-case word's glyph width, the bold face: "Change" and "1 week" measure 0.57 */
const WORD_EM = 0.62;
interface RowProps {
  palette: Palette; options: readonly PickOption[]; testID: string; label: string;
  /** (T456) the walkthrough's key for it */
  coach?: string;
}

/** on a wide card a tab stops growing here, and the row stays at the left */
const TAB_MAX = 136;
export const TAB_MARK = 3;
/** the tabs share the width up to `TAB_MAX` each; the plain ground after them takes only what is left on a wide card */
const TAB_SHARE = 1000;
const TAB_PAD = SPACE.s3;

/** One of several THINGS to look at: tabs across the top of a card, edge to edge. */
export function TabRow({ palette, options, testID, label, coach }: RowProps) {
  const ring = useCoachTarget(coach), narrow = useNarrowWindow();
  const min = Math.max(...options.map((o) => labelMinWidth(o.chip, TYPE.regsBodyBold, labelScale(), TAB_PAD, WORD_EM)));
  return (
    <View ref={ring} collapsable={false} testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          style={{ flexDirection: "row", alignSelf: "stretch", backgroundColor: palette.wash, ...(narrow ? { flexWrap: "wrap" } : null) }}>
      {options.map((o, i) => (
        <Pressable key={o.key} testID={`${testID}-${o.key}`} onPress={o.onPress} {...hitProps({ w: min, h: MIN_HIT })}
                   accessibilityRole="radio" accessibilityLabel={o.label} aria-checked={o.on}
                   style={{ flexGrow: TAB_SHARE, flexBasis: 0, minWidth: min, maxWidth: Math.max(TAB_MAX, min), height: MIN_HIT, alignItems: "center", justifyContent: "center",
                            backgroundColor: o.on ? palette.card : palette.wash,
                            borderTopWidth: TAB_MARK, borderTopColor: o.on ? palette.accent : palette.wash,
                            borderBottomWidth: 1, borderBottomColor: o.on ? palette.card : palette.line2,
                            borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.line2 }}>
          <Text {...LABEL_PROPS} style={{ ...(o.on ? TYPE.regsBodyBold : TYPE.regsBodySemi), color: o.on ? palette.ink : palette.sub }}>{o.chip}</Text>
        </Pressable>
      ))}
      <View style={{ flexGrow: 1, flexBasis: 0, borderBottomWidth: 1, borderBottomColor: palette.line2 }} />
    </View>
  );
}

/** THE FACE OF ONE CELL: filled where chosen. Two lines ("Sat" over "26") or one ("Now", "1 week"). */
export function PickCell({ palette, lines, on }: { palette: Palette; lines: readonly string[]; on: boolean }) {
  return (
    <View style={{ flex: 1, marginHorizontal: SPACE.s1 / 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? palette.accent : palette.card }}>
      {lines.map((t, i) => {
        const small = lines.length > 1 && i === 0;
        return (
          <Text key={t} {...LABEL_PROPS} style={{ ...(small ? TYPE.metaSemi : TYPE.regsBodyBold), color: on ? palette.onAccent : small ? palette.sub : palette.ink }}>{t}</Text>
        );
      })}
    </View>
  );
}

const CELL_MAX = 120;

/** One of a few TIMES (the chart's 72 h | 1 week | Year): cells that share the width. */
export function CellRow({ palette, options, testID, label, coach }: RowProps) {
  const ring = useCoachTarget(coach), narrow = useNarrowWindow();
  const min = Math.max(MIN_HIT, ...options.map((o) => labelMinWidth(o.chip, TYPE.regsBodyBold, labelScale(), SPACE.s3, WORD_EM)));
  return (
    <View ref={ring} collapsable={false} testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          style={{ flexDirection: "row", alignSelf: "stretch", ...(narrow ? { flexWrap: "wrap" } : null) }}>
      {options.map((o) => (
        <Pressable key={o.key} testID={`${testID}-${o.key}`} onPress={o.onPress} {...hitProps({ w: min, h: MIN_HIT })}
                   accessibilityRole="radio" accessibilityLabel={o.label} aria-checked={o.on}
                   style={{ minWidth: min, maxWidth: Math.max(CELL_MAX, min), height: MIN_HIT, flexGrow: 1, flexBasis: 0 }}>
          <PickCell palette={palette} lines={[o.chip]} on={o.on} />
        </Pressable>
      ))}
    </View>
  );
}
