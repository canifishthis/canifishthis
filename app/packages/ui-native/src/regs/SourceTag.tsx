/**
 * (T879, owner 2026-11-18 ~20:53 "Two headers, one table", approved ~22:58) WHOSE RULE: a small square tag in the scope
 * kicker's type ("REGION 2-WIDE", GroupCard `kicker:scope`) — the sub colour inside a line2 outline, no status colour —
 * worn by each status block's name and by each row of the one species list, so a row is matched to its block by eye.
 * The words are core's (`SOURCE_WORDS`).
 */
import { View } from "react-native";
import { Text } from "../Text";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { Badge } from "../Badge";

/** (T1401) a `Badge`: one line, whole, at every text size (it was `oneLine` for the merged block alone, T1207). */
export function SourceTag({ text, palette, testID }: { text: string; palette: Palette; testID?: string }) {
  return (
    <Badge palette={palette} label={text} testID={testID ?? "source-tag"} />
  );
}

/** A block's name with its tag after it ("SALMON  [DFO]"), the block's header. */
export function TaggedTitle({ text, tag, palette, testID, wrap = false, label }: { text: string; tag: string; palette: Palette; testID: string;
  /** (T1207) kept for callers; (T1418) every title row now wraps: the tag drops under the name at a large text size, kept whole
   *  ("SALMON" + "DFO + B.C. SYNOPSIS" ran off the screen at the largest size). At the default size nothing moves. */
  wrap?: boolean;
  /** (T1207) what a screen reader says for the header (the merged block: both fish and the status), in place of the name */
  label?: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 2, alignItems: "center", columnGap: 8, marginBottom: 2 }}>
      <Text testID={testID} accessibilityRole="header" accessibilityLabel={label} style={[TYPE.kicker, { color: palette.ink }, { flexShrink: 1 }]}>{text}</Text>
      <SourceTag text={tag} palette={palette} testID={`${testID}:tag`} />
    </View>
  );
}
