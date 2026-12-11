/**
 * (T1502 + T1503; owner 2026-12-10: "I like the look of card with bar") THE SATELLITE PLACE'S ONE BLOCK, in the card-with-bar
 * look: the same frame, title and buttons' place in every state (nothing saved, saving, saved, failed): only the words, one
 * icon and the bars' fill change. The title, the state line with its detail and size, the download's bar (empty when not
 * saving, so the block keeps one height), the satellite space used as a bar with both figures (the share used and the river
 * left to save), then the main button and Remove / Stop. It draws `corridorBlockVM` (@app/core/corridor-save) and decides
 * nothing. A phone's only (corridors never ship on the web).
 */
import type { CorridorBlockVM } from "@app/core/corridor-save";
import { View } from "react-native";
import { Button } from "../../Button";
import { Icon, type IconName } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { Meter } from "./Meter";

const ICON: Record<CorridorBlockVM["state"], IconName> = { none: "download", saving: "download", saved: "check", failed: "close" };

export function SatelliteBlock({ vm, palette, onMain, onSecond }: {
  vm: CorridorBlockVM; palette: Palette; onMain: () => void; onSecond: (id: string, action: "stop" | "remove") => void;
}) {
  const iconColour = vm.state === "failed" ? palette.closed : vm.state === "saved" ? palette.open : palette.accent;
  const second = vm.second && vm.id ? { ...vm.second, press: () => onSecond(vm.id!, vm.second!.action) } : null;
  return (
    <View testID="satellite-block" style={{ gap: SPACE.s2, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line,
                                            backgroundColor: palette.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name={ICON[vm.state]} colour={iconColour} size={20} />
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{vm.title}</Text>
      </View>
      <View style={{ gap: SPACE.s1 }}>
        <Text testID="satellite-block-line" style={{ ...TYPE.body, color: palette.ink }}>{vm.line}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.sub}</Text>
      </View>
      {/* the download's bar has its place in every state (empty when not saving), so the block keeps one height */}
      <View style={{ height: 6 }}>
        {vm.progress !== null && <Meter value={vm.progress} palette={palette} testID="satellite-block-progress" />}
      </View>
      <View style={{ gap: SPACE.s1 }}>
        <Meter value={vm.room.share} palette={palette} testID="satellite-block-room" />
        <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.room.used}</Text>
        <Text style={{ ...TYPE.small, color: palette.ink }}>{vm.room.near ?? vm.room.left}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
        <View style={{ flex: 1 }}>
          <Button palette={palette} icon="download" label={vm.main} onPress={onMain} testID="satellite-block-main" />
        </View>
        {/* Remove / Stop's place is kept when there is nothing to remove: the main button never moves */}
        <View style={{ minWidth: 110 }}>
          {second && <Button palette={palette} kind={second.action === "remove" ? "danger" : "ghost"} label={second.label}
                             onPress={second.press} testID="satellite-block-second" />}
        </View>
      </View>
    </View>
  );
}
