/**
 * (T1435, owner 2026-12-06 "A printed line") THE PRINTED CREDIT LINE of a Mapbox phone map: one card of words over the
 * row (its foot on the row's top and `GEOMETRY.gap`), from the grid's left edge, always on the map, so the credit shows
 * without a tap (Mapbox: text attribution on the map once the SDK's (i) is off; OpenStreetMap: legible, no tap). A tap
 * opens the credits card. The words are core's (`mapCreditLine`); nothing here decides anything.
 *
 * The press is a 44 px box round the card (the card is shorter: one line of 12 px words and its frame), centred on it.
 * The words wrap whole at any width (`maxWidth`) and grow with the system text to 1.3, the cap of a tab bar's label.
 */
import { Pressable, Text, View } from "react-native";
import { GEOMETRY } from "./chrome";
import type { MapChrome } from "./map-props";

const TEXT = "Archivo_400Regular";

export function PrintedCredit({ words, chrome, left, foot, maxWidth, open, onPress, onLongPress }: {
  words: string; chrome: MapChrome;
  /** the card's left edge and its foot (dp from the map's bottom-left) */
  left: number; foot: number; maxWidth: number;
  /** is the credits card open (aria-expanded) */
  open: boolean; onPress: () => void; onLongPress?: (() => void) | undefined;
}) {
  const G = GEOMETRY;
  return (
    <Pressable testID="map-credits-line" accessibilityRole="button" accessibilityLabel={words} aria-expanded={open}
               onPress={onPress} onLongPress={onLongPress}
               style={{ position: "absolute", left: left - G.gap, bottom: foot - (G.target - G.lineCard) / 2, maxWidth: maxWidth + G.gap,
                        minHeight: 44, justifyContent: "center", paddingLeft: G.gap }}>
      <View style={{ paddingHorizontal: 8, paddingVertical: 4, backgroundColor: chrome.card, borderWidth: 1, borderColor: chrome.ink }}>
        <Text maxFontSizeMultiplier={1.3}
              style={{ color: chrome.ink, fontFamily: TEXT, fontSize: G.lineFont, lineHeight: G.lineHeight }}>{words}</Text>
      </View>
    </Pressable>
  );
}
