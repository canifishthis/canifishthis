/**
 * (T2060) A small dark mark on a coloured bar: today's line on a season bar or the runs' slider, this gauge's or
 * this spot's mark on the flow bar.
 *
 * DRAWN AS A PICTURE (svg), never as a dark background: a browser add-on that makes a website dark (Dark Reader) keeps a
 * dark background dark, so the mark was black on black. It turns a small dark picture light, as it does a letter.
 */
import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { Palette } from "./theme";

export function InkMark({ palette, height, corner = 0, style }: { palette: Palette; height: number; corner?: number; style?: ViewStyle }): ReactNode {
  return (
    <View style={[{ height }, style]}>
      <Svg width="100%" height={height}><Rect width="100%" height={height} rx={corner} fill={palette.ink} /></Svg>
    </View>
  );
}
