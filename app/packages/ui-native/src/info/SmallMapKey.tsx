/**
 * (PROPOSAL T1536, branch proposal/0121-r2) THE FACTS SMALL MAP'S KEY ON THE MAP, in place of the legend under it: the one key pattern
 * (`MapKeyChip` + `MapKeyCard`, every row a `LegendRow`) at the map's bottom-left, MAP_EDGE in. "chip": the Key button, a press opens
 * the card over it (as on every map tab). "card": the card itself, always shown (no press). The rows are the screen's (its own words).
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { MapKeyCard, MapKeyChip } from "../shell/MapKey";
import { MAP_EDGE, SPACE, type Palette } from "../theme";

export type SmallKeyLook = "chip" | "card";

export function SmallMapKey({ palette, look, rows, lead, testID = "small-map-key" }: {
  palette: Palette; look: SmallKeyLook; rows: ReactNode; lead?: readonly string[]; testID?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View testID={testID} pointerEvents="box-none"
          style={{ position: "absolute", left: MAP_EDGE, right: 76, bottom: MAP_EDGE, alignItems: "flex-start", rowGap: SPACE.s2 }}>
      {(look === "card" || open) && <MapKeyCard palette={palette} groups={<View style={{ rowGap: SPACE.s1 }}>{rows}</View>} />}
      {look === "chip" && <MapKeyChip palette={palette} open={open} onToggle={() => setOpen((o) => !o)} lead={lead} />}
    </View>
  );
}
