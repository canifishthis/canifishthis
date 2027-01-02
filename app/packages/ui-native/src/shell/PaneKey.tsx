/**
 * (T2211) THE KEY OF THE MAP BESIDE A RIVER'S CONDITIONS, on a computer: the card with the map's colours and the "Key" button of every other map
 * (`MapCard`), at this map's foot. Its rows are the Conditions map's own, with the drops, which no card names here.
 */
import { BAND_SHORT_ORDER, CONDITIONS_MAP_WORDS as W } from "@app/core";
import { LayoutWidthContext, WindowWidthContext } from "@app/ui";
import { useContext, useMemo, useState } from "react";
import { View } from "react-native";
import { ungaugedColour, type Palette } from "../theme";
import { BAND_SHARE, ConditionsKey } from "./ConditionsFoot";
import { KeyBar, MapCard } from "./MapCard";
import { useMapKey } from "./MapKey";
import { KeyRoomContext } from "./mapRoom";

/** the room the map's scale takes at the top, and the map's buttons at the right: the open key stands under the one, the card beside the others */
const SCALE_ROOM = 48, BUTTONS = 64;

export function PaneKey({ palette, theme, clarity, gauges }: { palette: Palette; theme: string; clarity: boolean; gauges: boolean }) {
  const key = useMapKey(), desk = useContext(WindowWidthContext), here = useContext(LayoutWidthContext), [h, setH] = useState(0);
  const room = useMemo(() => (h ? { overKey: Math.max(0, h - SCALE_ROOM) } : {}), [h]);
  return (
    <View testID="pane-key" pointerEvents="box-none" onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: BUTTONS, justifyContent: "flex-end" }}>
      {/* laid out by the window, which is a computer's, not as the phone's map this pane draws */}
      <LayoutWidthContext.Provider value={desk ?? here}>
        <KeyRoomContext.Provider value={room}>
          <MapCard testID="pane-key-card" palette={palette}
                   popup={key.open ? { title: W.key, onShut: key.toggle, body: <ConditionsKey palette={palette} theme={theme} on={{ clarity, only: false, gauges, temperature: false, drops: true }} /> } : null}
                   bar={<KeyBar palette={palette} parts={BAND_SHORT_ORDER.map((b) => ({ colour: palette.band[b], flex: BAND_SHARE[b] }))} ends={[W.low, W.normal, W.high]}
                                last={{ colour: ungaugedColour(theme), word: W.noEstimate, edge: palette.ink }} open={key.open} toggle={key.toggle} said={W.keySaid} />} />
        </KeyRoomContext.Provider>
      </LayoutWidthContext.Provider>
    </View>
  );
}
