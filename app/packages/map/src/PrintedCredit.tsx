/**
 * (T1435, owner 2026-12-06 "A printed line") THE PRINTED CREDIT LINE of a Mapbox phone map: one card of words over the
 * row (its foot on the row's top and `GEOMETRY.gap`), from the grid's left edge, always on the map, so the credit shows
 * without a tap (Mapbox: text attribution on the map once the SDK's (i) is off; OpenStreetMap: legible, no tap). A tap
 * opens the credits card. The words are core's (`mapCreditLine`); nothing here decides anything.
 *
 * The card's foot stands ON `foot`, and it grows upward as the words wrap (never into the row below). The press reaches 44 px
 * by a hit slop round a one-line card; a taller (wrapped) card is already past it. The words wrap whole at any width
 * (`maxWidth`), grow with the system text to 1.3 (the cap of a tab bar's label), and their line height grows with them (no
 * clipped descenders on Android).
 */
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { GEOMETRY } from "./chrome";
import type { MapChrome } from "./map-props";

const TEXT = "Archivo_400Regular";
/** how far the system text grows the words */
export const TEXT_CAP = 1.3;
/** the slop that takes a one-line card (`lineCard` tall) to a press `to` tall; sides 8 */
const SIDE = 8;
const slopTo = (to: number) => ({ top: (to - GEOMETRY.lineCard) / 2, bottom: (to - GEOMETRY.lineCard) / 2, left: SIDE, right: SIDE });

export function PrintedCredit({ words, chrome, left, foot, maxWidth, open, onPress, onLongPress }: {
  words: string; chrome: MapChrome;
  /** the card's left edge and its foot (dp from the map's bottom-left) */
  left: number; foot: number; maxWidth: number;
  /** is the credits card open (aria-expanded) */
  open: boolean; onPress: () => void; onLongPress?: (() => void) | undefined;
}) {
  const G = GEOMETRY;
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(Math.max(fontScale, 1), TEXT_CAP);
  return (
    <Pressable testID="map-credits-line" accessibilityRole="button" accessibilityLabel={words} aria-expanded={open}
               onPress={onPress} onLongPress={onLongPress}
               style={{ position: "absolute", left, bottom: foot, maxWidth }}
               hitSlop={slopTo(44)}>
      <View style={{ paddingHorizontal: 8, paddingVertical: 4, backgroundColor: chrome.card, borderWidth: 1, borderColor: chrome.ink }}>
        <Text maxFontSizeMultiplier={TEXT_CAP}
              style={{ color: chrome.ink, fontFamily: TEXT, fontSize: G.lineFont, lineHeight: Math.ceil(G.lineHeight * scale) }}>{words}</Text>
      </View>
    </Pressable>
  );
}
