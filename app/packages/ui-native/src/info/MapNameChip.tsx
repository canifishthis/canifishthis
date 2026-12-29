/**
 * (T1362) THE NAME ON THE FACTS MAP: a framed chip at the top-left, MAP_EDGE in, the card's fill, ink text, an ink border and the map
 * cards' hard shadow; the page's heading for a screen reader. One chip for a lake's map and a river's. (T1923) The water's other names
 * stand in it beside the name, as in the title row of the other tabs: the words where they fit on the name's line clear of the Layers
 * button, else the arrow alone, so the chip is no taller for them.
 */
import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { useNameInBar } from "../nameInBar";
import { WithOtherNames } from "../OtherNames";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { CAPPED_SCALE, TYPE } from "../type";

/** what the chip adds to its words' width: its padding and its border */
const CHIP_SIDES = 2 * (SPACE.s2 + 1);

export function MapNameChip({ name, palette, testID, onBox, room, children }: {
  name: string; palette: Palette; testID: string;
  /** (T2027) The box as it is drawn: the open key takes the room under it (`useSmallKeyRoom`). */
  onBox?: (e: LayoutChangeEvent) => void;
  /** (T2050) What the layers button takes at the right (`layersRoom`): the name ends before it, on as many lines as it takes. */
  room: number;
  /** Under the chip: the key, where the map is too low for a corner of its own. */
  children?: React.ReactNode;
}) {
  const scale = useCappedScale(), lines = Math.ceil(2 * scale);   // the name keeps its words at larger text, as the title row's (T40)
  const [width, setWidth] = useState<number | null>(null);
  const inBar = useNameInBar();   // (T2144) the back row above says it: the key alone stands here
  return (
    <View pointerEvents="box-none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, top: MAP_EDGE, alignItems: "flex-start" }}>
      {!inBar && <View pointerEvents="box-none" style={{ width: "100%", paddingRight: room, alignItems: "flex-start" }}>
        <View testID={testID} onLayout={onBox} style={{ maxWidth: "100%", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink,
                                       borderRadius: palette.r.box, paddingHorizontal: SPACE.s2, paddingVertical: SPACE.s1, ...palette.lift }}>
          <WithOtherNames water={name} palette={palette} room={0} nameLine={TYPE.headerName.lineHeight * scale} linesUnder
                          width={width === null ? null : width - CHIP_SIDES - room}>
            <Text accessibilityRole="header" numberOfLines={lines} maxFontSizeMultiplier={CAPPED_SCALE}
                  style={[TYPE.headerName, { color: palette.ink }]}>{name}</Text>
          </WithOtherNames>
        </View>
      </View>}
      {/* the key brings the space under a name with it */}
      {inBar ? <View pointerEvents="box-none" style={{ marginTop: -SPACE.s2 }}>{children}</View> : children}
    </View>
  );
}
