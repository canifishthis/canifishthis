/**
 * (T1820) DFO'S CLOSURES WERE NOT CHECKED, OR TOO LONG AGO: said on a page that says the water is open, above it, in the in-season
 * notice's own look (what and when: core `dfoGap`). Nothing to open or close: DFO's own page is its Source line.
 */
import { View } from "react-native";
import { INSEASON_WORDS, authorityWeb, dfoGapPage, sourceLineOf, type DfoGap } from "@app/core";
import { SourceRow } from "../SourceRow";
import { Text } from "../Text";
import { GUTTER, RADIUS, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function DfoGapBox({ gap, palette }: { gap: DfoGap; palette: Palette }) {
  const { head, note } = dfoGapPage(gap);
  return (
    <View testID="dfo-gap" style={{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box, borderLeftWidth: 6, padding: SPACE.s3,
                                    borderLeftColor: palette.warning, backgroundColor: palette.noAccessBand }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Text aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{INSEASON_WORDS.warn}</Text>
        <Text accessibilityRole="alert" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{head}</Text>
      </View>
      <Text style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{note}</Text>
      <SourceRow vm={sourceLineOf({ web: [authorityWeb("dfo")] })} palette={palette} testID="dfo-gap-source" />
    </View>
  );
}
