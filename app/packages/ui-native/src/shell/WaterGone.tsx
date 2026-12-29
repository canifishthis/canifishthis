/**
 * (T2096, owner 2026-12-28 "A: words on top, two buttons") A WATER THE APP DOES NOT HAVE: one page in place of every view of it (a link to a
 * water that is gone, or that only newer data has). Its words stand where a water's name stands, and Search and Map are the ways on. Asking
 * again could never work, so nothing offers it. A water that could not be READ is not this: its view says so, with Try again.
 */
import { useContext, useMemo } from "react";
import { View } from "react-native";
import { WATER_GONE_WORDS as W } from "@app/core";
import { Button } from "../Button";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { WaterViewsContext, type WaterViews } from "../ViewSwipe";
import { WaterFrame, WaterInset, WaterTitle } from "../WaterFrame";
import { usePaneReady } from "./paneReveal";

/** the words and the buttons are no wider than this, px, in a wide window */
const ROOM = 420;

export function WaterGone({ palette, waiting, onSearch, onMap }: {
  palette: Palette;
  /** newer data waits on this phone: it may have the water */
  waiting: boolean;
  onSearch: () => void; onMap: () => void;
}) {
  usePaneReady(true);
  const ctx = useContext(WaterViewsContext);
  // no view to choose or to swipe to, nothing to share, and one way back
  const bare = useMemo((): WaterViews | null => ctx && { ...ctx, views: [], close: null, share: null, swipe: null, bodySwipe: null }, [ctx]);
  const line = { ...TYPE.regsBody, color: palette.ink };
  return (
    <WaterViewsContext.Provider value={bare}>
      <WaterFrame palette={palette} face="regulations" title={<WaterTitle name={W.title} palette={palette} />}>
        <WaterInset testID="water-gone" style={{ paddingTop: SPACE.s4 }}>
          <View style={{ maxWidth: ROOM, gap: SPACE.s2 }}>
            <Text style={line}>{W.body}</Text>
            {waiting && <Text style={line}>{W.waiting}</Text>}
            <View style={{ flexDirection: "row", gap: SPACE.s3, marginTop: SPACE.s3 }}>
              <View style={{ flex: 1 }}><Button palette={palette} label={W.search} icon="search" onPress={onSearch} testID="water-gone-search" /></View>
              <View style={{ flex: 1 }}><Button palette={palette} kind="ghost" label={W.map} icon="map" onPress={onMap} testID="water-gone-map" /></View>
            </View>
          </View>
        </WaterInset>
      </WaterFrame>
    </WaterViewsContext.Provider>
  );
}
