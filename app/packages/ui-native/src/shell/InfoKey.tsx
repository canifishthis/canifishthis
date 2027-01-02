/** (T2197) THE MARKS OF THE FACTS MAP'S KEY that are no river and no plain area: as the map draws them. */
import { View } from "react-native";
import { Icon, LakeRings } from "../icons";
import { inkOn, type Palette } from "../theme";

/** (T2125) a stocked lake between: the small square of smaller or older fish */
export function SmallSquare({ palette }: { palette: Palette }) {
  return <View style={{ width: 9, height: 9, backgroundColor: palette.stock[0], borderWidth: 1, borderColor: palette.card }} />;
}

/** (T2125) a lake's mark on the Depth map (`@app/map` `chart-marks.ts`): blue with the lake's lines, or white with the chart */
export function ChartMark({ palette, lines }: { palette: Palette; lines: boolean }) {
  const fill = lines ? palette.survey[0] : palette.card, on = lines ? inkOn(fill, palette) : palette.ink;
  return (
    <View style={{ width: 24, height: 24, borderWidth: 1.5, borderColor: palette.ink, backgroundColor: fill, alignItems: "center", justifyContent: "center" }}>
      {lines ? <LakeRings colour={on} size={16} />
             : <Icon name="chart" colour={on} size={16} />}
    </View>
  );
}
