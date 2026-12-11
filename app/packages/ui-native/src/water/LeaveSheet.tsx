/**
 * (T1483, owner 2026-12-10 "A: sheet") THE ASK BEFORE THE MAP TAB LEAVES FOR ANOTHER STREAM: "Go to <water>?", a short line, Stay
 * and Go. A step to another part of the same water never asks. The app's one bottom `Sheet` and `Button`; the words are core's.
 */
import { MAP_CHROME_WORDS as W } from "@app/core";
import { View } from "react-native";
import { Button } from "../Button";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

export function LeaveSheet({ palette, name, onGo, onStay }: { palette: Palette; name: string | null; onGo: () => void; onStay: () => void }) {
  return (
    <Sheet open={name !== null} onClose={onStay} title={name === null ? "" : W.confirmTitle(name)} palette={palette}>
      <View testID="water-map-leave" style={{ paddingHorizontal: SPACE.s4, paddingTop: 12, paddingBottom: SPACE.s3, gap: SPACE.s3 }}>
        <Text style={{ ...TYPE.body, color: palette.sub }}>{W.confirmBody}</Text>
        <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
          <Button palette={palette} kind="ghost" label={W.stay} onPress={onStay} testID="water-map-leave-stay" />
          <Button palette={palette} label={W.go} onPress={onGo} testID="water-map-leave-go" a11yLabel={name === null ? W.go : W.goTo(name)} />
        </View>
      </View>
    </Sheet>
  );
}
