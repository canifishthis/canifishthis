/** (T1503) See `./CorridorRoomLine.d.ts`. */
import { corridorRoom, corridorRoomWords } from "@app/core/corridor-save";
import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { Meter } from "./native/Meter";
import { CORRIDORS } from "./native/store";

export function CorridorRoomLine({ palette }: { palette: Palette }) {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const r = corridorRoom(snap.corridors);
  const w = corridorRoomWords(r);
  return (
    <View testID="offline-room" style={{ gap: SPACE.s1, paddingBottom: SPACE.s1 }}>
      <Meter value={r.share} palette={palette} testID="offline-room-bar" />
      <Text style={{ ...TYPE.small, color: palette.sub }}>{w.used}</Text>
      <Text style={{ ...TYPE.small, color: palette.ink }}>{w.near ?? w.left}</Text>
    </View>
  );
}
