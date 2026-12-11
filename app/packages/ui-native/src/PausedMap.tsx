/**
 * (T1386, owner pick A) THE PAUSED-MAP CARD: where the map would be when the worker pauses it (`step` 3) or this install has none
 * (`step` 2). One centred card with the pause icon, three plain lines; the words are core `PAUSED_MAP_WORDS`. It decides nothing:
 * the state and where it is drawn belong to the caller.
 * (T1537, owner 2026-12-11) A SMALL MAP (the water page's Map view, `MiniMap`) says only that it is paused: `compact`, the pause icon and the
 * title line, centred in the box and never taller than it (it scrolls inside the box before it would be cut). Same words, none new.
 */
import { ScrollView, View } from "react-native";
import { PAUSED_MAP_WORDS, type PausedStep } from "@app/core";
import { Card } from "./Card";
import { Icon } from "./icons";
import { Text } from "./Text";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export function PausedMap({ palette, step, compact = false }: { palette: Palette; step: PausedStep; compact?: boolean }) {
  if (compact) {
    return (
      <View testID="map-paused" style={{ flex: 1, minHeight: 0, backgroundColor: palette.tint, overflow: "hidden", justifyContent: "center", padding: SPACE.s2 }}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ flexGrow: 0, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 340 }}>
            <Card palette={palette}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
                <Icon name="pause" colour={palette.ink} size={24} />
                <Text testID="map-paused-title" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1, flexShrink: 1 }}>{PAUSED_MAP_WORDS.title[step]}</Text>
              </View>
            </Card>
          </View>
        </ScrollView>
      </View>
    );
  }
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
