/**
 * (T1820) THE MAP SAYS WHAT IT DOES NOT SHOW: DFO's closures (a closed river then looks open), the bait ban and fly-only marks, the run
 * timing; each line while its fault stands (`useStandingNotices`, stated in `useMapColouring`). In the map's notices, and as rows over a
 * water's own map. Each has a close, which moves it to the bell.
 */
import { View } from "react-native";
import { NET_WORDS } from "@app/core";
import type { StandingId, StandingNotice } from "@app/ui";
import { Button } from "../Button";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { hitProps } from "../regs/hit";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function LostMarksBar({ notices, onClose, onRetry = {}, palette, row = false }: {
  notices: readonly StandingNotice[]; onClose: (id: StandingId) => void; palette: Palette;
  /** (T2005) what a line can ask again now: its "Try again" */ onRetry?: Partial<Record<StandingId, () => void>>;
  /** over a water's own map: the screen's width */ row?: boolean;
}) {
  return notices.map((n) => (
    <View key={n.id} testID={`lost-marks-${n.id}`}
          style={{ flexDirection: "row", alignItems: "center", alignSelf: row ? "stretch" : "flex-start", maxWidth: "100%", paddingLeft: SPACE.s3,
                   backgroundColor: palette.noAccessBand, borderLeftWidth: 4, borderLeftColor: palette.warning }}>
      <Text accessibilityRole="alert" style={{ ...TYPE.metaBold, color: palette.ink, flexGrow: row ? 1 : 0, flexShrink: 1, paddingVertical: SPACE.s2 }}>{n.text}</Text>
      {onRetry[n.id] && <Button palette={palette} kind="link" size="meta" label={NET_WORDS.part.retry} onPress={onRetry[n.id]!} testID={`lost-marks-retry-${n.id}`} />}
      <Pressable {...hitProps({ w: 44, h: 44 })} testID={`lost-marks-close-${n.id}`} onPress={() => onClose(n.id)} accessibilityRole="button"
                 accessibilityLabel={`${NET_WORDS.banner.close}. ${n.text}`}
                 style={{ width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" colour={palette.ink} size={20} />
      </Pressable>
    </View>
  ));
}
