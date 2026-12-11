/** (0.12.1 proposals, lane P4: T1503) See `./CorridorRoomLine.d.ts`. */
import { corridorRoom, corridorRoomWords } from "@app/core/corridor-save";
import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { useProposalLook } from "../proposalLook";
import { CORRIDORS } from "./native/store";

export function CorridorRoomLine({ palette }: { palette: Palette }) {
  const look = useProposalLook("t1502");
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  if (look === "today") return null;
  const r = corridorRoom(snap.corridors);
  const w = corridorRoomWords(r);
  const bar = look !== "A";
  const pct = Math.round(r.share * 100);
  return (
    <View testID="offline-room" style={{ gap: SPACE.s1, paddingBottom: SPACE.s1 }}>
      {bar && (
        <View accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
              style={{ height: 6, backgroundColor: palette.line }}>
          <View style={{ width: `${pct}%`, height: 6, backgroundColor: palette.accent }} />
        </View>
      )}
      {bar && <Text style={{ ...TYPE.small, color: palette.sub }}>{w.used}</Text>}
      {look !== "B" && <Text style={{ ...TYPE.small, color: palette.ink }}>{w.near ?? w.left}</Text>}
    </View>
  );
}
