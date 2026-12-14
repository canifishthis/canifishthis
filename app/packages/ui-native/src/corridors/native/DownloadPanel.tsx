/**
 * (T1549, AGENTS 34d: Q1) THE SAVE WINDOW'S DOWNLOAD VIEW, four looks (A-D) for the same four states (running, waiting for
 * Wi-Fi, done, failed). Draws `corridorDownloadVM`; decides nothing.
 */
import type { CorridorDownloadVM } from "@app/core/corridor-download";
import { View } from "react-native";
import { Button } from "../../Button";
import { Icon, type IconName } from "../../icons";
import { Text } from "../../Text";
import { TYPE, typeAt } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { BlockBar } from "./Bars";
import type { Q1 } from "./look";

const ICON: Record<CorridorDownloadVM["view"], IconName> = { running: "download", waiting: "pause", done: "check", failed: "close" };

export function DownloadPanel({ vm, look, palette, onCancel, onClose }: {
  vm: CorridorDownloadVM; look: Q1; palette: Palette; onCancel: () => void; onClose: () => void;
}) {
  const tone = vm.view === "failed" ? palette.closed : vm.view === "done" ? palette.open : vm.view === "waiting" ? palette.warning : palette.accent;
  const bar = (h: number) => look === "C"
    ? <BlockBar value={vm.share} palette={palette} testID="corridor-dl-bar" />
    : <View style={{ height: h, backgroundColor: palette.line }} testID="corridor-dl-bar" accessibilityRole="progressbar"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={vm.pct}>
        <View style={{ width: `${vm.pct}%`, height: h, backgroundColor: vm.view === "waiting" ? palette.sub : tone }} />
      </View>;
  const words = (
    <View style={{ gap: SPACE.s1 }}>
      <Text testID="corridor-dl-note" style={{ ...TYPE.body, color: vm.view === "failed" ? palette.closed : palette.ink }}>{vm.note}</Text>
      {vm.small.map((s) => <Text key={s} style={{ ...TYPE.small, color: palette.sub }}>{s}</Text>)}
    </View>
  );
  const buttons = (
    <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
      {vm.cancel && <View style={{ flex: 1 }}><Button palette={palette} kind="ghost" label={vm.cancel} testID="corridor-dl-cancel" onPress={onCancel} /></View>}
      <View style={{ flex: 1 }}><Button palette={palette} kind={vm.cancel ? "ghost" : "solid"} label={vm.close} testID="corridor-dl-close" onPress={onClose} /></View>
    </View>
  );

  if (look === "B") return (   // the number first, big; the bar under it
    <View testID="corridor-dl" style={{ gap: SPACE.s2 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.head}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: SPACE.s2 }}>
        <Text style={{ ...typeAt("figureBig", 30), color: tone }}>{vm.view === "failed" ? "" : `${vm.pct}%`}</Text>
        <Text testID="corridor-dl-line" style={{ ...TYPE.body, color: palette.ink, flexShrink: 1 }}>{vm.line?.split(" · ")[1] ?? ""}</Text>
      </View>
      {vm.view !== "failed" && bar(14)}
      {words}{buttons}
    </View>
  );
  if (look === "D") return (   // one frame, its colour the state's, the state's icon
    <View testID="corridor-dl" style={{ gap: SPACE.s2, padding: SPACE.s3, borderWidth: 2, borderColor: tone, backgroundColor: palette.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name={ICON[vm.view]} colour={tone} size={24} />
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{vm.head}</Text>
      </View>
      {vm.view !== "failed" && bar(8)}
      {vm.line && <Text testID="corridor-dl-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.line}</Text>}
      {words}{buttons}
    </View>
  );
  // A (the thin bar, its words under it) and C (the same words over ten blocks)
  return (
    <View testID="corridor-dl" style={{ gap: SPACE.s2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name={ICON[vm.view]} colour={tone} size={20} />
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{vm.head}</Text>
      </View>
      {look === "C" && vm.line && <Text testID="corridor-dl-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.line}</Text>}
      {vm.view !== "failed" && bar(look === "C" ? 14 : 10)}
      {look === "A" && vm.line && <Text testID="corridor-dl-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.line}</Text>}
      {words}{buttons}
    </View>
  );
}
