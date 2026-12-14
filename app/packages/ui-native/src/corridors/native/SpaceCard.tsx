/**
 * (T1505, T1503, T1549; owner pick A, 2026-12-13: "whole storage") THE SAVE WINDOW'S SPACE CARD: the phone's whole storage as
 * one bar (used, this save marked, free) with a three-row key, then Mapbox's own limit (750 tile packs) as a bar with this
 * save marked, and a warning when it is nearly full. When the save does not fit, the reason is said first (Download stays
 * off). Draws `corridorSpaceVM` and `corridorFit`; decides nothing.
 */
import { CORRIDOR_SPACE_WORDS as SW, type CorridorSpaceVM } from "@app/core/corridor-download";
import { CORRIDOR_ROOM_WORDS, type CorridorFit } from "@app/core/corridor-save";
import { View } from "react-native";
import { Card } from "../../Card";
import { Icon } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { MarkBar } from "./Meter";

export function SpaceCard({ vm, fit, palette }: { vm: CorridorSpaceVM; fit: CorridorFit; palette: Palette }) {
  const k = vm.keys;
  const key = (colour: string, text: string, id: string) => text === "" ? null : (
    <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <View style={{ width: 12, height: 12, backgroundColor: colour, borderWidth: 1, borderColor: palette.ink }} />
      <Text testID={id} style={{ ...TYPE.small, color: palette.ink, flexShrink: 1 }}>{text}</Text>
    </View>);
  return (
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        {fit.fits === false && fit.line && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
            <Icon name="close" colour={palette.closed} size={16} />
            <Text testID="corridor-save-fits" style={{ ...TYPE.small, flexShrink: 1, color: palette.closed }}>{fit.line}</Text>
          </View>
        )}
        {vm.phone && k && <>
          <MarkBar testID="corridor-space-phone" palette={palette}
                   parts={[{ share: vm.phone.used, colour: palette.sub }, { share: vm.phone.save, colour: palette.accent, mark: true }]} />
          <View style={{ gap: SPACE.s1 }}>
            {key(palette.sub, k.used, "corridor-space-used")}{key(palette.accent, k.save, "corridor-space-save")}{key(palette.line, k.free, "corridor-space-free")}
          </View>
        </>}
        <View style={{ gap: SPACE.s1 }}>
          <MarkBar testID="corridor-space-packs" palette={palette}
                   parts={[{ share: vm.packs.before, colour: palette.sub }, { share: Math.max(0, vm.packs.after - vm.packs.before), colour: palette.accent, mark: true }]} />
          <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.packs.line}</Text>
        </View>
        {vm.packs.near && (
          <View testID="corridor-space-near" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, padding: SPACE.s2,
                                                       borderWidth: 2, borderColor: palette.warning, backgroundColor: palette.card }}>
            <Icon name="close" colour={palette.warning} size={20} />
            <Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{vm.packs.past ? SW.past : CORRIDOR_ROOM_WORDS.near}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}
