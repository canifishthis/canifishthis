/**
 * (T1505, T1503; owner 2026-12-10: "it should show how much memory is left and how much this will take up / if you can fit
 * it") THE SAVE WINDOW'S SPACE CARD: this save's size and whether it fits, the phone's free space as a bar (this save's share
 * of it, said under the bar), and the satellite space used as a bar with both figures. The words are core's
 * (`corridorFit`); it decides nothing.
 */
import type { CorridorFit } from "@app/core/corridor-save";
import { View } from "react-native";
import { Card } from "../../Card";
import { Icon } from "../../icons";
import { Text } from "../../Text";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { Meter } from "./Meter";

export function SpaceCard({ fit, palette }: { fit: CorridorFit; palette: Palette }) {
  return (
    <Card palette={palette} testID="corridor-save-space">
      <View style={{ gap: SPACE.s2 }}>
        <View style={{ gap: SPACE.s1 }}>
          {fit.thisSave && <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{fit.thisSave}</Text>}
          {fit.line && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <Icon name={fit.fits ? "check" : "close"} colour={fit.fits ? palette.accent : palette.closed} size={16} />
              <Text testID="corridor-save-fits" style={{ ...TYPE.small, flexShrink: 1, color: fit.fits ? palette.ink : palette.closed }}>{fit.line}</Text>
            </View>
          )}
        </View>
        {fit.phone && (
          <View style={{ gap: SPACE.s1 }}>
            {fit.phoneShare !== null && <Meter value={fit.phoneShare} palette={palette} testID="corridor-save-phone-bar" />}
            <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.phone}</Text>
            {fit.phoneKey && <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.phoneKey}</Text>}
          </View>
        )}
        <View style={{ gap: SPACE.s1 }}>
          <Meter value={fit.room.share} palette={palette} testID="corridor-save-room-bar" />
          <Text style={{ ...TYPE.small, color: palette.sub }}>{fit.room.used}</Text>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{fit.room.near ?? fit.room.left}</Text>
        </View>
      </View>
    </Card>
  );
}
