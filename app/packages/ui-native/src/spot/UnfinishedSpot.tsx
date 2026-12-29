/**
 * (T2039) A SPOT THAT WAS BEING WRITTEN WHEN THE PHONE ENDED THE APP, offered at the next start in the app's own sheet: Keep adding
 * opens the page as it was; Discard asks once more, for it deletes; closing the sheet keeps it for the next start.
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { ADD_SPOT_WORDS, UNFINISHED_SPOT_WORDS as W } from "@app/core";
import { DRAFT_WORDS } from "@app/data/spots";
import { discards, type SpotDraft } from "@app/ui";
import { Button } from "../Button";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

export function UnfinishedSpot({ draft, palette, onKeep, onLater, onDiscard }: {
  draft: SpotDraft; palette: Palette; onKeep: () => void; onLater: () => void; onDiscard: () => void;
}): ReactNode {
  const [asking, setAsking] = useState(false);
  const visit = discards(draft) === "draftVisit", ask = visit ? ADD_SPOT_WORDS.visitAsk : DRAFT_WORDS;
  return (
    <Sheet open onClose={onLater} title={asking ? ask.title : visit ? W.visit : W.spot} sub={null} palette={palette} scroll dialog>
      <View testID="unfinished-spot" style={{ paddingTop: SPACE.s2, paddingBottom: SPACE.s2, gap: SPACE.s2 }}>
        <Text style={{ ...TYPE.body, color: palette.sub }}>{asking ? ask.detail : W.line(draft.title || draft.water?.name || null)}</Text>
        <Button palette={palette} label={DRAFT_WORDS.keep} onPress={onKeep} testID="unfinished-spot-keep" />
        <Button palette={palette} kind={asking ? "lose" : "ghost"} label={DRAFT_WORDS.discard} onPress={asking ? onDiscard : () => setAsking(true)} testID="unfinished-spot-discard" />
      </View>
    </Sheet>
  );
}
