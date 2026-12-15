/**
 * (T1572, owner 2026-12-14: "On rc3 we need a good way to send data") SHARE A SPOT THAT HAS VISITS: one question before the
 * link is made, "Include my visits (N)", off by default. On, the link holds each visit's day, stars, clarity and notes (never photos);
 * when that link would be long it says so plainly and the only way to send is without the visits.
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SPOT_LINK_WORDS as W } from "@app/core";
import { Button } from "../Button";
import { Chip } from "../Chip";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { TYPE } from "../type";
import { GUTTER, SPACE, type Palette } from "../theme";

export function SpotShareSheet({ open, visits, tooLong, palette, onSend, onClose }: {
  open: boolean; visits: number; tooLong: boolean; palette: Palette; onSend: (withVisits: boolean) => void; onClose: () => void;
}) {
  const [on, setOn] = useState(false);
  // (review) the sheet stays mounted: every opening starts with the visits off
  useEffect(() => { if (open) setOn(false); }, [open]);
  const blocked = on && tooLong;
  return (
    <Sheet open={open} onClose={onClose} title={W.shareTitle} sub={null} palette={palette} dialog>
      <View style={{ gap: SPACE.s3, paddingHorizontal: GUTTER, paddingTop: SPACE.s2, paddingBottom: SPACE.s2 }} testID="spot-share-sheet">
        <Chip palette={palette} look="toggle" label={W.includeVisits(visits)} on={on} onPress={() => setOn(!on)} role="button" testID="spot-share-visits" />
        <Text style={{ ...TYPE.small, color: palette.sub }}>{W.includeVisitsDetail}</Text>
        {blocked ? <Text style={{ ...TYPE.body, color: palette.ink }} testID="spot-share-long">{W.tooLong}</Text> : null}
        <Button palette={palette} label={W.shareSend} onPress={blocked ? undefined : () => { onSend(on); onClose(); }} testID="spot-share-send" />
        {blocked ? <Button palette={palette} kind="ghost" label={W.shareWithout} onPress={() => { onSend(false); onClose(); }} testID="spot-share-without" /> : null}
        <Button palette={palette} kind="ghost" label={W.shareCancel} onPress={onClose} testID="spot-share-cancel" />
      </View>
    </Sheet>
  );
}
