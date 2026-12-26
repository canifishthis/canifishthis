/**
 * (T1929, bug r62-web-5, Dawson 2026-12-25 "yes": "After half a second the page opens with the swimming fish and the X to close it.") A TAPPED
 * WATER THAT IS STILL BEING LOOKED UP: on a weak signal the river lit up and nothing said that it opens, for 18 to 88 seconds. Its page stands
 * here already, over everything, with the fish; the look-up's end puts the real one in its place (`@app/ui` `OPENING_AFTER_MS`). ‹, × and the
 * platform's back drop the look-up. Only the view it will open on is named: which others the water has is not known yet.
 */
import { useMemo } from "react";
import { View } from "react-native";
import { useBackLayer, type Opening } from "@app/ui";
import { WaterPageLoading } from "../WaterPageLoading";
import { useEscapeCloses } from "../escapeCloses";
import { WaterViewsContext, type WaterViews } from "../ViewSwipe";
import type { Palette } from "../theme";

const stay = () => {};

export function WaterOpening({ opening, exit, onClose, palette }: { opening: Opening; exit: { back: string; close: string }; onClose: () => void; palette: Palette }) {
  const back = useBackLayer(true, onClose);
  useEscapeCloses(true, onClose);
  const views = useMemo((): WaterViews => ({ views: [opening.view], on: opening.view, onView: stay, onBack: back, backLabel: exit.back, close: onClose,
                                             closeLabel: exit.close, swipe: null, bodySwipe: null }), [opening.view, back, onClose, exit.back, exit.close]);
  return (
    <View testID="water-opening" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 4 }}>
      <WaterViewsContext.Provider value={views}><WaterPageLoading palette={palette} face={opening.view === "conditions" || opening.view === "info" ? opening.view : "regulations"} /></WaterViewsContext.Provider>
    </View>
  );
}
