/**
 * (T1549, AGENTS 34d: Q2) THE SAVE WINDOW'S SPACE CARD, four looks: the phone's free space with the selection marked on it (what
 * Download would fill), and Mapbox's real limit (750 tile packs) with its warning when near. Draws `corridorSpaceVM`; decides nothing.
 */
import { CORRIDOR_SPACE_WORDS as SW, type CorridorSpaceVM } from "@app/core/corridor-download";
import { CORRIDOR_ROOM_WORDS } from "@app/core/corridor-save";
import { View } from "react-native";
import { Card } from "../../Card";
import { Icon } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { SegBar } from "./Bars";
import type { Q2 } from "./look";

export function SpaceOptions({ vm, look, palette }: { vm: CorridorSpaceVM; look: Exclude<Q2, "today">; palette: Palette }) {
  const k = vm.keys;
  const key = (colour: string, text: string, id: string) => text === "" ? null : (
    <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <View style={{ width: 12, height: 12, backgroundColor: colour, borderWidth: 1, borderColor: palette.ink }} />
      <Text testID={id} style={{ ...TYPE.small, color: palette.ink, flexShrink: 1 }}>{text}</Text>
    </View>);
  const warn = vm.packs.near && (
    <View testID="corridor-space-near" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, padding: SPACE.s2,
                                                 borderWidth: 2, borderColor: palette.warning, backgroundColor: palette.card }}>
      <Icon name="close" colour={palette.warning} size={20} />
      <Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{vm.packs.past ? SW.past : CORRIDOR_ROOM_WORDS.near}</Text>
    </View>);
  const satellite = (
    <View style={{ gap: SPACE.s1 }}>
      <SegBar testID="corridor-space-packs" palette={palette}
              parts={[{ share: vm.packs.before, colour: palette.sub }, { share: Math.max(0, vm.packs.after - vm.packs.before), colour: palette.accent, mark: true }]} />
      <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.packs.line}</Text>
    </View>);

  if (look === "B") return (   // the bar is what is free now; this save is the mark at its left end
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        {vm.ofFree !== null && <>
          <SegBar testID="corridor-space-phone" palette={palette} parts={[{ share: vm.ofFree, colour: palette.accent, mark: true }]} />
          <Text testID="corridor-space-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.ofFreeLine}</Text>
        </>}
        {satellite}{warn}
      </View>
    </Card>);
  if (look === "C") return (   // two bars, each with the mark, each with its own heading
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s3 }}>
        {vm.phone && k && (
          <View style={{ gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{SW.phoneHead}</Text>
            <SegBar testID="corridor-space-phone" palette={palette}
                    parts={[{ share: vm.phone.used, colour: palette.sub }, { share: vm.phone.save, colour: palette.accent, mark: true }]} />
            <Text testID="corridor-space-line" style={{ ...TYPE.small, color: palette.ink }}>{`${k.save} · ${k.free}`}</Text>
          </View>)}
        <View style={{ gap: SPACE.s1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{SW.satelliteHead}</Text>
          {satellite}
        </View>
        {warn}
      </View>
    </Card>);
  if (look === "D") return (   // the figures first, in two columns; one thin bar under them
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        {k && <View style={{ flexDirection: "row", gap: SPACE.s3 }}>
          <View style={{ flex: 1 }}><Text style={{ ...TYPE.small, color: palette.sub }}>{SW.saveHead}</Text>
            <Text testID="corridor-space-save" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{k.saveSize}</Text></View>
          <View style={{ flex: 1 }}><Text style={{ ...TYPE.small, color: palette.sub }}>{SW.freeHead}</Text>
            <Text testID="corridor-space-free" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{k.freeSize}</Text></View>
        </View>}
        {vm.phone && <SegBar testID="corridor-space-phone" palette={palette} height={6}
                             parts={[{ share: vm.phone.used, colour: palette.sub }, { share: vm.phone.save, colour: palette.accent, mark: true }]} />}
        {satellite}{warn}
      </View>
    </Card>);
  return (   // A: the phone's whole storage in one bar: used, this save marked, free; a key of three rows
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        {vm.phone && k && <>
          <SegBar testID="corridor-space-phone" palette={palette}
                  parts={[{ share: vm.phone.used, colour: palette.sub }, { share: vm.phone.save, colour: palette.accent, mark: true }]} />
          <View style={{ gap: SPACE.s1 }}>
            {key(palette.sub, k.used, "corridor-space-used")}{key(palette.accent, k.save, "corridor-space-save")}{key(palette.line, k.free, "corridor-space-free")}
          </View>
        </>}
        {satellite}{warn}
      </View>
    </Card>);
}
