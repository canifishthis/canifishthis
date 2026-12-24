/**
 * (T1820) DFO'S CLOSURES WERE NOT CHECKED, OR TOO LONG AGO: said on a page that says the water is open, above it, in the in-season
 * notice's own look (what and when: core `dfoGap`). One notice for all of it (owner 2026-12-22: "try again should be in the notice not below"):
 * salmon rules that did not load are a line of it, and its button asks for both.
 */
import { useState } from "react";
import { View } from "react-native";
import { DFO_GAP_WORDS, INSEASON_WORDS, NET_WORDS, authorityWeb, dfoGapPage, reported, sourceLineOf, type DfoGap } from "@app/core";
import { SYNC_MIN_CHECK_MS } from "@app/ui";
import { Button } from "../Button";
import { SourceRow } from "../SourceRow";
import { Text } from "../Text";
import { GUTTER, RADIUS, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function DfoGapBox({ gap, salmonFailed, onRetry, palette }: { gap: DfoGap; salmonFailed: boolean; onRetry: () => Promise<void>; palette: Palette }) {
  const { head, note } = dfoGapPage(gap);
  const [asking, ask] = useAsking(onRetry);
  return (
    <View testID="dfo-gap" style={{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box, borderLeftWidth: 6, padding: SPACE.s3,
                                    borderLeftColor: palette.warning, backgroundColor: palette.noAccessBand }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Text aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{INSEASON_WORDS.warn}</Text>
        <Text accessibilityRole="alert" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{head}</Text>
      </View>
      <Text style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{note}</Text>
      {salmonFailed && <Text testID="dfo-gap-salmon" style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{DFO_GAP_WORDS.page.salmon}</Text>}
      <Button palette={palette} kind="small" label={NET_WORDS.part.retry} busy={asking} onPress={ask} testID="dfo-gap-retry" style={{ alignSelf: "flex-start", marginTop: SPACE.s2 }} />
      <SourceRow vm={sourceLineOf({ web: [authorityWeb("dfo")] })} palette={palette} testID="dfo-gap-source" />
    </View>
  );
}

/** The button waits while DFO is asked, long enough to be seen: an answer that changes nothing leaves the box as it was. */
function useAsking(ask: () => Promise<void>): readonly [boolean, () => void] {
  const [asking, setAsking] = useState(false);
  return [asking, () => {
    setAsking(true);
    void Promise.all([ask().catch(reported(undefined)), new Promise((ok) => setTimeout(ok, SYNC_MIN_CHECK_MS))]).then(() => setAsking(false));
  }];
}
