/**
 * (T303, T2197) WHY MY LOCATION IS NOT SHOWN, and how to turn it on: under the map's buttons and over the map's card, which at a large text size reaches up to them.
 * It is not one of the buttons' column: its height would move the room of the key. While the key or a list is open it waits under it (the shell, which also
 * shuts them as the button is pressed), so the two never lie over each other.
 * A tap on the words puts it away, the button retries. (T2109) "Open Settings" is in the same box, beside the words and not in them: a control inside an alert is one a
 * screen reader cannot reach. It ends above the Key button, which stays in reach: words that are longer scroll, and it stays in sight.
 */
import { MAP_GEOMETRY } from "@app/map";
import { View } from "react-native";
import { OpenSettings, refusalSaid } from "../OpenSettings";
import { Pressable } from "../Pressable";
import { MIN_HIT } from "../regs/hit";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { FadedScroll } from "./FadedScroll";
import { useKeyCornerRoom } from "./MapCard";

/** its most at the default text size; the least height it keeps, two lines and the button */
const WIDTH = 220, LEAST = 120;

export function LocationNotice({ notice, dismiss, railFoot, area, palette }: {
  notice: string; dismiss: () => void; /** where the map's buttons end, and the map's size */ railFoot: number; area: { readonly w: number; readonly h: number }; palette: Palette;
}) {
  const top = railFoot + MAP_GEOMETRY.cornerGap, scale = useCappedScale(), key = useKeyCornerRoom();
  return (
    <View testID="my-location-box" style={{ position: "absolute", right: MAP_EDGE, top, maxWidth: Math.min(WIDTH * scale, area.w - 2 * MAP_EDGE), maxHeight: Math.max(LEAST, area.h - top - key - SPACE.s2),
                                            backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box, ...palette.lift }}>
      <FadedScroll palette={palette}>
        <Pressable testID="my-location-notice" onPress={dismiss} accessibilityRole="alert" style={{ minHeight: MIN_HIT, padding: 8 }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{refusalSaid(notice)}</Text>
        </Pressable>
      </FadedScroll>
      <View style={{ paddingHorizontal: 8 }}><OpenSettings palette={palette} line={notice} inset={0} /></View>
    </View>
  );
}
