/**
 * A LIST THIS PAGE READS IS OLD OR WAS NOT CHECKED: the box above the page's answer, in the in-season notice's own look: its head and line,
 * Try again, and where the list is on the web. Drawn for DFO's closures (`DfoGapBox`) and for the in-season changes (`InSeasonOldBox`).
 */
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { DFO_GAP_WORDS, INSEASON_WORDS, NET_WORDS, reported, sourceLineOf } from "@app/core";
import { SYNC_MIN_CHECK_MS } from "@app/ui";
import { Button } from "../Button";
import { SourceRow } from "../SourceRow";
import { Text } from "../Text";
import { GUTTER, RADIUS, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function OldListsBox({ id, words: { head, note }, web, salmonFailed, onRetry, palette, markAt = "center" }: {
  /** the box's testID, and the start of its parts' */
  id: string;
  words: { readonly head: string; readonly note: string };
  web: readonly { readonly name: string; readonly url: string }[];
  /** the salmon rules did not load either: a line of the box */
  salmonFailed: boolean;
  onRetry: () => Promise<void>; palette: Palette;
  /** where the mark stands beside a head of two lines */
  markAt?: "center" | "flex-start";
}) {
  const [asking, ask] = useAsking(onRetry);
  return (
    <View testID={id} style={{ marginTop: SPACE.s3, marginHorizontal: GUTTER, borderRadius: RADIUS.box, borderLeftWidth: 6, padding: SPACE.s3,
                               borderLeftColor: palette.warning, backgroundColor: palette.noAccessBand }}>
      <View style={{ flexDirection: "row", alignItems: markAt, gap: SPACE.s2 }}>
        <Text aria-hidden style={[TYPE.regsBodyBold, { color: palette.ink }]}>{INSEASON_WORDS.warn}</Text>
        <Text accessibilityRole="alert" style={[TYPE.regsBodyBold, { color: palette.ink, flex: 1 }]}>{head}</Text>
      </View>
      <Text style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{note}</Text>
      {salmonFailed && <Text testID={`${id}-salmon`} style={[TYPE.regsBody, { color: palette.ink, marginTop: SPACE.s1 }]}>{DFO_GAP_WORDS.page.salmon}</Text>}
      <Button palette={palette} kind="small" label={NET_WORDS.part.retry} busy={asking} onPress={ask} testID={`${id}-retry`} style={{ alignSelf: "flex-start", marginTop: SPACE.s2 }} />
      <SourceRow vm={sourceLineOf({ web: [...web] })} palette={palette} testID={`${id}-source`} />
    </View>
  );
}

/** The button waits while the feeds are asked, long enough to be seen: an answer that changes nothing leaves the box as it was. Nothing is left of the
 *  wait once the page is gone: in a test its end came after the page's window, and failed a run in which every test had passed. */
function useAsking(ask: () => Promise<void>): readonly [boolean, () => void] {
  const [asking, setAsking] = useState(false);
  const drop = useRef<() => void>(() => {});
  useEffect(() => () => drop.current(), []);
  return [asking, () => {
    drop.current();
    let here = true, wait: ReturnType<typeof setTimeout> | undefined;
    const seen = new Promise<void>((ok) => { wait = setTimeout(ok, SYNC_MIN_CHECK_MS); });
    drop.current = () => { here = false; clearTimeout(wait); };
    setAsking(true);
    void Promise.all([ask().catch(reported(undefined)), seen]).then(() => { if (here) setAsking(false); });
  }];
}
