/**
 * (T1549; owner pick A, 2026-12-13: "thin bar") THE SAVE WINDOW'S DOWNLOAD VIEW: the state's icon and title, a thin bar, the
 * bold "42% · 18 of 43 MB" under it, the note, then Cancel download and Close (Done once it is saved). The same four states:
 * running, waiting for Wi-Fi, done, failed. Draws `corridorDownloadVM`; decides nothing. (T1997) The phone says a stopped or a finished
 * one aloud, or a blind angler waits, hears nothing, and leaves home without the map.
 */
import type { CorridorDownloadVM } from "@app/core/corridor-download";
import { useEffect } from "react";
import { View } from "react-native";
import { announce } from "../../announce";
import { Button } from "../../Button";
import { Icon, type IconName } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";

const ICON: Record<CorridorDownloadVM["view"], IconName> = { running: "download", waiting: "pause", done: "check", failed: "close" };

export function DownloadPanel({ vm, palette, onStop, onLeave }: { vm: CorridorDownloadVM; palette: Palette; onStop: () => void; onLeave: () => void }) {
  const tone = vm.view === "failed" ? palette.closed : vm.view === "done" ? palette.open : vm.view === "waiting" ? palette.warning : palette.accent;
  const ended = vm.view === "failed" || vm.view === "done" ? `${vm.head}. ${vm.note}` : null;
  useEffect(() => { if (ended) announce(ended); }, [ended]);
  return (
    <View testID="corridor-dl" style={{ gap: SPACE.s2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name={ICON[vm.view]} colour={tone} size={20} />
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{vm.head}</Text>
      </View>
      {vm.view !== "failed" && (
        <View style={{ height: 10, backgroundColor: palette.line }} testID="corridor-dl-bar" accessibilityRole="progressbar"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={vm.pct}>
          <View style={{ width: `${vm.pct}%`, height: 10, backgroundColor: vm.view === "waiting" ? palette.sub : tone }} />
        </View>
      )}
      {vm.line && <Text testID="corridor-dl-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.line}</Text>}
      <View style={{ gap: SPACE.s1 }}>
        <Text testID="corridor-dl-note" style={{ ...TYPE.body, color: vm.view === "failed" ? palette.closed : palette.ink }}>{vm.note}</Text>
        {vm.small.map((s) => <Text key={s} style={{ ...TYPE.small, color: palette.sub }}>{s}</Text>)}
      </View>
      <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
        {vm.cancel && <View style={{ flex: 1 }}><Button palette={palette} kind="ghost" label={vm.cancel} testID="corridor-dl-cancel" onPress={onStop} /></View>}
        <View style={{ flex: 1 }}><Button palette={palette} kind={vm.cancel ? "ghost" : "solid"} label={vm.close} testID="corridor-dl-close" onPress={onLeave} /></View>
      </View>
    </View>
  );
}
