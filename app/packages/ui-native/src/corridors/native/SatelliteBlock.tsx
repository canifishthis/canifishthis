/**
 * (0.12.1 proposals, lane P4: AGENTS 34d; T1502 + T1503) THE WATER MAP TAB'S ONE SATELLITE BLOCK, in the look the owner is
 * shown (A-C; `today` is `useCorridorSave`'s own row). One frame, one title, one place for the buttons in every state
 * (nothing saved, saving, saved, failed): only the words, the icon and the bar's fill change. It draws `corridorBlockVM`
 * (@app/core/corridor-save) and decides nothing. A phone's only (corridors never ship on the web). Removed with the looks
 * the owner does not pick.
 *
 *   A  a card: the title, the state line and its detail and size, a bar kept for the download, the river left to save in
 *      words, then the main button and Remove / Stop.
 *   B  a strip at the map's foot (an accent edge on the tint): the title and the state in two lines beside the main button;
 *      under them the room as a bar with its share in words; Remove / Stop as a link.
 *   C  A's card with the room as a bar and both figures (the share used and the river left).
 */
import type { CorridorBlockVM } from "@app/core/corridor-save";
import type { ProposalLook } from "@app/core";
import { View } from "react-native";
import { Button } from "../../Button";
import { Icon, type IconName } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";

const ICON: Record<CorridorBlockVM["state"], IconName> = { none: "download", saving: "download", saved: "check", failed: "close" };

export function Meter({ value, palette, testID }: { value: number; palette: Palette; testID: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View testID={testID} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ height: 6, backgroundColor: palette.line }}>
      <View style={{ width: `${pct}%`, height: 6, backgroundColor: palette.accent }} />
    </View>
  );
}

export function SatelliteBlock({ look, vm, palette, onMain, onSecond }: {
  look: ProposalLook; vm: CorridorBlockVM; palette: Palette;
  onMain: () => void; onSecond: (id: string, action: "stop" | "remove") => void;
}) {
  const iconColour = vm.state === "failed" ? palette.closed : vm.state === "saved" ? palette.open : palette.accent;
  const second = vm.second && vm.id ? { ...vm.second, press: () => onSecond(vm.id!, vm.second!.action) } : null;
  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Icon name={ICON[vm.state]} colour={iconColour} size={20} />
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{vm.title}</Text>
    </View>
  );
  const words = (
    <View style={{ gap: SPACE.s1 }}>
      <Text testID="satellite-block-line" style={{ ...TYPE.body, color: palette.ink }}>{vm.line}</Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.sub}</Text>
    </View>
  );
  // the download's bar has its place in every state (empty when not saving), so the block keeps one height
  const progress = (
    <View style={{ height: 6 }}>
      {vm.progress !== null && <Meter value={vm.progress} palette={palette} testID="satellite-block-progress" />}
    </View>
  );
  if (look === "B")
    return (
      <View testID="satellite-block" style={{ gap: SPACE.s2, marginBottom: SPACE.s3, paddingVertical: SPACE.s2, paddingHorizontal: SPACE.s3,
                                              borderLeftWidth: 3, borderLeftColor: palette.accent, backgroundColor: palette.tint }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
          <View style={{ flex: 1, gap: SPACE.s1 }}>
            {head}
            <Text testID="satellite-block-line" style={{ ...TYPE.small, color: palette.ink }}>{vm.line}</Text>
          </View>
          <Button palette={palette} kind="small" grow={false} icon="download" label={vm.main} onPress={onMain} testID="satellite-block-main" />
        </View>
        {progress}
        <View style={{ gap: SPACE.s1 }}>
          <Meter value={vm.room.share} palette={palette} testID="satellite-block-room" />
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
            <Text style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{vm.room.near ?? vm.room.used}</Text>
            {second && <Button palette={palette} kind="link" grow={false} label={second.label} onPress={second.press} testID="satellite-block-second" />}
          </View>
        </View>
      </View>
    );
  return (
    <View testID="satellite-block" style={{ gap: SPACE.s2, marginBottom: SPACE.s3, padding: SPACE.s3, borderWidth: 1,
                                            borderColor: palette.line, backgroundColor: palette.card }}>
      {head}
      {words}
      {progress}
      {look === "C" ? (
        <View style={{ gap: SPACE.s1 }}>
          <Meter value={vm.room.share} palette={palette} testID="satellite-block-room" />
          <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.room.used}</Text>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{vm.room.near ?? vm.room.left}</Text>
        </View>
      ) : (
        <Text style={{ ...TYPE.small, color: palette.ink }} testID="satellite-block-room">{vm.room.near ?? vm.room.left}</Text>
      )}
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
