/**
 * (T1563, owner 2026-12-13 "A Sub-line on each row") A fish's licence line under its row or under a group's head: "You need
 * <stamp ›> <when>", the White sturgeon sub-line's own face (muted, the link bold), one line per stamp. The words are core's
 * (`stampLine`, from the licence answer); nothing is decided here. `inset` lines it up with the row's words.
 */
import { View } from "react-native";
import type { Line } from "@app/core";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { LineText, type KeepActions } from "./LineText";

export function StampLines({ lines, palette, actions, inset = 0, testID = "stamp-lines" }: {
  lines: readonly Line[]; palette: Palette; actions: KeepActions;
  /** the left space that lines the stamp up with the row's words */
  inset?: number; testID?: string }) {
  if (!lines.length) return null;
  return (
    <View testID={testID} style={{ paddingLeft: inset, paddingBottom: SPACE.s1 }}>
      {lines.map((l, i) => (
        <LineText key={i} line={l} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} linkStyle={TYPE.metaBold} />
      ))}
    </View>
  );
}
