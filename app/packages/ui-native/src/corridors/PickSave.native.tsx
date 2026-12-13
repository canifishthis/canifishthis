/** (T1540) See `./PickSave.d.ts`. */
import { PICK_SAVE_WORDS, SATELLITE_HOME_WORDS } from "@app/core/corridor-save";
import { useBackLayer } from "@app/ui";
import { View } from "react-native";
import { Button } from "../Button";
import { Card } from "../Card";
import { Chevron } from "../Chevron";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

/**
 * (T1545, a proposal: AGENTS 34d) THE LOOK OF THE SAVE OFFERED ON A CARD. "row" (the default, built first): today's "Save … for
 * offline" row of the Layers sheet, in the card over the water's card. "button": the same words as one full-width button.
 * Shown to the owner as whole options; a build can set EXPO_PUBLIC_T1545_LOOK to see the other.
 */
type OfferLook = "row" | "button";
const OFFER_LOOK: OfferLook = process.env.EXPO_PUBLIC_T1545_LOOK === "button" ? "button" : "row";

/** The row's look is today's "Save … for offline" row's (`SatelliteLayersRow`): a bright frame, as it is tapped. */
function SaveRow({ palette, title, sub, onPress, testID }: { palette: Palette; title: string; sub: string; onPress: () => void; testID: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} accessibilityLabel={`${title}. ${sub}`}
               style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s2, marginTop: SPACE.s2,
                        padding: SPACE.s2, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card }}>
      <Icon name="map" colour={palette.accent} size={20} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{title}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{sub}</Text>
      </View>
      <Chevron kind="next" colour={palette.sub} />
    </Pressable>
  );
}

/** Under the Layers sheet's ground choices: the row that starts the pick. */
export function PickSaveRow({ palette, onPick }: { palette: Palette; onPick: () => void }) {
  return <SaveRow palette={palette} title={PICK_SAVE_WORDS.row} sub={PICK_SAVE_WORDS.rowSub} onPress={onPick} testID="pick-save-row" />;
}

export function PickSaveCard({ palette, offer, onSave, onCancel, bottom }: {
  palette: Palette; offer: { name: string } | null; onSave: () => void; onCancel: () => void; bottom: number;
}) {
  // the wait is a back layer: back stops it, as Cancel does
  useBackLayer(true, onCancel);
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: bottom + MAP_EDGE }}>
      <View style={{ ...palette.lift }}>
        <Card palette={palette} testID="pick-save-card">
          {offer === null ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
              <Icon name="map" colour={palette.ink} size={24} />
              <Text testID="pick-save-words" accessibilityLiveRegion="polite" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>
                {PICK_SAVE_WORDS.hint}
              </Text>
            </View>
          ) : OFFER_LOOK === "button" ? (
            <Button palette={palette} label={SATELLITE_HOME_WORDS.layers(offer.name)} icon="download" onPress={onSave} testID="pick-save-offer" />
          ) : (
            <SaveRow palette={palette} title={SATELLITE_HOME_WORDS.layers(offer.name)} sub={SATELLITE_HOME_WORDS.layersSub}
                     onPress={onSave} testID="pick-save-offer" />
          )}
          <View style={{ marginTop: SPACE.s2 }}>
            <Button palette={palette} kind="ghost" label={PICK_SAVE_WORDS.cancel} onPress={onCancel} testID="pick-save-cancel" />
          </View>
        </Card>
      </View>
    </View>
  );
}
