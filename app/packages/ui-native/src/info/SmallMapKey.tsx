/**
 * (T1536 A, owner 2026-12-11) THE FACTS SMALL MAP'S KEY ON THE MAP, in place of the legend under it: the one key pattern (`MapKeyChip` +
 * `MapKeyCard`, every row a `LegendRow`) at the map's bottom-left, MAP_EDGE in, just over the credits row (`smallKeyBottom`), so the
 * Mapbox logo is never under it. A press opens the card over the button, as on every map tab. The rows are the screen's (its own words).
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { smallKeyBottom } from "@app/map";
import { MapKeyCard, MapKeyChip } from "../shell/MapKey";
import { MAP_EDGE, SPACE, type Palette } from "../theme";

export function SmallMapKey({ palette, rows, lead, testID = "small-map-key" }: {
  palette: Palette; rows: ReactNode; lead?: readonly string[]; testID?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View testID={testID} pointerEvents="box-none"
          style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: smallKeyBottom(), alignItems: "flex-start", rowGap: SPACE.s2 }}>
      {open && <MapKeyCard palette={palette} groups={<View style={{ rowGap: SPACE.s1 }}>{rows}</View>} />}
      <MapKeyChip palette={palette} open={open} onToggle={() => setOpen((o) => !o)} lead={lead} />
    </View>
  );
}
