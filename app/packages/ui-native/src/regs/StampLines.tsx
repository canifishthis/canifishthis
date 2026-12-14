/**
 * (T1563 PROPOSAL) the stamp lines of one row or group, as the look says. A: "You need <stamp ›> <when>" in the sturgeon
 * sub-line's own face (muted); B: the same lines, drawn once under the table by the caller; C: the short tag, a 44 px press
 * that opens the Licence tab. Words are core's (`stampLine`, `STAMP_WORDS.TAG`); nothing is decided here.
 */
import { View } from "react-native";
import { STAMP_WORDS, type Line } from "@app/core";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { LineText, type KeepActions } from "./LineText";
import { RegsPress } from "./RegsPress";

export function StampLines({ lines, look, palette, actions, inset = 0, testID = "stamp-lines" }: {
  lines: readonly Line[]; look: "A" | "B" | "C"; palette: Palette; actions: KeepActions;
  /** the left space that lines the stamp up with the row's words */
  inset?: number; testID?: string }) {
  if (!lines.length) return null;
  if (look === "C")
    return (
      <View testID={`${testID}:tag`} style={{ paddingLeft: inset }}>
        <RegsPress accessibilityRole="button" accessibilityLabel={STAMP_WORDS.TAG} box={{ w: 44, h: 44 }} onPress={() => actions.onTab("licence")}
                   style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={[TYPE.metaBold, { color: palette.accent }]}>{STAMP_WORDS.TAG}</Text>
        </RegsPress>
      </View>
    );
  return (
    <View testID={testID} style={{ paddingLeft: inset, paddingBottom: SPACE.s1 }}>
      {lines.map((l, i) => (
        <LineText key={i} line={l} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} linkStyle={TYPE.metaBold} />
      ))}
    </View>
  );
}
