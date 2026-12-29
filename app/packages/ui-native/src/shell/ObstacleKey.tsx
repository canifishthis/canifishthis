/**
 * (T1302, T1401) THE FISH OBSTACLES' KEY, in the one key card: one icon and one word per type, as the Rules key draws it. The Layers
 * sheet no longer carries a key under its switch, so the Conditions and Info keys add this group while the switch is on. The words are
 * core's (`MAP_KEY.obstacle`); the icons are the map's own drawings.
 */
import { MAP_KEY, OBSTACLE_ICON_KINDS } from "@app/core";
import { View } from "react-native";
import { ObstacleIcon } from "../icons";
import { LegendRow } from "../Legend";
import { SPACE, type Palette } from "../theme";

/** (T2122) Further out than the map draws any obstacle: one line says to zoom in, in place of the marks. */
export function ObstaclesFarRow({ palette }: { palette: Palette }) {
  return (
    <View testID="legend-obstacles">
      <LegendRow palette={palette} swatch={<ObstacleIcon type="falls" ink={palette.ink} size={16} />}>{MAP_KEY.obstacleFar}</LegendRow>
    </View>
  );
}

export function ObstacleKeyGroup({ palette, far = false }: {
  palette: Palette;
  /** (T2122) the camera is further out than the map draws them */
  far?: boolean;
}) {
  if (far) return <ObstaclesFarRow palette={palette} />;
  return (
    <View testID="legend-obstacles" style={{ rowGap: SPACE.s1 }}>
      {OBSTACLE_ICON_KINDS.map((k) => (
        <LegendRow key={k} palette={palette} swatch={<ObstacleIcon type={k} ink={palette.ink} size={16} />}>{MAP_KEY.obstacle[k]}</LegendRow>
      ))}
    </View>
  );
}
