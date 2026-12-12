/** (T1540) See `./PickSave.d.ts`. */
import { PICK_SAVE_WORDS } from "@app/core/corridor-save";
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

/** The row's look is today's "Save … for offline" row's (`SatelliteLayersRow`): a bright frame, as it is tapped. */
export function PickSaveRow({ palette, onPick }: { palette: Palette; onPick: () => void }) {
  return (
    <Pressable onPress={onPick} accessibilityRole="button" testID="pick-save-row"
               accessibilityLabel={`${PICK_SAVE_WORDS.row}. ${PICK_SAVE_WORDS.rowSub}`}
               style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s2, marginTop: SPACE.s2,
                        padding: SPACE.s2, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card }}>
      <Icon name="map" colour={palette.accent} size={20} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{PICK_SAVE_WORDS.row}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{PICK_SAVE_WORDS.rowSub}</Text>
      </View>
      <Chevron kind="next" colour={palette.sub} />
    </Pressable>
  );
}

export function PickSaveCard({ palette, state, onCancel, bottom }: {
  palette: Palette; state: "on" | "noName"; onCancel: () => void; bottom: number;
}) {
  // the wait is a back layer: back stops it, as Cancel does
  useBackLayer(true, onCancel);
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: bottom + MAP_EDGE }}>
      <View style={{ ...palette.lift }}>
        <Card palette={palette} testID="pick-save-card">
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            <Icon name="map" colour={palette.ink} size={24} />
            <Text testID="pick-save-words" accessibilityLiveRegion="polite" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>
              {state === "noName" ? PICK_SAVE_WORDS.noName : PICK_SAVE_WORDS.hint}
            </Text>
          </View>
          <View style={{ marginTop: SPACE.s2 }}>
            <Button palette={palette} kind="ghost" label={PICK_SAVE_WORDS.cancel} onPress={onCancel} testID="pick-save-cancel" />
          </View>
        </Card>
      </View>
    </View>
  );
}
