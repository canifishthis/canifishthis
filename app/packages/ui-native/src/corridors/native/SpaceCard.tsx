/**
 * (T1505, T1503, T1549; owner pick A, 2026-12-13: "whole storage") THE SAVE WINDOW'S SPACE CARD: the phone's whole storage as
 * one bar (used, this save marked, free) with a three-row key, then Mapbox's own limit (750 tile packs) as a bar with this
 * save marked, and a warning when it is nearly full. Draws `corridorSpaceVM`; decides nothing. A save that does not fit is said
 * over the choice itself (`OverBox`, T2158: "we should say how much over their storage or there tile quota they are").
 */
import { spaceNearWords, type CorridorSpaceVM } from "@app/core/corridor-download";
import type { CorridorFit, CorridorOver } from "@app/core/corridor-save";
import { View } from "react-native";
import { Card } from "../../Card";
import { ErrorState } from "../../ErrorState";
import { Icon } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { MarkBar } from "./Meter";

/** (T2158) The save is too big: how much over each limit, and what helps. Said aloud when it comes up (`ErrorState`), and Download stays off. */
export function OverBox({ over, palette }: { over: CorridorOver; palette: Palette }) {
  return (
    <View testID="corridor-over" style={{ gap: SPACE.s1, padding: SPACE.s2, borderWidth: 2, borderColor: palette.closed }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
        <Icon name="close" colour={palette.closed} size={16} />
        <ErrorState palette={palette} message={over.head} testID="corridor-save-fits" style={{ ...TYPE.bodyStrong, flexShrink: 1 }} />
      </View>
      {over.lines.map((l) => <Text key={l} style={{ ...TYPE.small, color: palette.ink }}>{l}</Text>)}
      <Text style={{ ...TYPE.small, color: palette.sub }}>{over.help}</Text>
    </View>
  );
}

export function SpaceCard({ vm, fit, palette }: { vm: CorridorSpaceVM; fit: CorridorFit; palette: Palette }) {
  const k = vm.keys;
  const near = spaceNearWords(vm, fit);
  const key = (colour: string, text: string, id: string) => text === "" ? null : (
    <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <View style={{ width: SPACE.s3, height: SPACE.s3, backgroundColor: colour, borderWidth: 1, borderColor: palette.ink }} />
      <Text testID={id} style={{ ...TYPE.small, color: palette.ink, flexShrink: 1 }}>{text}</Text>
    </View>);
  return (
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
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
        {near && (
          <View testID="corridor-space-near" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, padding: SPACE.s2,
                                                       borderWidth: 2, borderColor: palette.warning, backgroundColor: palette.card }}>
            <Icon name="close" colour={palette.warning} size={20} />
            <Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{near}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}
