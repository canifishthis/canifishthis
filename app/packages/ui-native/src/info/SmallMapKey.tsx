/**
 * (T1536 A, owner 2026-12-11) THE FACTS SMALL MAP'S KEY ON THE MAP, in place of the legend under it: the one key pattern (`MapKeyChip` +
 * `MapKeyCard`, every row a `LegendRow`) at the map's bottom-left, MAP_EDGE in, just over the credits row (`smallKeyBottom`), so the
 * Mapbox logo is never under it. A press opens the card over the button, as on every map tab. The rows are the screen's (its own words).
 * (T1571, owner 2026-12-14 "under the name") With a name box on the map the key stands UNDER it (`place="inline"`, in the name's column),
 * its card opening downward and scrolling inside `room`; the bottom place stays for a map with no name box (the wide split).
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { smallKeyBottom } from "@app/map";
import { MapKeyCard, MapKeyChip } from "../shell/MapKey";
import { KeyRoomContext } from "../shell/FootLine";
import { MAP_EDGE, SPACE, type Palette } from "../theme";

/** (T1571) where the key stands: "bottom" (the wide split, no name box) or "inline" (the caller puts it in the name's column: under the name box, its card opening downward) */
export type SmallKeyPlace = "bottom" | "inline";

export function SmallMapKey({ palette, rows, lead, testID = "small-map-key", place = "bottom", room }: {
  palette: Palette; rows: ReactNode; lead?: readonly string[]; testID?: string;
  place?: SmallKeyPlace;
  /** the map's room for the open card when the key stands at the top (it opens downward): the card scrolls inside it */
  room?: number;
}) {
  const [open, setOpen] = useState(false);
  if (place === "inline") {
    const card = open && <MapKeyCard palette={palette} groups={<View style={{ rowGap: SPACE.s1 }}>{rows}</View>} />;
    const body = (
      <KeyRoomContext.Provider value={{ max: room }}>
        <MapKeyChip palette={palette} open={open} onToggle={() => setOpen((o) => !o)} lead={lead} />
        {card}
      </KeyRoomContext.Provider>
    );
    return <View testID={testID} pointerEvents="box-none" style={{ alignItems: "flex-start", rowGap: SPACE.s2, marginTop: SPACE.s2 }}>{body}</View>;
  }
  return (
    <View testID={testID} pointerEvents="box-none"
          style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: smallKeyBottom(), alignItems: "flex-start", rowGap: SPACE.s2 }}>
      {open && <MapKeyCard palette={palette} groups={<View style={{ rowGap: SPACE.s1 }}>{rows}</View>} />}
      <MapKeyChip palette={palette} open={open} onToggle={() => setOpen((o) => !o)} lead={lead} />
    </View>
  );
}
