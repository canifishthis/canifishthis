/**
 * (T1119) THE BOAT LAUNCHES', MARINAS' AND PIERS' KEY, in the one key card of every map tab while the map draws them: the map's own icons and
 * core's words (`LAUNCH_MARK_WORDS`).
 */
import { LAUNCH_KEY, LAUNCH_MARK_WORDS } from "@app/core";
import { View } from "react-native";
import { AccessSwatch, accessKeyCell } from "../info/AccessSwatch";
import { LegendRow } from "../Legend";
import { SPACE, type Palette } from "../theme";

export function LaunchKeyGroup({ palette, theme }: { palette: Palette; theme: string }) {
  const cell = accessKeyCell(theme, LAUNCH_KEY);
  return (
    <View testID="legend-launches" style={{ rowGap: SPACE.s1 }}>
      {LAUNCH_KEY.map((k) => (
        <LegendRow key={k.id} palette={palette} cell={cell} swatch={<AccessSwatch testID={`launch-icon-${k.id}`} theme={theme} icons={k.icons} maybe={k.maybe} />}>
          {LAUNCH_MARK_WORDS[k.id]}
        </LegendRow>
      ))}
    </View>
  );
}
