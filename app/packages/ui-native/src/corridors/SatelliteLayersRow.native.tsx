/** (T1502) See `./SatelliteLayersRow.d.ts`. */
import { SATELLITE_HOME_WORDS } from "@app/core/corridor-save";
import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { Chevron } from "../Chevron";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { SATELLITE_HOME } from "./satelliteHome";

export function SatelliteLayersRow({ palette, onClose }: { palette: Palette; onClose: () => void }) {
  const home = useSyncExternalStore(SATELLITE_HOME.subscribe, SATELLITE_HOME.get);
  if (!home) return null;
  return (
    <Pressable onPress={() => { onClose(); home.open(); }} accessibilityRole="button" testID="satellite-home-layers"
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2, marginTop: SPACE.s2,
                        padding: SPACE.s2, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card }}>
      <Icon name="download" colour={palette.accent} size={20} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{SATELLITE_HOME_WORDS.layers(home.name)}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{SATELLITE_HOME_WORDS.layersSub}</Text>
      </View>
      <Chevron kind="next" colour={palette.sub} />
    </Pressable>
  );
}
