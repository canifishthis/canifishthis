/**
 * (T1536 A, owner 2026-12-11) THE FACTS SMALL MAP'S KEY ON THE MAP, in place of the legend under it: the one key pattern (`MapKeyChip` +
 * `MapKeyCard`, every row a `LegendRow`) at the map's bottom-left, MAP_EDGE in, just over the credits row (`smallKeyBottom`), so the
 * Mapbox logo is never under it. A press opens the card over the button, as on every map tab. The rows are the screen's (its own words).
 * (T1571, owner 2026-12-14 "under the name") With a name box on the map the key stands UNDER it (`place="inline"`, in the name's column),
 * its card opening downward and scrolling inside `room`; the bottom place stays for a map with no name box (the wide split).
 */
import { useCallback, useState, type ReactNode } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { smallKeyBottom } from "@app/map";
import { useNameInBar } from "../nameInBar";
import { KEY_TARGET, MapKeyCard, MapKeyChip } from "../shell/MapKey";
import { KeyRoomContext } from "../shell/FootLine";
import { MAP_EDGE, SPACE, type Palette } from "../theme";

/** (T1571) where the key stands: "bottom" (the wide split, no name box) or "inline" (the caller puts it in the name's column: under the name box, its card opening downward) */
export type SmallKeyPlace = "bottom" | "inline";

/** (T2027) the most of the window a map may take while its open key asks for room */
const KEY_MAP_MOST = 0.6;
/**
 * (T2027, Dawson 2026-12-25, r106-large-4: "The key shows its lines whole") THE ROOM UNDER THE NAME for the open card: what is left of the map
 * below the name box as it is drawn and the Key button. Until the box is measured it is taken at its most (`lines`): at the largest text that
 * was four lines for a name of one, and the card showed half a line. Where the map of a long thin water is too short for the key all the
 * same, the map is taller while the key is open (`height`), to `KEY_MAP_MOST` of the window; past that the card scrolls.
 */
export function useSmallKeyRoom(rest: number, lines: number): { height: number; room: number; onName: (e: LayoutChangeEvent) => void; onNeed: (h: number | null) => void } {
  const inBar = useNameInBar();   // (T2144) no name box to stand under
  const [nameH, setNameH] = useState<number | null>(null), [need, onNeed] = useState<number | null>(null);
  const most = Math.max(rest, Math.round(useWindowDimensions().height * KEY_MAP_MOST));
  const onName = useCallback((e: LayoutChangeEvent) => setNameH(Math.ceil(e.nativeEvent.layout.height)), []);
  const taken = 2 * MAP_EDGE + (nameH ?? (inBar ? 0 : 40 * lines)) + KEY_TARGET + 2 * SPACE.s2;
  const height = need === null ? rest : Math.min(most, Math.max(rest, taken + need));
  return { height, room: Math.max(KEY_TARGET, height - taken), onName, onNeed };
}

export function SmallMapKey({ palette, rows, lead, testID = "small-map-key", place = "bottom", room, onNeed }: {
  palette: Palette; rows: ReactNode; lead?: readonly string[]; testID?: string;
  place?: SmallKeyPlace;
  /** the map's room for the open card when the key stands at the top (it opens downward): the card scrolls inside it */
  room?: number;
  /** (T2027) the open card's whole height, null once it is shut (`useSmallKeyRoom`) */
  onNeed?: (h: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  if (place === "inline") {
    const card = open && <MapKeyCard palette={palette} groups={<View style={{ rowGap: SPACE.s1 }}>{rows}</View>} />;
    const body = (
      <KeyRoomContext.Provider value={{ max: room, onNeed }}>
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
