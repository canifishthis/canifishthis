/**
 * (T2197) WHAT A SMALL FACTS MAP SAYS OF ITSELF: on the map, in its top left corner, the words Map, Satellite and (a lake with a scan) Chart, one of them on; under it, the marks it
 * draws with their words. In place of its Key button, its small Layers button and the sheet behind it.
 */
import { View } from "react-native";
import { depthEnd, FACTS_CARD_WORDS as W } from "@app/core";
import { useDepthUnit } from "@app/ui";
import type { ReactNode } from "react";
import { useNameInBar } from "../nameInBar";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT } from "../regs/hit";
import { useMapGround } from "../shell/MapGround";
import { Text } from "../Text";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

/** the room the keys' card takes at the foot of a computer's map: the water and its marks are framed over it */
const KEYS = 120;
/** what the keys' line takes under the map of a phone held sideways, where it is no card */
export const DOCKED_BAR = 44;
/** the switch's row at the top, and where it stands under a name that lies on the map */
const SWITCH = 44, UNDER_NAME = MAP_EDGE + 44;
export const barRoom = (pad: number, docked = false) => ({ top: pad + SWITCH, right: pad, bottom: docked ? pad : pad + KEYS, left: pad });

export interface MapBarChart { readonly on: boolean; readonly onPress: () => void; readonly off: () => void }

/** the marks on the map and their words: under it, or (`floating`) a card at the foot of a computer's map */
export function MapKeys({ palette, children, floating }: { palette: Palette; children: ReactNode; floating: boolean }) {
  return (
    <View testID="facts-map-keys" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s4, rowGap: SPACE.s1, minHeight: 36, paddingHorizontal: MAP_EDGE, paddingVertical: SPACE.s2, backgroundColor: palette.card,
                                           ...(floating ? { position: "absolute", left: MAP_EDGE, bottom: 48, borderWidth: 1.5, borderColor: palette.ink, ...palette.lift } : { borderTopWidth: 1.5, borderTopColor: palette.ink }) }}>{children}</View>
  );
}

/** (T2211) One such mark on a phone's map, which can be low: at the map's foot, over the engine's logo and clear of the credits' "i", its words on a second line
 *  where the map is narrow. A finger reaches the map through it. */
const OVER_LOGO = 28, CREDITS = 60;
export function MapNote({ palette, children, onShare }: { palette: Palette; children: ReactNode; /** told how much of the map's height it stands over, from the foot (0 to 1) */ onShare?: (share: number) => void }) {
  return (
    <View testID="map-note" pointerEvents="none" onLayout={(e) => { const { y, height } = e.nativeEvent.layout, over = height + OVER_LOGO; onShare?.(Math.round((over / Math.max(1, y + over)) * 100) / 100); }} style={{ position: "absolute", left: MAP_EDGE, right: CREDITS, bottom: OVER_LOGO, flexDirection: "row" }}>
      <View style={{ flexShrink: 1, paddingHorizontal: SPACE.s2, paddingVertical: SPACE.s1, backgroundColor: palette.card, borderWidth: 1.5, borderColor: palette.ink, ...palette.lift }}>{children}</View>
    </View>
  );
}

/** what the map shows, in words on the map itself. `named`: the water's name lies on the map too, and this stands under it */
export function GroundSwitch({ palette, chart, named = false }: { palette: Palette; chart: MapBarChart | null; named?: boolean }) {
  const ground = useMapGround(), sat = ground?.satellite ?? false, charted = chart?.on ?? false, inBar = useNameInBar();
  const cells = [
    { key: "map", word: W.map, on: !sat && !charted, press: () => { chart?.off(); ground?.choose(false); } },
    { key: "satellite", word: W.satellite, on: sat && !charted, press: () => { chart?.off(); ground?.choose(true); } },
    ...(chart ? [{ key: "chart", word: W.chart, on: charted, press: chart.onPress }] : []),
  ];
  return (
    <View testID="facts-ground" accessibilityRole="radiogroup" accessibilityLabel={W.mapLabel} {...radioKeyProps()}
          style={{ position: "absolute", top: named && !inBar ? UNDER_NAME : SPACE.s3, left: SPACE.s3, flexDirection: "row", borderWidth: 1.5, borderColor: palette.ink, backgroundColor: palette.card, ...palette.lift }}>
      {cells.map((c, i) => (
        <Pressable key={c.key} testID={`facts-map-${c.key}`} accessibilityRole="radio" aria-checked={c.on} accessibilityLabel={c.word} onPress={c.press}
                   style={{ minHeight: MIN_HIT, minWidth: MIN_HIT, paddingHorizontal: SPACE.s3, alignItems: "center", justifyContent: "center", borderLeftWidth: i ? 1 : 0, borderColor: palette.line2, backgroundColor: c.on ? palette.ink : palette.card }}>
          <Text {...LABEL_PROPS} style={{ ...(c.on ? TYPE.metaBold : TYPE.metaSemi), color: c.on ? palette.card : palette.ink }}>{c.word}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** one thing on the map and its word, side by side */
export function BarKey({ swatch, word, palette }: { swatch: ReactNode; word: string; palette: Palette }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>{swatch}<Text style={{ ...TYPE.metaSemi, color: palette.ink, flexShrink: 1 }}>{word.charAt(0).toUpperCase() + word.slice(1)}</Text></View>;
}
/** the lake's depths from pale to dark, with the depth its darkest begins at */
export function BarDepths({ deepestM, palette }: { deepestM: number; palette: Palette }) {
  const { steps, words, said } = depthEnd(deepestM, useDepthUnit());
  return (
    <View testID="lake-depth-key" accessible accessibilityRole="image" accessibilityLabel={said} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
      <View style={{ flexDirection: "row", width: 84, height: 12, borderWidth: 1, borderColor: palette.ink }}>
        {palette.depthBands.slice(0, steps).map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}
      </View>
      <Text style={{ ...TYPE.metaSemi, color: palette.ink }}>{words}</Text>
    </View>
  );
}
