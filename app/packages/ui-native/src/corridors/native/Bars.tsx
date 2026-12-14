/** (T1549, proposal) Bars for the save window: a bar of parts with one part marked, and a bar of blocks. Corridor-local like
 *  `Meter`; if the owner picks a look that needs one, it is filed with T1395 to become a shared part. */
import { View } from "react-native";
import { SPACE, type Palette } from "../../theme";

/** A bar of parts side by side (shares of the whole, 0-1). The marked part is at least 6 px wide and stands 4 px over the bar
 *  at each side, so a save of 0.4% of a phone is still seen. */
export function SegBar({ parts, palette, testID, height = 10 }: {
  parts: readonly { share: number; colour: string; mark?: boolean }[]; palette: Palette; testID: string; height?: number;
}) {
  return (
    <View testID={testID} accessibilityRole="progressbar" style={{ flexDirection: "row", alignItems: "center", height: height + 8,
                                                                    borderBottomWidth: 0 }}>
      <View style={{ position: "absolute", left: 0, right: 0, height, backgroundColor: palette.line }} />
      {parts.map((p, i) => p.mark
        ? <View key={i} style={{ width: `${Math.max(0, p.share) * 100}%`, minWidth: 6, height: height + 8, backgroundColor: p.colour,
                                 borderWidth: 1, borderColor: palette.ink }} />
        : <View key={i} style={{ width: `${Math.max(0, p.share) * 100}%`, height, backgroundColor: p.colour }} />)}
    </View>
  );
}

/** Ten square blocks, filled from the left (value 0-1). */
export function BlockBar({ value, palette, testID, blocks = 10 }: { value: number; palette: Palette; testID: string; blocks?: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const on = Math.floor(Math.max(0, Math.min(1, value)) * blocks + 1e-9);
  return (
    <View testID={testID} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ flexDirection: "row", gap: SPACE.s1, height: 14 }}>
      {Array.from({ length: blocks }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: i < on ? palette.accent : palette.line }} />
      ))}
    </View>
  );
}
