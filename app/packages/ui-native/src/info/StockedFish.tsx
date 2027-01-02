/** (T200) THE BADGES of a stocked lake, as the Facts map draws them, for its key. */
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { FISH_AT, FISH_PATH, STOCK_RECENCY, type FishSize, type StockRecency } from "@app/core";
import { Text } from "../Text";
import { inkOn, type Palette } from "../theme";
import { TYPE } from "../type";

const BANDS = STOCK_RECENCY.map((b) => b.band);

/** THE BADGE: a square in the map's colour, with a fish as big as the biggest fish stocked. No band: a key's plain square; no size: colour alone. */
export function StockBadge({ band, size, w, palette, likely = false }: {
  band: StockRecency | null; size: FishSize | null; w: number | "100%"; palette: Palette; /** the map's "?" of a lake not confirmed */ likely?: boolean;
}) {
  const fill = band ? palette.stock[BANDS.indexOf(band)]! : palette.card;
  return (
    <View style={{ width: w, aspectRatio: 1, backgroundColor: fill, borderWidth: 1, borderColor: palette.ink }}>
      {size && (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          {FISH_AT[size].map(([x, y, s]) => <G key={x} transform={`translate(${x} ${y}) scale(${s})`}><Path d={FISH_PATH} fill={inkOn(fill, palette)} /></G>)}
        </Svg>
      )}
      {likely && <Text maxFontSizeMultiplier={1} style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "center" }}>?</Text>}
    </View>
  );
}

/** The map's badge of several lakes, for its key: the number is an example. */
export function StockGroupBadge({ palette }: { palette: Palette }) {
  return (
    <View style={{ width: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink }}>
      <Svg width={12} height={6} viewBox="0 0 24 12"><Path d={FISH_PATH} fill={palette.ink} /></Svg>
      <Text maxFontSizeMultiplier={1} style={{ ...TYPE.small, color: palette.ink }}>3</Text>
    </View>
  );
}
