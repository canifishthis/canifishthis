/** (T1411 step 2) A phone's satellite corridors' key rows. See `./CorridorKey.d.ts`. */
import type { CorridorsVM } from "../corridors/useCorridors";
import { View } from "react-native";
import { LegendRow, MarkSwatch } from "../Legend";
import { SPACE, type Palette } from "../theme";

export function CorridorKeyGroup({ palette, corridors }: { palette: Palette; corridors: CorridorsVM }) {
  const rows = corridors.key;
  if (!rows.length) return null;
  return (
    <View testID="legend-corridors" style={{ rowGap: SPACE.s1 }}>
      {rows.map((r) => (
        <LegendRow key={r.kind} palette={palette} testID={`legend-corridor-${r.kind}`}
                   swatch={<MarkSwatch shape="ring" colour={r.kind === "kept" ? palette.accent : palette.faint} />}>
          {r.label}
        </LegendRow>
      ))}
    </View>
  );
}
