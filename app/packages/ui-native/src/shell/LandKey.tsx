/** (T2008) the swatch of a lake closed to most anglers 16 and over, for the Help page. */
import { View } from "react-native";
import type { Palette } from "../theme";

/** the swatch's side, px */
const SIDE = 16;
/** the stripes across it: how far each stands from the middle, px */
const STRIPES = [-6, 0, 6] as const;

/** The weave's stripes over a swatch `SIDE` px a side, in one direction. */
function stripes(colour: string, turn: string, width = 1.5) {
  return STRIPES.map((x) => (
    <View key={`${turn}${x}`} style={{ position: "absolute", left: (SIDE - 2) / 2 + x - width / 2, top: -SIDE / 2, width, height: SIDE * 2,
                                       backgroundColor: colour, transform: [{ rotate: turn }] }} />
  ));
}

/**
 * (T2008) A lake closed to most anglers 16 and over, as the Rules map draws it: red stripes and a red border over the lake's own colour (the
 * one most of these lakes have: a water with its own rules).
 */
export function AgeClosedSwatch({ palette }: { palette: Palette }) {
  const red = palette.waterStatus.closed;
  return (
    <View testID="swatch-age-closed" aria-hidden style={{ width: SIDE, height: SIDE, backgroundColor: palette.waterStatus.own, borderWidth: 2, borderColor: red, overflow: "hidden" }}>
      {stripes(red, "45deg", 2)}
    </View>
  );
}
