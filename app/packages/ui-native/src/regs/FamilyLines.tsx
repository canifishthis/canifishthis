/**
 * (T1189, owner 2026-11-27 23:35 "S1, slimmer") THE CARD'S FAMILY LINES AND THE FOLD: two short lines at the head of the Rules
 * tab, one per family of fish ("Salmon: open", "Trout & char: open, keep up to 2 or 5"), the map's family first; and, under
 * that family's block, a one-line fold named by the OTHER family's line that opens its block. No logic: the lines are core
 * `familyLines`'s, the colours the palette's own (the salmon block's open / release / closed).
 */
import { View } from "react-native";
import type { FamilyLineVM } from "@app/core";
import { GUTTER, type Palette } from "../theme";
import { Text } from "../Text";
import { TYPE } from "../type";
import { Icon } from "../icons";
import { RegsPress } from "./RegsPress";

const ROW = { w: 44, h: 44 } as const;
const toneOf = (palette: Palette, t: FamilyLineVM["tone"]) =>
  t === "open" ? palette.salmon.open : t === "release" ? palette.salmon.release : t === "closed" ? palette.closed : palette.sub;

/** "Name: word", the word in its colour */
function Said({ line, palette }: { line: FamilyLineVM; palette: Palette }) {
  return <>{line.name}: <Text style={[TYPE.regsBodyBold, { color: toneOf(palette, line.tone) }]}>{line.word}</Text></>;
}

export function FamilyLines({ lines, palette }: { lines: readonly FamilyLineVM[]; palette: Palette }) {
  return (
    <View testID="family-lines" style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 8, gap: 2, borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      {lines.map((l) => (
        <Text key={l.family} testID={`family-line:${l.family}`} style={[TYPE.regsBodyBold, { color: palette.ink }]}><Said line={l} palette={palette} /></Text>
      ))}
    </View>
  );
}

/** the other family's line as a fold: a button, its spoken name its visible words (WCAG 2.5.3), open or shut by aria-expanded */
export function FamilyFold({ line, open, locked = false, onToggle, palette }: { line: FamilyLineVM; open: boolean; locked?: boolean; onToggle: () => void; palette: Palette }) {
  // (T1189) the block under it holds the wait and its Try again: shown, not foldable: the same row, no control, no arrow
  if (locked)
    return (
      <View testID="family-fold" style={{ minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: GUTTER,
                                          borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.line2 }}>
        <Text style={[TYPE.regsBodyBold, { color: palette.ink, flexShrink: 1 }]}><Said line={line} palette={palette} /></Text>
      </View>
    );
  return (
    <RegsPress testID="family-fold" accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${line.name}: ${line.word}`}
               onPress={onToggle} box={ROW}
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: GUTTER,
                        borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.line2 }}>
      <Text style={[TYPE.regsBodyBold, { color: palette.ink, flexGrow: 1, flexShrink: 1 }]}><Said line={line} palette={palette} /></Text>
      <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
    </RegsPress>
  );
}
