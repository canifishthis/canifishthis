/**
 * (T1386, owner pick A) THE PAUSED-MAP CARD: where the map would be when the worker pauses it (`step` 3) or this install has none
 * (`step` 2). One centred card with the pause icon, three plain lines; the words are core `PAUSED_MAP_WORDS`. It decides nothing:
 * the state and where it is drawn belong to the caller.
 */
import { View } from "react-native";
import { PAUSED_MAP_WORDS, type PausedStep } from "@app/core";
import { Card } from "./Card";
import { Icon } from "./icons";
import { Text } from "./Text";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export function PausedMap({ palette, step }: { palette: Palette; step: PausedStep }) {
  return (
    <View testID="map-paused" style={{ flex: 1, backgroundColor: palette.tint, alignItems: "center", justifyContent: "center", padding: SPACE.s5 }}>
      <View style={{ width: "100%", maxWidth: 340 }}>
        <Card palette={palette}>
          <View style={{ gap: SPACE.s2 }}>
            <Icon name="pause" colour={palette.ink} size={24} />
            <Text testID="map-paused-title" style={{ ...TYPE.name, color: palette.ink }}>{PAUSED_MAP_WORDS.title[step]}</Text>
            <Text testID="map-paused-why" style={{ ...TYPE.body, color: palette.ink }}>{PAUSED_MAP_WORDS.why}</Text>
            <Text testID="map-paused-still" style={{ ...TYPE.body, color: palette.ink }}>{PAUSED_MAP_WORDS.still}</Text>
          </View>
        </Card>
      </View>
    </View>
  );
}
