/** (T1502, T1505) A thin bar for a share, 0-1: the download's progress, the satellite space used, this save of the phone's free space. Its key words sit under it. */
import { View } from "react-native";
import { SPACE, type Palette } from "../../theme";

export function Meter({ value, palette, testID }: { value: number; palette: Palette; testID: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View testID={testID} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ height: 6, backgroundColor: palette.line }}>
      <View style={{ width: `${pct}%`, height: 6, backgroundColor: palette.accent }} />
    </View>
  );
}

/** (T1549) A bar of parts side by side (shares of the whole, 0-1). The marked part is at least 6 px wide and stands 4 px over
 *  the bar at each side, so a save of 0.4% of a phone is still seen. */
export function MarkBar({ parts, palette, testID, height = 10 }: {
  parts: readonly { share: number; colour: string; mark?: boolean }[]; palette: Palette; testID: string; height?: number;
}) {
  return (
    <View testID={testID} accessibilityRole="progressbar" style={{ flexDirection: "row", alignItems: "center", height: height + SPACE.s2 }}>
      <View style={{ position: "absolute", left: 0, right: 0, height, backgroundColor: palette.line }} />
      {parts.map((p, i) => p.mark
        ? <View key={i} style={{ width: `${Math.max(0, p.share) * 100}%`, minWidth: 6, height: height + SPACE.s2, backgroundColor: p.colour,
                                 borderWidth: 1, borderColor: palette.ink }} />
        : <View key={i} style={{ width: `${Math.max(0, p.share) * 100}%`, height, backgroundColor: p.colour }} />)}
    </View>
  );
}
