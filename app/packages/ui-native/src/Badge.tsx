/**
 * (T1401, UI-SPEC 6.3) THE BADGE: one geometry for every badge. One line, never wraps, never shrinks, square, 1 px border,
 * padding 2 / 6, `TYPE.pill`, `flexShrink: 0`, `alignSelf: flex-start`, a min width from `labelMinWidth`. No fill, ever
 * (fill is for tappable things); a badge is not pressable. Two looks: `quiet` (`sub`: MODELLED, DFO, B.C.) and `strong`
 * (`ink`: SPAWNING, a fact the angler acts on). The words come in as a prop (rule 25). Put badges in a `BadgeRow`, so one
 * that does not fit drops to the next line whole.
 */
import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "./Text";
import { LABEL_PROPS, LABEL_SCALE, TYPE, labelMinWidth } from "./type";
import type { Palette } from "./theme";

export type BadgeLook = "quiet" | "strong";

/** padding 6 + 6, border 1 + 1 (the min width counts the frame) */
const BADGE_FRAME = 14;

/** (T1480) the narrowest box that holds a `fit` badge whole: its longest word, framed, at the reader's text size
 *  (`fontScale` from `useWindowDimensions`); `extra` is the box's own side room. A card that cannot give it goes to its own row. */
export function fitBadgeWidth(label: string, fontScale: number, extra = 0): number {
  const scale = Math.min(Math.max(fontScale || 1, 1), LABEL_SCALE);
  return labelMinWidth(longestWord(label), TYPE.pill, scale, BADGE_FRAME + extra);
}
/** (owner 2026-12-11, "B.C. SYNOPSIS" wider than its words on the web) the min width counts a narrow mark (a full stop, a comma, a space)
 *  at a third of a capital's width, not a whole one: `labelMinWidth` priced "B.C. SYNOPSIS" three capitals too wide. Still an over-estimate. */
const NARROW = /[.,:;' ]/g;
function badgeMinWidth(label: string, scale: number): number {
  const narrow = (label.match(NARROW) ?? []).length;
  return labelMinWidth(label, TYPE.pill, scale, BADGE_FRAME) - Math.round(narrow * 0.4 * TYPE.pill.fontSize * scale);
}
const longestWord = (label: string) => label.split(" ").reduce((a, w) => (w.length > a.length ? w : a), "");

export function Badge({ palette, look = "quiet", label, testID, textTestID, a11yLabel, fit }: {
  palette: Palette; look?: BadgeLook; label: string; testID?: string;
  /** (T1480) for a narrow box (a Layers ground card): the words may break between words and the badge shrinks to its box;
   *  no word is ever cut (the min width is the longest word's). Absent: one line, never wraps. */
  fit?: boolean;
  /** a test anchor on the printed word itself (callers that had one on their Text keep it) */
  textTestID?: string;
  /** what a screen reader says when it is not the printed word (the caller's whole string, rule 33) */
  a11yLabel?: string;
}) {
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(Math.max(fontScale || 1, 1), LABEL_SCALE);
  const colour = look === "strong" ? palette.ink : palette.sub;
  const minLabel = fit ? longestWord(label) : label;
  return (
    <View testID={testID} accessibilityLabel={a11yLabel}
          style={{ flexShrink: fit ? 1 : 0, alignSelf: "flex-start", borderWidth: 1, borderColor: colour, borderRadius: palette.r.chip,
                   paddingVertical: 2, paddingHorizontal: 6, minWidth: badgeMinWidth(minLabel, scale) }}>
      <Text testID={textTestID} {...(fit ? { maxFontSizeMultiplier: LABEL_SCALE } : LABEL_PROPS)} style={{ ...TYPE.pill, color: colour }}>{label}</Text>
    </View>
  );
}

/** The badges' parent: a row that wraps, 8 between columns and 4 between rows. */
export function BadgeRow({ children, testID }: { children: ReactNode; testID?: string }) {
  return <View testID={testID} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8, rowGap: 4 }}>{children}</View>;
}
