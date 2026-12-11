/** (T1502, T1505) A thin bar for a share, 0-1: the download's progress, the satellite space used, this save of the phone's free space. Its key words sit under it. */
import { View } from "react-native";
import type { Palette } from "../../theme";

export function Meter({ value, palette, testID }: { value: number; palette: Palette; testID: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View testID={testID} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ height: 6, backgroundColor: palette.line }}>
      <View style={{ width: `${pct}%`, height: 6, backgroundColor: palette.accent }} />
    </View>
  );
}
