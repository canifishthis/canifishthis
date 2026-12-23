/**
 * (T1435, owner 2026-12-06 "A printed line"; T1464 pick C, 2026-12-07 "bare words at the right") THE PRINTED CREDIT WORDS of a map: bare
 * (no box, no frame), 12 px, ink with a paper halo, at the row's RIGHT edge on the logo's middle line (`row.wordsBottom`),
 * growing up as they wrap, so the credit shows without a tap (Mapbox: text attribution on the map once the SDK's (i) is off;
 * OpenStreetMap: legible, no tap). A tap opens the credits card. The words are core's (`mapCreditLine`, `WEB_CREDIT_LINE_WORDS`);
 * nothing here decides anything.
 *
 * The words wrap whole at any width (`maxWidth`), grow with the system text to 1.3 (the cap of a tab bar's label), and their line
 * height grows with them (no clipped descenders on Android). The press reaches 44 px by a hit slop.
 */
import { Pressable, Text, useWindowDimensions } from "react-native";
import { GEOMETRY } from "./chrome";
import type { MapChrome } from "./map-props";

const TEXT = "Archivo_400Regular";
/** how far the system text grows the words */
export const TEXT_CAP = 1.3;
/** the slop that takes a one-line press (`lineHeight` tall) to `to` tall; sides 8 */
const SIDE = 8;
const slopTo = (to: number) => ({ top: (to - GEOMETRY.lineHeight) / 2, bottom: (to - GEOMETRY.lineHeight) / 2, left: SIDE, right: SIDE });

export function PrintedCredit({ words, chrome, right, foot, maxWidth, open, onPress, onLongPress }: {
  words: string; chrome: MapChrome;
  /** the words' right edge and their foot (dp from the map's bottom-right corner / bottom edge) */
  right: number; foot: number; maxWidth: number;
  /** is the credits card open (aria-expanded) */
  open: boolean; onPress: () => void; onLongPress?: (() => void) | undefined;
}) {
  const G = GEOMETRY;
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(Math.max(fontScale, 1), TEXT_CAP);
  const text = { fontFamily: TEXT, fontSize: G.lineFont, lineHeight: Math.ceil(G.lineHeight * scale), textAlign: "right" } as const;
  return (
    <Pressable testID="map-credits-line" accessibilityRole="button" accessibilityLabel={words} aria-expanded={open}
               onPress={onPress} onLongPress={onLongPress}
               style={{ position: "absolute", right, bottom: foot, maxWidth }}
               hitSlop={slopTo(44)}>
      {/* THE PAPER HALO: one `textShadow` is too faint on satellite (dark words on dark imagery), so the words are drawn
          once more in paper at the eight points round them, under the words: a cut-out, no box (the scale's halo is the same idea) */}
      {HALO.map(([x, y]) => (
        <Text key={`${x}${y}`} aria-hidden importantForAccessibility="no-hide-descendants" maxFontSizeMultiplier={TEXT_CAP}
              style={{ ...text, color: chrome.card, position: "absolute", left: x, right: -x, top: y }}>{words}</Text>))}
      <Text maxFontSizeMultiplier={TEXT_CAP} style={{ ...text, color: chrome.ink }}>{words}</Text>
    </Pressable>
  );
}
/** the eight points round the words, 1.5 dp out (Esri's badge wears the same halo, `MapCredits`) */
export const HALO = [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5], [-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const;
